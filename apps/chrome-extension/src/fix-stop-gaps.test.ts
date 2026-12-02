// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { createContent } from './content-core.js';
import { Speech } from '../../../skeleton/src/speech.js';
import type { Skill } from '../../../skeleton/src/skill.js';

const A = 'https://shop.test/', B = 'https://shop.test/two', H = 'https://home.test/';
const pages = { [A]: `<button data-go="${B}">One</button>`, [B]: '<button>Two</button>', [H]: '<p>Home</p>' };
const st = (n: number, name: string, url: string) => ({ id: `s${n}`, action: 'click', params: { role: 'button', name, url }, expect: {} });
const job: Skill = { version: 1, id: 'j', name: 'Two pages', spokenLabel: 'Two pages', kind: 'screen', steps: [st(1, 'One', A), st(2, 'Two', B), { ...st(3, 'Two', B), final: true }] };
const press = (doc: Document, k: string, target: Element = doc.body) => { const e = new KeyboardEvent('keydown', { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true }); target.dispatchEvent(e); return e; };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('keys before the content script has finished init', () => {
  it('Space and Escape are captured at once and send STOP', async () => {
    const sent: any[] = [];
    let release!: () => void; const gate = new Promise<void>((r) => (release = r));
    (globalThis as any).chrome = { storage: { local: { get: async () => ({}) }, onChanged: { addListener() {} } } };
    const doc = document.implementation.createHTMLDocument('');
    const core = createContent({ doc, speech: new Speech({ speak() {}, cancel() {} } as any), url: () => A, send: async (m) => { sent.push(m); if (m.type === 'hello') await gate; return {}; } });
    const init = core.init();
    for (const k of [' ', 'Escape']) expect(press(doc, k).defaultPrevented).toBe(true);
    expect(sent.filter((m) => m.type === 'stop')).toHaveLength(2);
    release(); await init;
    expect(press(doc, ' ').defaultPrevented).toBe(false); // idle after init: the page gets its keys back
  });
});

describe('rehearsal stops', () => {
  let sim: Sim; let bg: ReturnType<typeof createBg>;
  beforeEach(() => { sim = makeSim(pages); (globalThis as any).chrome = sim.chrome; bg = createBg(); bg.settleMs.value = 5; sim.loadMs = 60;
    sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => { if (m.type !== 'stop') return false; bg.handle(m, s).then(send); return true; });
  });
  it('Escape on the page the person has open stops it', async () => {
    const home = await sim.open(H); await wait(10);
    const run = bg.rehearseJob(job); await wait(25);
    expect(press(home.doc, 'Escape').defaultPrevented).toBe(true);
    await wait(10);
    expect((await run).status).toBe('stopped');
    expect(press(home.doc, 'Escape').defaultPrevented).toBe(false); // guard is off again
  });
  it('the STOP message stops it too', async () => {
    await sim.open(H); await wait(10);
    const run = bg.rehearseJob(job); await wait(25);
    await bg.handle({ type: 'stop' });
    expect((await run).status).toBe('stopped');
  });
});
