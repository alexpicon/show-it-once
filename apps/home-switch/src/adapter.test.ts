import { describe, it, expect, afterEach } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { HomeSwitchAdapter } from './adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';

let server: http.Server;
let hits: string[] = [];
type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => void;
const start = async (h: Handler): Promise<string> => {
  hits = [];
  server = http.createServer((req, res) => { hits.push(`${req.method} ${req.url}`); h(req, res); });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/lamp`;
};
afterEach(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); });
const step = (url: string, extra: Record<string, unknown> = {}, expect: Record<string, unknown> = {}): Step =>
  ({ id: 's1', action: 'call', params: { name: 'Turn on the lamp', device: 'the lamp', url, ...extra } as Step['params'], expect: expect as Step['expect'] });

describe('home-switch adapter', () => {
  it('passes: check ok, run sends POST and accepts 2xx with the success text', async () => {
    const url = await start((_q, res) => res.end('lamp is on'));
    const a = new HomeSwitchAdapter();
    const s = step(url, {}, { text: 'is on' });
    expect(await a.check(s)).toEqual({ ok: true });
    await a.run(s);
    expect(hits).toContain('POST /lamp');
  });
  it('check says it cannot reach the device when nothing answers within 3 seconds', async () => {
    const url = await start(() => { /* never answers */ });
    const a = new HomeSwitchAdapter({ checkMs: 100 });
    expect(await a.check(step(url))).toEqual({ ok: false, reason: "I can't reach the lamp." });
  });
  it('run gives a plain reason when the reply lacks the success text', async () => {
    const url = await start((_q, res) => res.end('lamp is off'));
    await expect(new HomeSwitchAdapter().run(step(url, {}, { text: 'is on' })))
      .rejects.toThrow('The lamp answered, but it didn\'t say "is on".');
  });
  it('run fails on a non-2xx reply', async () => {
    const url = await start((_q, res) => { res.statusCode = 500; res.end('x'); });
    await expect(new HomeSwitchAdapter().run(step(url))).rejects.toThrow('The lamp answered with an error.');
  });
  it('run times out', async () => {
    const url = await start(() => { /* never answers */ });
    await expect(new HomeSwitchAdapter({ runMs: 100 }).run(step(url))).rejects.toThrow("I can't reach the lamp.");
  });
  it('refuses a host that is not on the list, and sends nothing', async () => {
    const url = await start((_q, res) => res.end('ok'));
    const a = new HomeSwitchAdapter({ allowedHosts: ['lamp.example.com'] });
    expect(await a.check(step(url))).toEqual({ ok: false, reason: "That address isn't on your list." });
    expect(hits).toEqual([]);
  });
  it('without a list, public hosts are refused and private ones allowed', async () => {
    const a = new HomeSwitchAdapter();
    expect((await a.check(step('http://example.com/x'))).ok).toBe(false);
    expect((await a.check(step('ftp://127.0.0.1/x'))).ok).toBe(false);
    expect((await a.check(step('not a url'))).ok).toBe(false);
  });
  it('does not follow a redirect to another address', async () => {
    const other = await start((_q, res) => res.end('ok'));
    const otherHits = hits; const o = server;
    const url = await start((_q, res) => { res.statusCode = 302; res.setHeader('Location', other); res.end(); });
    await expect(new HomeSwitchAdapter().run(step(url))).rejects.toThrow('The lamp answered with an error.');
    expect(otherHits).toEqual([]);
    o.closeAllConnections(); await new Promise((r) => o.close(r));
  });
  it('STOP aborts a request in flight', async () => {
    const url = await start(() => { /* hangs */ });
    const a = new HomeSwitchAdapter();
    const p = a.run(step(url));
    const seen = p.catch((e: Error) => e.message);
    await new Promise((r) => setTimeout(r, 50));
    await a.stop();
    expect(await seen).toBe('Stopped.');
  });
  it('record builds a call step from a name, a URL and the success text', async () => {
    const a = new HomeSwitchAdapter();
    const [s] = await a.record({ name: 'Turn on the lamp', device: 'the lamp', url: 'http://192.168.1.5/on', success: 'is on' });
    expect(s).toMatchObject({ action: 'call', params: { name: 'Turn on the lamp', device: 'the lamp', url: 'http://192.168.1.5/on', method: 'POST' }, expect: { text: 'is on' } });
  });
  it('refuses an address with a username or password, and sends nothing', async () => {
    const url = await start((_q, res) => res.end('ok'));
    const a = new HomeSwitchAdapter();
    for (const bad of [url.replace('http://', 'http://bob:pw@'), url.replace('http://', 'http://bob@')]) {
      expect(await a.check(step(bad))).toEqual({ ok: false, reason: "That address doesn't look right." });
      await expect(a.run(step(bad))).rejects.toThrow("That address doesn't look right.");
    }
    expect(hits).toEqual([]);
  });
  it('matches the allowed hosts without caring about case', async () => {
    const url = await start((_q, res) => res.end('ok'));
    const a = new HomeSwitchAdapter({ allowedHosts: ['LocalHost'] });
    expect(await a.check(step(url.replace('127.0.0.1', 'LOCALHOST')))).toEqual({ ok: true });
  });
  it('check asks the origin root and never touches the webhook path', async () => {
    const url = await start((_q, res) => res.end('ok'));
    expect(await new HomeSwitchAdapter().check(step(url))).toEqual({ ok: true });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => /^(GET|HEAD) \/$/.test(h))).toBe(true);
  });
});
