export { ScreenAdapter } from './adapter.js';
export { roleOf, nameOf, findByRoleName } from './a11y.js';

/** Shows each clicked control's data-status text in the #status live region. */
export function mountDemoPage(doc: Document): void {
  const status = doc.getElementById('status');
  doc.addEventListener('click', (ev) => {
    const el = (ev.target as Element | null)?.closest?.('[data-status]');
    if (el && status) status.textContent = el.getAttribute('data-status');
  });
}
