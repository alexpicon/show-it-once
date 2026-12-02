export interface BarState { voice: boolean; scanMs: number; arm: 'recordings' | 'connected' }

/** The quiet status bar: plain text with small dots, no pills. */
export function renderStatusBar(el: HTMLElement, s: BarState): void {
  const doc = el.ownerDocument;
  const item = (text: string, on: boolean) => {
    const span = doc.createElement('span');
    span.className = 'sb-item';
    const dot = doc.createElement('i');
    dot.className = on ? 'sb-dot on' : 'sb-dot';
    dot.setAttribute('aria-hidden', 'true');
    span.append(dot, doc.createTextNode(text));
    return span;
  };
  el.replaceChildren(
    item('Switch: Space', true),
    item(s.voice ? 'Voice on' : 'Voice off', s.voice),
    item(`Scan ${(s.scanMs / 1000).toFixed(1)} s`, true),
    item(s.arm === 'connected' ? 'Arm: connected' : 'Arm: recordings', s.arm === 'connected'),
  );
}
