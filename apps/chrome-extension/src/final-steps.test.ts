// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSim, type Sim } from './page-sim.js';
import { createBg } from './bg.js';
import { listJobs } from './storage.js';
import { mountPanel } from './panel.js';

const A = 'https://call.test/';
const pages = { [A]: '<button>Contacts</button><button>Mom</button><button>Call</button>' };
let sim: Sim;
const settle = () => new Promise((r) => setTimeout(r, 20));
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

beforeEach(async () => {
  sim = makeSim(pages); (globalThis as any).chrome = sim.chrome;
  const bg = createBg();
  sim.chrome.runtime.onMessage.addListener((m: any, s: any, send: any) => {
    if (m.type === 'teach-update' || m.type === 'note') return false;
    bg.handle(m, s).then(send); return true;
  });
  await sim.open(A);
  document.body.innerHTML = '<main id="app"></main>'; mountPanel(document); await settle();
  q('#teach').click(); await settle();
  for (const b of Array.from(sim.tabs[0].doc.querySelectorAll('button'))) { b.click(); await settle(); }
});
const save = async () => { q('#done').click(); q<HTMLInputElement>('#name').value = 'Call Mom'; q<HTMLFormElement>('#save').requestSubmit(); await settle(); return (await listJobs())[0].steps.map((s) => s.final === true); };

describe('final steps when teaching', () => {
  it('the last step is final by default', async () => {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('#steps-final input[type=checkbox]'));
    expect(boxes.map((b) => b.checked)).toEqual([false, false, true]);
    expect(await save()).toEqual([false, false, true]);
  });
  it('the helper can tick any other step as final', async () => {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('#steps-final input[type=checkbox]'));
    boxes[1].checked = true; boxes[1].dispatchEvent(new Event('change'));
    expect(await save()).toEqual([false, true, true]);
  });
  it('the helper can untick the default', async () => {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('#steps-final input[type=checkbox]'));
    boxes[2].checked = false; boxes[2].dispatchEvent(new Event('change'));
    expect(await save()).toEqual([false, false, false]);
  });
});
