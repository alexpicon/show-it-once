const INPUT_ROLES: Record<string, string> = {
  button: 'button', submit: 'button', reset: 'button', checkbox: 'checkbox', radio: 'radio',
  range: 'slider', search: 'searchbox', number: 'spinbutton',
};

export function roleOf(el: Element): string | null {
  const explicit = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  if (tag === 'button') return 'button';
  if (tag === 'a' && el.hasAttribute('href')) return 'link';
  if (tag === 'select') return 'combobox';
  if (tag === 'textarea') return 'textbox';
  if (tag === 'input') {
    const t = (el.getAttribute('type') || 'text').toLowerCase();
    if (t === 'hidden') return null;
    return INPUT_ROLES[t] ?? 'textbox';
  }
  return null;
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

function textOf(el: Element): string {
  let out = '';
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType === 3) out += n.textContent;
    else if (n.nodeType === 1) {
      const c = n as Element;
      if (c.getAttribute('aria-hidden') === 'true') continue;
      out += ' ' + (c.tagName.toLowerCase() === 'img' ? c.getAttribute('alt') ?? '' : textOf(c)) + ' ';
    }
  }
  return out;
}

export function nameOf(el: Element): string {
  const doc = el.ownerDocument;
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const t = clean(by.split(/\s+/).map((id) => { const e = doc.getElementById(id); return e ? textOf(e) : ''; }).join(' '));
    if (t) return t;
  }
  const label = clean(el.getAttribute('aria-label'));
  if (label) return label;
  const id = el.getAttribute('id');
  if (id) {
    for (const l of Array.from(doc.querySelectorAll('label'))) {
      if (l.getAttribute('for') === id) { const t = clean(textOf(l)); if (t) return t; }
    }
  }
  const wrap = el.closest('label');
  if (wrap && wrap !== el) { const t = clean(textOf(wrap)); if (t) return t; }
  const tag = el.tagName.toLowerCase();
  if (tag === 'input') {
    const t = (el.getAttribute('type') || '').toLowerCase();
    if (t === 'button' || t === 'submit' || t === 'reset') { const v = clean(el.getAttribute('value')); if (v) return v; }
  }
  if (tag === 'img') { const a = clean(el.getAttribute('alt')); if (a) return a; }
  const content = clean(textOf(el));
  if (content) return content;
  return clean(el.getAttribute('title'));
}

export function findByRoleName(root: ParentNode, role: string, name: string): Element[] {
  const want = clean(name).toLowerCase();
  return Array.from(root.querySelectorAll('*')).filter(
    (el) => roleOf(el) === role && nameOf(el).toLowerCase() === want,
  );
}

export function isVisible(el: Element): boolean {
  const view = el.ownerDocument.defaultView;
  for (let e: Element | null = el; e; e = e.parentElement) {
    if (e.hasAttribute('hidden') || e.getAttribute('aria-hidden') === 'true') return false;
    const cs = view?.getComputedStyle(e);
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
  }
  return true;
}

export function isEnabled(el: Element): boolean {
  return !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true';
}
