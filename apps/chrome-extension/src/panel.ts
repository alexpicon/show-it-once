import { getChecks, listJobs } from './storage.js';
import type { Skill, Step } from '../../../skeleton/src/skill.js';
import { describeCheck } from './rehearsal.js';
import { chooseSuggestion, logicPick, roleWord, type Candidate } from './suggest.js';
import { plainReason } from './plain-reason.js';
import { savesLine } from './presses-text.js';

const MARK = '<svg class="mark" viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="16" cy="16" r="12"/><path d="M16 16V8M16 16l5 3"/></svg>';

/** The side panel. Plain DOM; all work goes through messages to the service worker. */
export function mountPanel(doc: Document) {
  const app = doc.getElementById('app')!;
  app.innerHTML = `
<header class="top"><h1 class="wordmark">${MARK}<span>Show It <em>Once</em></span></h1></header>
<section aria-labelledby="h-teach">
  <h2 id="h-teach" class="label">Teach a job</h2>
  <button type="button" id="teach" class="primary">Teach a job</button>
  <div id="teaching" hidden>
    <p class="rec" id="rec"><span class="dot" aria-hidden="true"></span>Recording. Do it once on the page.</p>
    <ol id="steps" class="lines" aria-label="Steps so far"></ol>
    <p id="note" class="quiet" role="status"></p>
    <div id="m1" class="row"><button type="button" id="done" class="primary">Done</button><button type="button" id="cancel-rec">Cancel</button></div>
    <form id="save" autocomplete="off" hidden>
      <label for="name">Name of the job</label><input id="name" type="text">
      <label for="by">Taught by</label><input id="by" type="text" value="a helper">
      <ol id="steps-named" class="lines" aria-label="Steps"></ol>
      <details id="more">
        <summary>More options</summary>
        <p class="quiet">Tick "Final step" on the step that does the real thing (Send, Call, Join, Play, Buy, Delete). The last step is ticked for you. A morning check never presses a final step.</p>
        <ol id="steps-final" class="lines" aria-label="Final steps"></ol>
        <div id="success-box">
          <p id="success-line" class="quiet" role="status">Success looks like: nothing yet. Do the last step and I will look at the page.</p>
          <label for="success-text">What the page should say (edit)</label>
          <input id="success-text" type="text" autocomplete="off">
          <button type="button" id="success-none">None</button>
        </div>
      </details>
      <div class="row"><button type="submit" class="primary">Save</button><button type="button" id="cancel">Cancel</button></div>
    </form>
  </div>
  <p id="teach-msg" class="quiet" role="status"></p>
</section>
<section id="sec-jobs" aria-labelledby="h-jobs">
  <h2 id="h-jobs" class="label">Jobs</h2>
  <ul id="jobs" class="jobs"></ul>
  <button type="button" id="check-now">Check my jobs now</button>
  <p id="rehearse-state" class="quiet" role="status"></p>
  <div id="suggest" class="card" role="group" aria-labelledby="suggest-label" hidden></div>
  <p id="fix-state" class="rec" role="status" hidden></p>
  <button type="button" id="fix-cancel" hidden>Cancel the fix</button>
</section>
<section id="sec-settings" aria-labelledby="h-settings">
  <h2 id="h-settings" class="label">Settings</h2>
  <details id="settings">
    <summary>Settings</summary>
    <label class="inline" for="speech"><input type="checkbox" id="speech" checked>Speak aloud</label>
    <label for="scan">Scan time per item: <output id="scan-out" for="scan">2.0 s</output></label>
    <input type="range" id="scan" min="500" max="5000" step="250" value="2000">
    <label for="at">Morning check time</label>
    <input type="time" id="at" value="07:00">
    <p class="quiet">Every day at this time I rehearse each job in a background tab. I press the safe steps and only look for the final one.</p>
    <label for="topic">Phone alert topic (optional)</label>
    <input type="text" id="topic" autocomplete="off" spellcheck="false">
    <p class="quiet" id="topic-help">Off by default. If you type a topic, "Tell my helper" also sends the job name and the reason to https://ntfy.sh/your-topic, so a phone with the free ntfy app can show it. Only those two things are sent, and only then. Anyone who knows the topic name can read them, so pick one that is hard to guess. Letters, numbers, - and _ only.</p>
    <label for="proof-secs">Wait for the proof, seconds</label>
    <input type="number" id="proof-secs" min="1" max="600" value="60">
    <p class="quiet">After a job runs, I wait this long for the page to say what it said while you taught it.</p>
    <label class="inline" for="compare"><input type="checkbox" id="compare">Compare: replay by spot</label>
    <p class="quiet">For the demo: a replay that remembers where you clicked, like a screen recorder.</p>
  </details>
</section>
<section id="sec-switch" aria-labelledby="h-switch">
  <h2 id="h-switch" class="label">Switch mode</h2>
  <label class="inline" for="switchmode"><input type="checkbox" id="switchmode">Switch mode</label>
  <p class="quiet">Shows the scanning menu over the page. Space is the switch. Escape is STOP.</p>
</section>
<section aria-labelledby="h-checks">
  <h2 id="h-checks" class="label">Checks</h2>
  <p id="run-status" class="quiet" role="status"></p>
  <ol id="checks" class="checks" aria-label="Checks"></ol>
  <div id="choices" class="row" role="group" aria-label="What now?" hidden></div>
  <button type="button" id="stop" class="stop">STOP</button>
</section>`;
  const $ = <T extends HTMLElement>(id: string) => doc.getElementById(id) as T;
  const send = (m: any): Promise<any> => Promise.resolve(chrome.runtime.sendMessage(m)).catch(() => undefined);

  const teachBtn = $('teach'), teaching = $('teaching'), stepsEl = $('steps'), noteEl = $('note'), msg = $('teach-msg');
  // Final steps: the last step is final unless the helper ticks otherwise
  let finals = new Set<number>(); let touched = false; let lastLines: string[] = [];
  const finalList = () => (touched ? [...finals].sort((a, b) => a - b) : lastLines.length ? [lastLines.length - 1] : []);
  const showLines = (lines: string[]) => {
    lastLines = lines;
    if (lines.length === 0) { finals = new Set(); touched = false; }
    const on = new Set(finalList());
    const plain = (word: boolean) => lines.map((t, i) => { const li = doc.createElement('li'); li.textContent = word && on.has(i) ? `${t} (final step)` : t; return li; });
    stepsEl.replaceChildren(...plain(false)); $('steps-named').replaceChildren(...plain(true));
    $('steps-final').replaceChildren(...lines.map((t, i) => {
      const li = doc.createElement('li');
      const text = doc.createElement('span'); text.className = 'text'; text.textContent = t;
      const lab = doc.createElement('label'); lab.className = 'inline final';
      const box = doc.createElement('input'); box.type = 'checkbox'; box.checked = on.has(i);
      box.setAttribute('aria-label', `Step ${i + 1} does the real thing (final step)`);
      box.addEventListener('change', () => { if (!touched) { finals = new Set(finalList()); touched = true; } if (box.checked) finals.add(i); else finals.delete(i); showLines(lastLines); });
      const w = doc.createElement('span'); w.textContent = 'Final step';
      lab.append(box, w); li.append(text, lab); return li;
    }));
  };
  const setTeaching = (on: boolean) => {
    teaching.hidden = !on; teachBtn.hidden = on;
    for (const id of ['sec-jobs', 'sec-settings', 'sec-switch']) $(id).hidden = on;
    $('save').hidden = true; $('m1').hidden = false; $('rec').hidden = false; $<HTMLDetailsElement>('more').open = false;
  };
  const sayLive = (t: string) => { msg.textContent = ''; msg.textContent = t; };
  // Success looks like: the page's new text, which the helper can edit or turn off (None)
  const sText = $<HTMLInputElement>('success-text'), sLine = $('success-line');
  let sNone = false, sEdited = false;
  const showSuccess = () => {
    const t = sText.value.trim();
    sLine.textContent = sNone || !t ? (sNone ? "Success: none. I won't check the page." : 'Success looks like: nothing yet. Do the last step and I will look at the page.') : `Success looks like: the page says "${t}"`;
  };
  const successValue = (): string | null => (sNone ? null : sText.value.trim() || null);
  const resetSuccess = (text = '') => { sNone = false; sEdited = false; sText.value = text; showSuccess(); };
  sText.addEventListener('input', () => { sEdited = true; sNone = false; showSuccess(); });
  $('success-none').addEventListener('click', () => { sNone = true; sEdited = true; sText.value = ''; showSuccess(); });

  const sw = $<HTMLInputElement>('switchmode');
  sw.addEventListener('change', () => { void chrome.storage.local.set({ switchMode: sw.checked }); });
  void chrome.storage.local.get('switchMode').then((r: any) => { sw.checked = r.switchMode === true; });
  const at = $<HTMLInputElement>('at');
  at.addEventListener('change', () => { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(at.value)) void patch({ rehearseAt: at.value }); });
  const proofSecs = $<HTMLInputElement>('proof-secs');
  proofSecs.addEventListener('change', () => { const n = Number(proofSecs.value); if (n >= 1 && n <= 600) void patch({ successSecs: n }); });
  const topic = $<HTMLInputElement>('topic'), scan = $<HTMLInputElement>('scan'), speechBox = $<HTMLInputElement>('speech'), compare = $<HTMLInputElement>('compare');
  const patch = async (p: Record<string, unknown>) => { const { settings } = await chrome.storage.local.get('settings'); await chrome.storage.local.set({ settings: { ...(settings ?? {}), ...p } }); };
  topic.addEventListener('change', () => { const v = topic.value.trim(); if (v !== '' && !/^[A-Za-z0-9_-]{1,64}$/.test(v)) { topic.setAttribute('aria-invalid', 'true'); $('topic-help').textContent = 'That topic has characters I can\'t use. Letters, numbers, - and _ only.'; return; } topic.removeAttribute('aria-invalid'); void patch({ ntfyTopic: v }); });
  scan.addEventListener('input', () => { $('scan-out').textContent = `${(Number(scan.value) / 1000).toFixed(1)} s`; void patch({ scanMs: Number(scan.value) }); });
  speechBox.addEventListener('change', () => { void patch({ speech: speechBox.checked }); });
  compare.addEventListener('change', () => { void patch({ compare: compare.checked }); });
  void chrome.storage.local.get('settings').then(({ settings }: any) => {
    at.value = settings?.rehearseAt ?? '07:00'; topic.value = settings?.ntfyTopic ?? ''; scan.value = String(settings?.scanMs ?? 2000); speechBox.checked = settings?.speech !== false; compare.checked = settings?.compare === true; proofSecs.value = String(settings?.successSecs ?? 60);
    $('scan-out').textContent = `${(Number(scan.value) / 1000).toFixed(1)} s`;
  });
  const choicesEl = $('choices');
  // any switch press stops a running job, also when the panel has focus
  let busy = false;
  let keep: { postMessage(m: any): void; disconnect(): void } | null = null; let pinger: ReturnType<typeof setInterval>;
  let spotRows = new Map<number, { n: number; text: string; result: string }>();
  doc.addEventListener('keydown', (e) => {
    if (!busy || (e.key !== ' ' && e.key !== 'Escape' && e.code !== 'Space')) return;
    e.preventDefault();
    if (!e.repeat) void send({ type: 'stop' });
  }, true);
  const checks = $('checks'), runStatus = $('run-status');
  $('stop').addEventListener('click', () => { void send({ type: 'stop' }); });

  /** the job whose "Delete 'x'?" ask is open in the panel */
  let asking: string | null = null;
  let focusAfter: string | null = null;
  async function renderJobs() {
    const jobs = await listJobs();
    const checks = await getChecks(); const now = new Date();
    $('h-jobs').textContent = `Jobs · ${jobs.length} taught`;
    $('jobs').replaceChildren(...jobs.map((j) => {
      const li = doc.createElement('li'); li.dataset.id = j.id;
      const name = doc.createElement('span'); name.className = 'job-name'; name.textContent = j.name;
      const by = doc.createElement('span'); by.className = 'quiet'; by.textContent = j.taught ? `Taught by ${j.taught.by}` : 'Taught here';
      const run = doc.createElement('button'); run.type = 'button'; run.textContent = 'Run'; run.setAttribute('aria-label', `Run ${j.name}`); run.dataset.run = '1';
      run.addEventListener('click', () => { msg.textContent = ''; void send({ type: 'run-job', id: j.id }); });
      const last = doc.createElement('span'); last.className = checks[j.id] && !checks[j.id].ok ? 'last broken' : 'last quiet'; last.textContent = describeCheck(checks[j.id], now);
      const saves = doc.createElement('span'); saves.className = 'saves quiet'; saves.textContent = savesLine(j.byHand);
      li.append(name, by, ...(saves.textContent ? [saves] : []), last, run);
      if (checks[j.id] && !checks[j.id].ok) {
        const fix = doc.createElement('button'); fix.type = 'button'; fix.className = 'primary'; fix.textContent = 'Fix it'; fix.setAttribute('aria-label', `Fix ${j.name}`);
        fix.addEventListener('click', () => {
          msg.textContent = '';
          const c = checks[j.id], step = j.steps.find((x) => x.id === c.stepId), cands = c.candidates ?? [];
          // a look-alike worth suggesting: ask first (this runs inside the click, so Chrome's AI may start its download), else straight to "show me"
          if (step && logicPick(cands)) void suggest(j, step, cands); else void startFix(j);
        });
        li.append(fix);
      }
      const del = doc.createElement('button'); del.type = 'button'; del.className = 'del'; del.textContent = 'Delete'; del.setAttribute('aria-label', `Delete ${j.name}`);
      del.addEventListener('click', () => { msg.textContent = ''; asking = j.id; void renderJobs(); });
      li.append(del);
      if (asking === j.id) {
        const ask = doc.createElement('div'); ask.className = 'ask'; ask.setAttribute('role', 'group'); ask.setAttribute('aria-label', `Delete ${j.name}?`);
        const q = doc.createElement('p'); q.className = 'lead'; q.textContent = `Delete '${j.name}'? This can't be undone.`;
        const yes = doc.createElement('button'); yes.type = 'button'; yes.className = 'stop'; yes.textContent = 'Delete';
        const keep = doc.createElement('button'); keep.type = 'button'; keep.textContent = 'Keep it';
        const close = () => { asking = null; focusAfter = `del:${j.id}`; void renderJobs(); };
        keep.addEventListener('click', close);
        ask.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
        yes.addEventListener('click', async () => {
          const r = await send({ type: 'delete-job', id: j.id });
          asking = null;
          if (!r?.ok) { focusAfter = `del:${j.id}`; msg.textContent = plainReason(r?.reason ?? 'I could not delete it.'); await renderJobs(); return; }
          const at = jobs.findIndex((x) => x.id === j.id), next = jobs[at + 1] ?? jobs[at - 1];
          focusAfter = next ? `run:${next.id}` : 'teach';
          msg.textContent = ''; msg.textContent = `Deleted ${j.name}.`;
          await renderJobs();
        });
        ask.append(q, yes, keep); li.append(ask);
      }
      return li;
    }));
    if (focusAfter || asking) {
      const f = focusAfter; focusAfter = null;
      const find = (sel: string) => doc.querySelector<HTMLElement>(sel);
      const target = asking ? find(`#jobs .ask button:not(.stop)`) : f === 'teach' ? teachBtn : f?.startsWith('run:') ? find(`#jobs li[data-id="${f.slice(4)}"] button[data-run]`) : f?.startsWith('del:') ? find(`#jobs li[data-id="${f.slice(4)}"] button.del`) : null;
      target?.focus();
    }
  }

  const startFix = async (j: Skill) => {
    setFix('Opening the page…', true);
    const r = await send({ type: 'fix-start', id: j.id });
    if (!r?.ok) setFix(plainReason(r?.reason ?? 'I could not start the fix.'), false);
  };
  const card = $('suggest');
  /** The suggestion card: what looks like the new control, why, and two choices. Nothing is pressed until the helper chooses. */
  async function suggest(j: Skill, step: Step, cands: Candidate[]) {
    card.hidden = true; setFix('Looking at the page…', false);
    const pick = await chooseSuggestion({ name: String(step.params.name ?? ''), role: String(step.params.role ?? ''), traits: (step.expect ?? {}) as any }, cands);
    const cand = pick && cands.find((c) => c.id === pick.id);
    if (!pick || !cand) { void startFix(j); return; }
    setFix('', false);
    const el = (tag: string, text = '', cls = '') => { const e = doc.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
    const label = el('p', pick.by === 'logic' ? 'Best guess' : 'Suggestion', 'label'); label.id = 'suggest-label';
    const line = el('p', `${step.params.name} is gone. I think ${cand.name} is the same ${roleWord(String(step.params.role ?? ''))}.`, 'lead');
    const why = el('ul', '', 'why'); why.setAttribute('aria-label', 'Why'); for (const r of pick.reasons) why.append(el('li', r));
    const use = el('button', `Use ${cand.name}`, 'primary') as HTMLButtonElement; use.type = 'button';
    const no = el('button', "No, I'll show you") as HTMLButtonElement; no.type = 'button';
    const row = el('div', '', 'row'); row.append(use, no);
    const small = el('p', pick.by === 'ai' ? "Suggested by Chrome's built-in AI, on this computer. Nothing is sent anywhere. Nothing is pressed until you choose." : 'Suggested by matching place, icon and order. Nothing is sent anywhere. Nothing is pressed until you choose.', 'quiet');
    card.replaceChildren(label, line, why, row, small); card.hidden = false;
    use.focus();
    use.addEventListener('click', async () => {
      card.hidden = true; setFix('Checking the whole job…', false);
      const r = await send({ type: 'fix-use', id: j.id, candidateId: cand.id });
      if (!r?.ok) setFix(r?.reason ?? 'I could not use that.', false);
    });
    no.addEventListener('click', () => { card.hidden = true; void startFix(j); });
  }

  const fixEl = $('fix-state'), fixCancel = $('fix-cancel');
  const setFix = (text: string, cancel: boolean, good = false) => { fixEl.textContent = text; fixEl.hidden = text === ''; fixEl.classList.toggle('good', good); fixCancel.hidden = !cancel; };
  fixCancel.addEventListener('click', async () => { await send({ type: 'teach-cancel' }); setFix('Fix cancelled. Nothing was changed.', false); });
  $('check-now').addEventListener('click', () => { msg.textContent = ''; void send({ type: 'rehearse-all' }); });

  teachBtn.addEventListener('click', async () => {
    msg.textContent = '';
    const r = await send({ type: 'teach-start' });
    if (!r?.ok) { msg.textContent = plainReason(r?.reason ?? 'I could not start. Try again.'); return; }
    showLines([]); resetSuccess(); noteEl.textContent = ''; setTeaching(true);
    sayLive('Recording.'); $('done').focus();
  });
  $('cancel-rec').addEventListener('click', () => $('cancel').click());
  $('done').addEventListener('click', () => {
    if (lastLines.length === 0) { sayLive('No steps yet. Do the task on the page first.'); return; }
    $('m1').hidden = true; $('save').hidden = false; $('rec').hidden = true; showLines(lastLines);
    sayLive('Done. Name your job.'); $<HTMLInputElement>('name').focus();
  });
  $('cancel').addEventListener('click', async () => {
    await send({ type: 'teach-cancel' });
    setTeaching(false); showLines([]); resetSuccess(); msg.textContent = 'Thrown away. Nothing was saved.';
  });
  $('save').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await send({ type: 'teach-save', name: $<HTMLInputElement>('name').value, by: $<HTMLInputElement>('by').value, finals: finalList(), success: successValue() });
    if (!r?.ok) { msg.textContent = r?.reason ?? 'I could not save.'; return; }
    setTeaching(false); showLines([]); resetSuccess(); $<HTMLInputElement>('name').value = '';
    msg.textContent = `Saved ${r.skill.name}.`;
    await renderJobs();
  });

  chrome.runtime.onMessage.addListener((m: any) => {
    if (m?.type === 'run-start') { busy = true; if (!keep) { keep = chrome.runtime.connect?.({ name: 'sio-keepalive' }) ?? null; pinger = setInterval(() => { try { keep?.postMessage({ ping: true }); } catch { /* worker restarted */ } }, 20000); } }
    else if (m?.type === 'run-end') { busy = false; clearInterval(pinger); try { keep?.disconnect(); } catch { /* closed */ } keep = null; }
    if (m?.type === 'fix-state' || m?.type === 'fix-done') card.hidden = true;
    if (m?.type === 'fix-state') setFix(m.text, m.teaching === true || m.text !== '');
    else if (m?.type === 'fix-done') setFix(m.ok ? (Number(m.seconds) < 1 ? 'Fixed · checked again, OK' : `Fixed · took ${m.seconds} s`) : `Still broken. ${plainReason(m.reason)}`, false, m.ok === true);
    else if (m?.type === 'rehearse-state') { $('rehearse-state').textContent = m.text; busy = m.text !== ''; }
    else if (m?.type === 'teach-update') showLines(m.lines);
    else if (m?.type === 'success-guess') { if (!sEdited) { sNone = false; sText.value = m.text ?? ''; showSuccess(); } }
    else if (m?.type === 'note') noteEl.textContent = m.text;
    else if (m?.type === 'run-start') { spotRows = new Map(); checks.replaceChildren(); runStatus.textContent = `Running ${m.name}`; }
    else if (m?.type === 'compare-spot') { spotRows = new Map(m.rows.map((r: any) => [r.n, r])); }
    else if (m?.type === 'check' && spotRows.size > 0) {
      const spot = spotRows.get(m.n);
      const li = doc.createElement('li');
      const title = doc.createElement('strong'); title.textContent = m.text;
      const pair = doc.createElement('div'); pair.className = 'pair';
      const side = (who: string, text: string, ok: boolean) => { const d = doc.createElement('div'); d.className = ok ? 'pass' : 'fail'; d.textContent = `${who}: ${text}`; return d; };
      const ok = m.result === 'ok';
      pair.append(side('By spot', spot ? spot.result : 'not replayed', !!spot && /^(✓|Skipped)/.test(spot.result)), side('Ours', ok ? '✓ Found it by name' : `✗ ${plainReason(m.result)}`, ok));
      li.append(title, pair); checks.append(li);
    }
    else if (m?.type === 'check') {
      const li = doc.createElement('li');
      const ok = m.result === 'ok';
      li.className = ok ? 'pass' : 'fail';
      li.textContent = ok ? `✓ Checked: ${m.text}` : `✗ ${m.text}: ${plainReason(m.result)}`;
      checks.append(li);
    }
    else if (m?.type === 'choices') {
      choicesEl.replaceChildren(...m.options.map((o: any) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = o.label; b.addEventListener('click', () => { void send({ type: 'choice', id: o.id }); }); return b; }));
      choicesEl.hidden = false;
    }
    else if (m?.type === 'choices-off') { choicesEl.hidden = true; choicesEl.replaceChildren(); }
    else if (m?.type === 'status') { runStatus.classList.remove('good'); runStatus.textContent = m.text; }
    else if (m?.type === 'run-end') { runStatus.classList.toggle('good', m.status === 'done'); runStatus.textContent = m.message ?? ({ done: 'Done.', failed: `Stopped. ${plainReason(m.reason)}`, stopped: 'Stopped.', busy: 'Already running.' }[m.status as string] ?? ''); }
    return false;
  });
  chrome.storage?.onChanged?.addListener((c: any) => { if (c.jobs || c.checks) void renderJobs(); });

  void (async () => {
    await renderJobs();
    const s = await send({ type: 'teach-state' });
    if (s?.teaching) { setTeaching(true); $('done').focus(); showLines(s.lines ?? []); if (s.success) resetSuccess(s.success); }
  })();
  return { renderJobs };
}
