import { findByRoleName, isEnabled, isVisible, nameOf, roleOf } from '../../screen-helper/src/a11y.js';
import type { Step } from '../../../skeleton/src/skill.js';

/** What a control looked like when it was taught, kept in `step.expect`. */
export interface Traits { icon?: string; before?: string; after?: string; index?: number }
export interface Candidate {
  id: string; name: string; role: string;
  /** place among the controls with the same role (1-based) */ index: number;
  x?: number; y?: number;
  icon: string; before: string; after: string;
  score: number; why: string[];
}
export const TOP_N = 5;
/** A best guess below this is not worth a suggestion (a bare "same role, somewhere near" is not enough). */
export const SUGGEST_MIN = 3;

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const SHAPES = 'path,circle,rect,line,polyline,polygon,ellipse';

/** A short signature of the icon inside a control: its svg shapes, or its img alt. '' if none. */
export function iconOf(el: Element): string {
  const svg = el.tagName.toLowerCase() === 'svg' ? el : el.querySelector('svg');
  if (svg) {
    const shapes = Array.from(svg.querySelectorAll(SHAPES)).map((e) => `${e.tagName.toLowerCase()}${Array.from(e.attributes).map((a) => `${a.name}=${a.value}`).sort().join(',')}`).join('|');
    if (shapes) return `svg:${hash(shapes.replace(/\s+/g, ' '))}`;
  }
  const img = el.tagName.toLowerCase() === 'img' ? el : el.querySelector('img');
  const alt = img?.getAttribute('alt')?.trim();
  return alt ? `img:${alt.toLowerCase()}` : '';
}

/** Every named control with a role that a person could use, in page order. */
function controls(doc: Document): Array<{ el: Element; role: string; name: string }> {
  const out: Array<{ el: Element; role: string; name: string }> = [];
  for (const el of Array.from(doc.body?.querySelectorAll('*') ?? [])) {
    if (el.closest('#sio-overlay')) continue;
    const role = roleOf(el); if (!role) continue;
    const name = nameOf(el); if (!name || !isVisible(el)) continue;
    out.push({ el, role, name });
  }
  return out;
}

/** icon, neighbours and place of a control, to be remembered while teaching. */
export function traitsOf(doc: Document, el: Element): Traits {
  const all = controls(doc);
  const i = all.findIndex((c) => c.el === el);
  const role = roleOf(el);
  const t: Traits = {};
  const icon = iconOf(el); if (icon) t.icon = icon;
  if (i > 0) t.before = all[i - 1].name;
  if (i >= 0 && i < all.length - 1) t.after = all[i + 1].name;
  if (i >= 0) t.index = all.filter((c) => c.role === role).findIndex((c) => c.el === el) + 1;
  return t;
}

