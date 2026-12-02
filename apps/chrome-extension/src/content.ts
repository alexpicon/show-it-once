import { Speech } from '../../../skeleton/src/speech.js';
import { createContent } from './content-core.js';

if ((window as any).__sioLoaded) throw new Error('already loaded');
(window as any).__sioLoaded = true;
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
  core.handle(msg).then(send, (e: Error) => send({ ok: false, error: e?.message ?? 'failed' }));
  return true;
});
void core.init();
