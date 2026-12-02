/** A still-frame style card for the arm clip: a line-drawn arm over a warm neutral, a play button, the length. */
export const ARM_SILHOUETTE = `<svg class="arm-art" viewBox="0 0 240 150" fill="none" stroke="#1d1d1b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 128h200" stroke-opacity=".35"/><path d="M78 128v-12h40v12"/><circle cx="98" cy="108" r="8"/><path d="M98 100 70 56"/><path d="M62 52a8 8 0 1 0 16 8"/><path d="M70 56l66-22"/><circle cx="136" cy="34" r="6"/><path d="M142 34l34 22M176 56l-10 18M176 56l12 16"/><rect x="170" y="116" width="34" height="12" rx="2" stroke-opacity=".6"/></svg>`;

export const clockLength = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`;

export interface ClipCard { setLength(secs: number): void; onPlay(fn: () => void): void; setDisabled(b: boolean): void }

export function mountClipCard(root: HTMLElement): ClipCard {
  const doc = root.ownerDocument;
  root.replaceChildren();
  const title = doc.createElement('h2');
  title.id = 'clip-card-title';
  title.textContent = 'Arm clip';
  const still = doc.createElement('div');
  still.className = 'clip-still';
  still.innerHTML = ARM_SILHOUETTE;
  const play = doc.createElement('button');
  play.type = 'button';
  play.id = 'clip-play';
  play.className = 'clip-play';
  play.setAttribute('aria-label', 'Play the arm recording');
  play.innerHTML = '<svg viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 7l14 9-14 9z"/></svg>';
  const len = doc.createElement('span');
  len.id = 'clip-length';
  len.className = 'clip-length';
  still.append(play, len);
  const note = doc.createElement('p');
  note.className = 'clip-note';
  note.textContent = 'Recording, not live.';
  root.append(title, still, note);
  let handler = () => {};
  play.addEventListener('click', () => handler());
  return {
    setLength: (s) => { len.textContent = clockLength(s); },
    onPlay: (fn) => { handler = fn; },
    setDisabled: (b) => { play.disabled = b; },
  };
}