/** Traits of the one control a step points at (null if it is not exactly one). */
export function traitsForStep(doc: Document, step: Step): Traits | null {
  const found = findByRoleName(doc, String(step.params.role ?? ''), String(step.params.name ?? ''), String(step.params.key ?? ''));
  return found.length === 1 ? traitsOf(doc, found[0]) : null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** The controls that could be what a step used to point at, best first. Plain logic: same role, nearest place, same icon, same neighbours. */
export function collectCandidates(doc: Document, step: Step): Candidate[] {
  const role = String(step.params.role ?? '');
  const old = (step.expect ?? {}) as Traits;
  const ox = typeof step.params.x === 'number' ? step.params.x : undefined, oy = typeof step.params.y === 'number' ? step.params.y : undefined;
  const all = controls(doc);
  const same = all.filter((c) => c.role === role && isEnabled(c.el));
  const out: Candidate[] = same.map((c) => {
    const i = all.indexOf(c);
    const r = (c.el as HTMLElement).getBoundingClientRect?.();
    const placed = !!r && (r.width > 0 || r.height > 0);
    const x = placed ? Math.round(r.left + r.width / 2) : undefined, y = placed ? Math.round(r.top + r.height / 2) : undefined;
    const index = all.filter((o) => o.role === role).indexOf(c) + 1;
    const icon = iconOf(c.el), before = i > 0 ? all[i - 1].name : '', after = i < all.length - 1 ? all[i + 1].name : '';
    const why = [`Same kind of control (${role})`]; let score = 0;
    let near = 0;
    if (placed && ox !== undefined && oy !== undefined) near = 2 / (1 + Math.hypot(x! - ox, y! - oy) / 150);
    else if (typeof old.index === 'number') near = 2 / (1 + Math.abs(index - old.index));
    if (near >= 1) why.push('Nearly the same place');
    score += near;
    if (icon && old.icon && icon === old.icon) { score += 3; why.push('Same icon'); }
    if (before && old.before && before === old.before) { score += 1.5; why.push(`Same control before it (${before})`); }
    if (after && old.after && after === old.after) { score += 1.5; why.push(`Same control after it (${after})`); }
    return { id: '', name: c.name, role, index, ...(x !== undefined ? { x, y } : {}), icon, before, after, score: round(score), why };
  });
  return out.sort((a, b) => b.score - a.score || a.index - b.index).slice(0, TOP_N).map((c, n) => ({ ...c, id: `c${n + 1}` }));
}

export interface Pick { id: string; reasons: string[]; by: 'ai' | 'logic' }

/** The plain-logic pick: the best candidate, if it is good enough to suggest. */
export function logicPick(cands: Candidate[]): Pick | null {
  const best = cands[0];
  if (!best || best.score < SUGGEST_MIN) return null;
  return { id: best.id, reasons: best.why.slice(0, 3), by: 'logic' };
}

const SCHEMA = {
  type: 'object',
  properties: { id: { type: 'string' }, reasons: { type: 'array', items: { type: 'string' }, maxItems: 3 } },
  required: ['id', 'reasons'], additionalProperties: false,
};

/** Only an answer whose id is one of the candidates is accepted. */
export function acceptAnswer(text: unknown, cands: Candidate[]): Pick | null {
  let data: any;
  try { data = typeof text === 'string' ? JSON.parse(text) : text; } catch { return null; }
  const c = cands.find((x) => x.id === data?.id);
  if (!c) return null;
  const reasons = (Array.isArray(data.reasons) ? data.reasons : []).filter((r: unknown) => typeof r === 'string' && r.trim()).map((r: string) => r.trim().slice(0, 140)).slice(0, 3);
  return { id: c.id, reasons: reasons.length ? reasons : c.why.slice(0, 3), by: 'ai' };
}

const LANG = [{ type: 'text', languages: ['en'] }];

/** Panel only. Asks Chrome's built-in AI (if it is there) to pick one candidate; otherwise, or if its answer is not usable, the logic pick.
 *  Call it from the click on Fix it: a model that still has to download may only start downloading from a click. No network, no keys. */
export async function chooseSuggestion(old: { name: string; role: string; traits: Traits }, cands: Candidate[], o: { lm?: any; timeoutMs?: number } = {}): Promise<Pick | null> {
  const fallback = logicPick(cands);
  const lm = 'lm' in o ? o.lm : (globalThis as any).LanguageModel;
  if (!lm || cands.length === 0) return fallback;
  let session: any;
  const work = (async (): Promise<Pick | null> => {
    const opts = { expectedInputs: LANG, expectedOutputs: LANG };
    const av = await lm.availability(opts);
    if (av === 'unavailable') return null;
    session = await lm.create(opts); // from "downloadable": this call, made inside the click, starts the download
    const prompt = `A button on a web page was renamed or moved. Old control: ${JSON.stringify({ name: old.name, role: old.role, ...old.traits })}. ` +
      `Candidates on the page now: ${JSON.stringify(cands.map(({ id, name, index, icon, before, after }) => ({ id, name, index, icon, before, after })))}. ` +
      'Pick the candidate that is most likely the same control. Answer with its id and up to 3 short reasons.';
    return acceptAnswer(await session.prompt(prompt, { responseConstraint: SCHEMA }), cands);
  })();
  try {
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), o.timeoutMs ?? 15000));
    return (await Promise.race([work, timeout])) ?? fallback;
  } catch { return fallback; }
  finally { try { session?.destroy?.(); } catch { /* done */ } }
}

export const roleWord = (role: string) => (role === 'button' || role === 'link' ? role : 'control');
