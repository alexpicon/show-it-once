import { Speech } from '../../../skeleton/src/speech.js';
import { createContent } from './content-core.js';

if ((window as any).__sioLoaded) throw new Error('already loaded');
(window as any).__sioLoaded = true;
const speech = new Speech();
const core = createContent({
  doc: document,
  send: (m) => Promise.resolve(chrome.runtime.sendMessage(m)).catch(() => undefined),
  speech,
  url: () => location.href,
});
chrome.runtime.onMessage.addListener((msg: any, _s: any, send: (r?: any) => void) => {
  core.handle(msg).then(send, (e: Error) => send({ ok: false, error: e?.message ?? 'failed' }));
  return true;
});
void core.init();
