import { listJobs } from './storage.js';

const MARK = '<svg class="mark" viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="16" cy="16" r="12"/><path d="M16 16V8M16 16l5 3"/></svg>';

/** The side panel. Plain DOM; all work goes through messages to the service worker. */
export function mountPanel(doc: Document) {
  const app = doc.getElementById('app')!;
  app.innerHTML = `
<header class="top"><p class="wordmark">${MARK}<span>Show It <em>Once</em></span></p></header>
<section aria-labelledby="h-teach">
  <h2 id="h-teach" class="label">Teach a job</h2>
  <button type="button" id="teach" class="primary">Teach a job</button>
  <div id="teaching" hidden>
    <p class="rec" id="rec">Recording. Do the task on the page, once. I list each step below.</p>
    <ol id="steps" class="lines" aria-label="Steps so far" aria-live="polite"></ol>
    <p id="note" class="quiet" role="status"></p>
    <form id="save" autocomplete="off">
      <label for="name">Name of the job</label><input id="name" type="text">
      <label for="by">Taught by</label><input id="by" type="text" value="a helper">
      <div class="row"><button type="submit" class="primary">Save</button><button type="button" id="cancel">Cancel</button></div>
    </form>
  </div>
  <p id="teach-msg" class="quiet" role="status"></p>
</section>
<section aria-labelledby="h-jobs">
  <h2 id="h-jobs" class="label">Jobs</h2>
  <ul id="jobs" class="jobs"></ul>
</section>
<section aria-labelledby="h-switch">
  <h2 id="h-switch" class="label">Switch mode</h2>
  <label class="inline" for="switchmode"><input type="checkbox" id="switchmode">Switch mode</label>
  <p class="quiet">Shows the scanning menu over the page. Space is the switch. Escape is STOP.</p>
</section>
<section aria-labelledby="h-checks">
  <h2 id="h-checks" class="label">Checks</h2>
  <p id="run-status" class="quiet" role="status"></p>
  <ol id="checks" class="checks" aria-label="Checks"></ol>
  <button type="button" id="stop" class="stop">STOP</button>
</section>`;
  const $ = <T extends HTMLElement>(id: string) => doc.getElementById(id) as T;
  const send = (m: any): Promise<any> => Promise.resolve(chrome.runtime.sendMessage(m)).catch(() => undefined);

  const teachBtn = $('teach'), teaching = $('teaching'), stepsEl = $('steps'), noteEl = $('note'), msg = $('teach-msg');
  const showLines = (lines: string[]) => stepsEl.replaceChildren(...lines.map((t) => { const li = doc.createElement('li'); li.textContent = t; return li; }));
  const setTeaching = (on: boolean) => { teaching.hidden = !on; teachBtn.hidden = on; };

  const sw = $<HTMLInputElement>('switchmode');
  sw.addEventListener('change', () => { void chrome.storage.local.set({ switchMode: sw.checked }); });
  void chrome.storage.local.get('switchMode').then((r: any) => { sw.checked = r.switchMode === true; });
  // any switch press stops a running job, also when the panel has focus
  let busy = false;
  doc.addEventListener('keydown', (e) => {
    if (!busy || (e.key !== ' ' && e.key !== 'Escape' && e.code !== 'Space')) return;
    e.preventDefault();
    if (!e.repeat) void send({ type: 'stop' });
  }, true);
  const checks = $('checks'), runStatus = $('run-status');
  $('stop').addEventListener('click', () => { void send({ type: 'stop' }); });

  async function renderJobs() {
    const jobs = await listJobs();
    $('h-jobs').textContent = `Jobs · ${jobs.length} taught`;
    $('jobs').replaceChildren(...jobs.map((j) => {
      const li = doc.createElement('li');
      const name = doc.createElement('span'); name.className = 'job-name'; name.textContent = j.name;
      const by = doc.createElement('span'); by.className = 'quiet'; by.textContent = j.taught ? `Taught by ${j.taught.by}` : 'Taught here';
      const run = doc.createElement('button'); run.type = 'button'; run.textContent = 'Run'; run.setAttribute('aria-label', `Run ${j.name}`);
      run.addEventListener('click', () => { void send({ type: 'run-job', id: j.id }); });
      li.append(name, by, run);
      return li;
    }));
  }

  teachBtn.addEventListener('click', async () => {
    msg.textContent = '';
    const r = await send({ type: 'teach-start' });
    if (!r?.ok) { msg.textContent = r?.reason ?? 'I could not start. Try again.'; return; }
    showLines([]); noteEl.textContent = ''; setTeaching(true);
    $<HTMLInputElement>('name').focus();
  });
  $('cancel').addEventListener('click', async () => {
    await send({ type: 'teach-cancel' });
    setTeaching(false); showLines([]); msg.textContent = 'Thrown away. Nothing was saved.';
  });
  $('save').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await send({ type: 'teach-save', name: $<HTMLInputElement>('name').value, by: $<HTMLInputElement>('by').value });
    if (!r?.ok) { msg.textContent = r?.reason ?? 'I could not save.'; return; }
    setTeaching(false); showLines([]); $<HTMLInputElement>('name').value = '';
    msg.textContent = `Saved ${r.skill.name}.`;
    await renderJobs();
  });

  chrome.runtime.onMessage.addListener((m: any) => {
    if (m?.type === 'run-start') busy = true;
    else if (m?.type === 'run-end') busy = false;
    if (m?.type === 'teach-update') showLines(m.lines);
    else if (m?.type === 'note') noteEl.textContent = m.text;
    else if (m?.type === 'run-start') { checks.replaceChildren(); runStatus.textContent = `Running ${m.name}`; }
    else if (m?.type === 'check') {
      const li = doc.createElement('li');
      const ok = m.result === 'ok';
      li.className = ok ? 'pass' : 'fail';
      li.textContent = ok ? `✓ Checked: ${m.text}` : `✗ ${m.text}: ${m.result}`;
      checks.append(li);
    }
    else if (m?.type === 'status') runStatus.textContent = m.text;
    else if (m?.type === 'run-end') runStatus.textContent = { done: 'Done.', failed: `Stopped. ${m.reason}`, stopped: 'Stopped.', busy: 'Already running.' }[m.status as string] ?? '';
    return false;
  });
  chrome.storage?.onChanged?.addListener((c: any) => { if (c.jobs) void renderJobs(); });

  void (async () => {
    await renderJobs();
    const s = await send({ type: 'teach-state' });
    if (s?.teaching) { setTeaching(true); showLines(s.lines ?? []); }
  })();
  return { renderJobs };
}
