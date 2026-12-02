// Test helper: tabs that hold small fake web pages. Each page gets the real content core.
import { makeFakeChrome, type FakeChrome } from './fake-chrome.js';
import { createContent } from './content-core.js';
import { Speech } from '../../../skeleton/src/speech.js';

export interface SimTab { id: number; url: string; status: 'loading' | 'complete'; doc: Document; core: ReturnType<typeof createContent> | null; active: boolean }
export interface Sim {
  chrome: FakeChrome;
  pages: Record<string, string>;
  tabs: SimTab[];
  spoken: string[];
  /** Text of everything clicked on any page, in order. */
  clicks: string[];
  open(url: string): Promise<SimTab>;
  navigate(tabId: number, url: string): Promise<void>;
  /** Move an element: data-box="x,y,w,h" decides what elementFromPoint finds. */
  box(el: Element, x: number, y: number, w?: number, h?: number): void;
  /** Make pages respond slowly (ms) */
  loadMs: number;
  /** A click starts its navigation this many ms late (a slow page). */
  navDelayMs: number;
  /** Runs for each page as it loads (a test can mount the page's own script here). */
  onLoad?: (doc: Document) => void;
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const parseBox = (el: Element) => (el.getAttribute('data-box') ?? '').split(',').map(Number);

export function makeSim(pages: Record<string, string>): Sim {
  const chrome = makeFakeChrome();
  const tabs: SimTab[] = [];
  const updated: Array<(id: number, info: any, tab: any) => void> = [];
  const spoken: string[] = [];
  const clicks: string[] = [];
  let nextId = 1;
  const view = (t: SimTab) => ({ id: t.id, url: t.url, status: t.status, active: t.active });

  function load(t: SimTab, url: string) {
    const doc = document.implementation.createHTMLDocument('');
    doc.body.innerHTML = pages[url] ?? '<p>Not found</p>';
    (doc as any).elementFromPoint = (x: number, y: number) =>
      Array.from(doc.querySelectorAll('[data-box]')).reverse().find((e) => { const [bx, by, w, h] = parseBox(e); return x >= bx && x <= bx + w && y >= by && y <= by + h; }) ?? null;
    for (const e of Array.from(doc.querySelectorAll('[data-box]'))) {
      (e as any).getBoundingClientRect = () => { const [x, y, width, height] = parseBox(e); return { left: x, top: y, width, height, right: x + width, bottom: y + height, x, y } as DOMRect; };
    }
    doc.addEventListener('click', (ev) => {
      clicks.push(((ev.target as Element).closest?.('button,a,input') ?? (ev.target as Element)).textContent?.trim() || (ev.target as Element).getAttribute('aria-label') || '');
      const go = (ev.target as Element).closest?.('[data-go]');
      if (go) setTimeout(() => void sim.navigate(t.id, go.getAttribute('data-go')!), sim.navDelayMs);
    });
    t.doc = doc; t.url = url;
    sim.onLoad?.(doc);
    t.core = createContent({
      doc,
      send: (m) => chrome.runtime._fromTab(m, t.id),
      speech: new Speech({ speak: (u: any) => { spoken.push(u.text); }, cancel() {} } as any),
      url: () => t.url,
    });
    void t.core.init();
  }

  const sim: Sim = {
    chrome, pages, tabs, spoken, clicks, loadMs: 0, navDelayMs: 0,
    box(el, x, y, w = 40, h = 40) { el.setAttribute('data-box', `${x},${y},${w},${h}`); (el as any).getBoundingClientRect = () => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y }); },
    async open(url) {
      const t: SimTab = { id: nextId++, url, status: 'complete', doc: null as any, core: null, active: true };
      tabs.forEach((o) => (o.active = false));
      tabs.push(t); load(t, url);
      return t;
    },
    async navigate(id, url) {
      const t = tabs.find((x) => x.id === id)!;
      t.status = 'loading'; t.core = null;
      for (const f of updated) f(id, { status: 'loading' }, view(t));
      await tick(sim.loadMs);
      load(t, url); t.status = 'complete';
      for (const f of updated) f(id, { status: 'complete' }, view(t));
    },
  };
  chrome.tabs = {
    async query(q: any) { return tabs.filter((t) => (q.active === undefined || t.active === q.active) && (!q.url || t.url.startsWith(q.url.replace('*', '')))).map(view); },
    async get(id: number) { return view(tabs.find((t) => t.id === id)!); },
    async create({ url, active }: any) { const t = await sim.open(url); if (active === false) { t.active = false; const prev = tabs.filter((o) => o !== t).at(-1); if (prev) prev.active = true; } return view(t); },
    async remove(id: number) { const i = tabs.findIndex((t) => t.id === id); if (i >= 0) { tabs[i].core = null; tabs.splice(i, 1); } },
    async update(id: number, { url }: any) { void sim.navigate(id, url); return view(tabs.find((t) => t.id === id)!); },
    async sendMessage(id: number, msg: any) {
      const t = tabs.find((x) => x.id === id);
      if (!t || !t.core || t.status !== 'complete') throw new Error('Could not establish connection. Receiving end does not exist.');
      return t.core.handle(msg);
    },
    onUpdated: { addListener: (f: any) => updated.push(f), removeListener: (f: any) => { const i = updated.indexOf(f); if (i >= 0) updated.splice(i, 1); } },
  };
  return sim;
}
