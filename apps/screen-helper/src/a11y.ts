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
  const title = clean(el.getAttribute('title'));
  if (title) return title;
  if (tag === 'input' || tag === 'textarea') {
    const ph = clean(el.getAttribute('placeholder'));
    if (ph) return ph;
    const nm = clean((el.getAttribute('name') || '').replace(/[_-]+/g, ' '));
    if (nm && !['button', 'submit', 'reset', 'hidden', 'image', 'checkbox', 'radio', 'file'].includes((el.getAttribute('type') || '').toLowerCase())) return nm.charAt(0).toUpperCase() + nm.slice(1);
  }
  return '';
}

const UNIT = '(?:hours?|minutes?|seconds?)';
const DURATION = new RegExp(`[\\s,.]*(?:\\d+ ${UNIT}(?:,? (?:and )?\\d+ ${UNIT})*|\\d{1,2}(?::\\d{2}){1,2})\\s*$`, 'i');
const VIEWS = /\s+by\s.+?\s\d[\d.,]*\s?[KMB]?\s+views?\b.*$/i;
/** A link's name without a trailing duration ("3 minutes, 35 seconds", "3:35") and without a "by <channel> N views ..." tail. */
export function cleanLinkName(name: string): string {
  const n = clean(name);
  const out = clean(n.replace(VIEWS, '').replace(DURATION, ''));
  return out || n;
}

const NON_TEXT = ['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'image', 'color', 'range', 'hidden'];
const TEXT_ROLES = ['textbox', 'searchbox', 'combobox'];

/** True for text boxes and text areas (the places where a helper types), including inputs with role combobox or searchbox. */
export function isTextField(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return true;
  if (tag !== 'input') return false;
  const type = (el.getAttribute('type') || 'text').toLowerCase();
  if (type === 'hidden') return false;
  const role = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (role && TEXT_ROLES.includes(role)) return true;
  return !NON_TEXT.includes(type);
}

/** A stable key for a text field besides its spoken name: the name attribute, then the id. */
export function fieldKey(el: Element): string {
  if (!isTextField(el)) return '';
  return clean(el.getAttribute('name')) || clean(el.getAttribute('id'));
}

export function findByRoleName(root: ParentNode, role: string, name: string, key = ''): Element[] {
  const want = clean(name).toLowerCase();
  const all = Array.from(root.querySelectorAll('*')).filter((el) => roleOf(el) === role);
  const exact = all.filter((el) => nameOf(el).toLowerCase() === want);
  if (exact.length) return exact;
  if (role === 'link') {
    // tolerant: the page's link name may carry a duration or a views tail the teaching did not
    const clean2 = cleanLinkName(want).toLowerCase();
    return all.filter((el) => cleanLinkName(nameOf(el)).toLowerCase() === clean2);
  }
  if (!TEXT_ROLES.includes(role)) return exact;
  // a text field whose name changed: its stable key, then the one visible field whose placeholder starts with the same word
  const fields = Array.from(root.querySelectorAll('*')).filter(isTextField);
  const k = clean(key);
  if (k) {
    const byKey = fields.filter((el) => fieldKey(el) === k);
    if (byKey.length) return byKey;
  }
  const first = want.split(' ')[0];
  if (!first) return [];
  const byWord = fields.filter((el) => isVisible(el) && clean(el.getAttribute('placeholder')).toLowerCase().split(' ')[0] === first);
  return byWord.length === 1 ? byWord : [];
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
