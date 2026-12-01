export class LogView {
  private title: HTMLElement;
  private badge: HTMLElement;
  private list: HTMLElement;
  constructor(root: HTMLElement) {
    const doc = root.ownerDocument;
    root.replaceChildren();
    this.title = doc.createElement('h2');
    this.title.id = 'log-title';
    this.title.textContent = 'Step and check log';
    this.badge = doc.createElement('p');
    this.badge.className = 'badge';
    this.badge.hidden = true;
    this.list = doc.createElement('ol');
    this.list.setAttribute('role', 'log');
    this.list.setAttribute('aria-live', 'polite');
    this.list.setAttribute('aria-labelledby', 'log-title');
    root.append(this.title, this.badge, this.list);
  }
  clear(heading: string, recording = false) {
    this.list.replaceChildren();
    this.title.textContent = heading;
    this.badge.hidden = !recording;
    this.badge.textContent = recording ? 'Recording, not live. The arm is not moving now.' : '';
  }
  add(label: string, check: 'ok' | string) {
    const li = this.list.ownerDocument.createElement('li');
    li.textContent = check === 'ok' ? `${label}: check passed (OK)` : `${label}: check failed, STOPPED. ${check}`;
    this.list.append(li);
  }
}
