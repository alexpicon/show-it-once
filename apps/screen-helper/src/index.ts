export { ScreenAdapter } from './adapter.js';
export { roleOf, nameOf, findByRoleName } from './a11y.js';

/** Shows each clicked control's data-status text in the #status live region.
 *  Also: data-state fills #state (the call line), data-timer starts the call timer in #timer, data-toggle="muted" flips body[data-muted]. */
export function mountDemoPage(doc: Document): void {
  const status = doc.getElementById('status');
  const w = doc.defaultView as (Window & { __sioTimer?: number }) | null;
  if (w?.__sioTimer) { w.clearInterval(w.__sioTimer); w.__sioTimer = undefined; }
  // demo switches on the video call page: Redesign moves the controls (CSS), Rename turns Join into Answer
  doc.getElementById('redesign')?.addEventListener('change', (ev) => doc.body.setAttribute('data-redesign', String((ev.target as HTMLInputElement).checked)));
  doc.getElementById('rename')?.addEventListener('change', (ev) => renameJoin(doc, (ev.target as HTMLInputElement).checked));
  doc.addEventListener('click', (ev) => {
    const el = (ev.target as Element | null)?.closest?.('[data-status]');
    if (!el) return;
    if (status) status.textContent = el.getAttribute('data-status');
    const state = el.getAttribute('data-state');
    if (state !== null) { const s = doc.getElementById('state'); if (s) s.textContent = state; }
    if (el.getAttribute('data-toggle') === 'muted') doc.body.setAttribute('data-muted', String(doc.body.getAttribute('data-muted') !== 'true'));
    if (el.hasAttribute('data-timer')) startTimer(doc, w);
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
