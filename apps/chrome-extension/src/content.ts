import { Speech } from '../../../skeleton/src/speech.js';
import { claimPage, type Owner } from './takeover.js';
import { createContent } from './content-core.js';

const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
const mine: Owner = { alive, dispose: () => core.dispose() };
if (!claimPage(window as any, mine)) throw new Error('already loaded');
const speech = new Speech();
let port: { postMessage(m: any): void; disconnect(): void } | null = null; let pinger: ReturnType<typeof setInterval>;
const core = createContent({
  doc: document,
  send: (m) => Promise.resolve(chrome.runtime.sendMessage(m)).catch(() => undefined),
  speech,
  url: () => location.href,
  keepAlive: (on) => {
    if (on && !port) {
      port = chrome.runtime.connect({ name: 'sio-keepalive' });
      pinger = setInterval(() => { try { port?.postMessage({ ping: true }); } catch { /* worker restarted */ } }, 20000);
    } else if (!on && port) { clearInterval(pinger); try { port.disconnect(); } catch { /* already closed */ } port = null; }
  },
});
chrome.runtime.onMessage.addListener((msg: any, _s: any, send: (r?: any) => void) => {
  if (!alive()) return false;
  core.handle(msg).then(send, (e: Error) => send({ ok: false, error: e?.message ?? 'failed' }));
  return true;
});
void core.init();
