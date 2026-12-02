import { createBg } from './bg.js';

const bg = createBg();
bg.install();
chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true });
chrome.runtime.onMessage.addListener((msg: any, sender: any, send: (r?: any) => void) => {
  bg.handle(msg, sender).then(send, () => send(undefined));
  return true;
});
