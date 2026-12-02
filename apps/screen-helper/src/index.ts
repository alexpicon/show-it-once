export { ScreenAdapter } from './adapter.js';
export { roleOf, nameOf, findByRoleName } from './a11y.js';

/** Shows each clicked control's data-status text in the #status live region.
 *  Also: data-state fills #state (the call line), data-timer starts the call timer in #timer, data-toggle="muted" flips body[data-muted]. */
const DEMO_KEY = 'sio-demo-';
const safeStorage = (w: Window | null): Pick<Storage, 'getItem' | 'setItem'> | null => { try { return w?.localStorage ?? null; } catch { return null; } };

export function mountDemoPage(doc: Document, opts: { storage?: Pick<Storage, 'getItem' | 'setItem'> } = {}): void {
  const status = doc.getElementById('status');
  const w = doc.defaultView as (Window & { __sioTimer?: number }) | null;
  if (w?.__sioTimer) { w.clearInterval(w.__sioTimer); w.__sioTimer = undefined; }
  // demo switches on the video call page: Redesign moves the controls (CSS), Rename turns Join into Answer.
  // Like a real site update they are saved in localStorage, applied on load, and applied in every open copy of the page (storage event).
  const store = opts.storage ?? safeStorage(w);
  const KEYS = ['redesign', 'rename', 'noanswer'] as const;
  type Key = typeof KEYS[number];
  const apply = (key: Key, on: boolean) => {
    const box = doc.getElementById(key) as HTMLInputElement | null;
    if (box) box.checked = on;
    if (key === 'redesign') doc.body.setAttribute('data-redesign', String(on)); else if (key === 'noanswer') doc.body.setAttribute('data-noanswer', String(on)); else renameJoin(doc, on);
  };
  const read = (key: Key) => { try { return store?.getItem(DEMO_KEY + key) === '1'; } catch { return false; } };
  for (const key of KEYS) {
    if (read(key)) apply(key, true);
    doc.getElementById(key)?.addEventListener('change', (ev) => {
      const on = (ev.target as HTMLInputElement).checked;
      try { store?.setItem(DEMO_KEY + key, on ? '1' : '0'); } catch { /* storage blocked: this copy still changes */ }
      apply(key, on);
    });
  }
  w?.addEventListener('storage', (ev) => {
    const k = (ev as StorageEvent).key;
    if (k === null) { for (const key of KEYS) apply(key, read(key)); return; }
    for (const key of KEYS) if (k === DEMO_KEY + key) apply(key, read(key));
  });
  doc.addEventListener('click', (ev) => {
    const el = (ev.target as Element | null)?.closest?.('[data-status]');
    if (!el) return;
    // No answer: Join keeps ringing and never connects (no "Joined" line, no timer)
    const ringing = el.hasAttribute('data-timer') && doc.body.getAttribute('data-noanswer') === 'true';
    if (status) status.textContent = ringing ? 'Calling Mom.' : el.getAttribute('data-status');
    const state = ringing ? 'Ringing her tablet…' : el.getAttribute('data-state');
    if (state !== null) { const s = doc.getElementById('state'); if (s) s.textContent = state; }
    if (el.getAttribute('data-toggle') === 'muted') doc.body.setAttribute('data-muted', String(doc.body.getAttribute('data-muted') !== 'true'));
    if (el.hasAttribute('data-timer') && !ringing) startTimer(doc, w);
  });
}

export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

function startTimer(doc: Document, w: (Window & { __sioTimer?: number }) | null) {
  const t = doc.getElementById('timer');
  if (!t || !w || w.__sioTimer) return;
  let secs = 0;
  t.hidden = false;
  t.textContent = clock(0);
  w.__sioTimer = w.setInterval(() => { secs += 1; t.textContent = clock(secs); }, 1000);
}

/** Join <-> Answer: only the visible words change (the icon stays). */
function renameJoin(doc: Document, answer: boolean) {
  const btn = doc.querySelector('[data-timer]');
  if (!btn) return;
  const text = Array.from(btn.childNodes).reverse().find((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');
  if (text) text.textContent = answer ? 'Answer' : 'Join';
}
