// @vitest-environment-options {"url": "http://localhost:5173/arm.html"}
// Step 48 (.kiro/specs/real-done-card): the whole path from Space to the Done card against the real service in
// fake mode (--fake --slow-camera: fake arm, slow camera that fails from 18 s to 40 s, so over the end of the run
// and the after picture). A 20 s taught run, the hero at 150 ms and the 2 s quiet check all run for real.
// Random port, never 8765. Marks go to a temp file, never arm-marks.json.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { Speech } from '../../skeleton/src/speech.js';
import type { Skill } from '../../skeleton/src/skill.js';
import WS from 'ws';
import { ArmAdapter, type SocketLike } from '../../apps/arm-helper/src/adapter.js';
import { mountArmLive } from './arm-live.js';
import { fakeSynth, key, memStorage } from './test-utils.js';

const ROOT = resolve(__dirname, '../..');
const PY = resolve(ROOT, 'apps/arm-helper/.venv/bin/python');
const have = existsSync(PY);
const b64 = (bytes: number[]) => Buffer.from(bytes).toString('base64');
const CUP = Array.from({ length: 64 }, (_, i) => (i * 7) % 200 + 30);   // what the fake camera sees with the bottle on the spot
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => boolean, ms: number) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await wait(50); return f(); };

const path = [0, 1, 2, 3, 4, 5].map((i) => [i * 2, 0, 0, 0, 0, 100]);
const job: Skill = {
  version: 1, id: 'med', name: 'Get my medicine', spokenLabel: 'Get my medicine', kind: 'arm',
  steps: [{ id: 's1', action: 'move', params: { path, times: [0, 4, 8, 12, 16, 20], speed: 0.25 }, expect: { mark: { w: 8, h: 8, data: b64(CUP) } } }],
  after: { w: 8, h: 8, data: b64(CUP) },
};

// the marks go to a temp file: never the real gitignored arm-marks.json
const tmp = mkdtempSync(resolve(tmpdir(), 'sio-marks-'));
function start(port: number, slow: number, fails: [number, number] = [0, 0]): ChildProcess {
  return spawn(PY, [resolve(ROOT, 'apps/arm-helper/service/server.py'), '--fake', '--port', String(port), '--slow-camera', String(slow), '--camera-fails', String(fails[0]), String(fails[1])],
    { stdio: 'ignore', env: { ...process.env, ARM_MARKS_FILE: resolve(tmp, 'arm-marks.json') } });
}

describe.skipIf(!have)('real-arm timing: Space to the Done card (fake arm, slow camera)', () => {
  let proc: ChildProcess; const port = 18700 + Math.floor(Math.random() * 200);
  beforeAll(async () => { proc = start(port, 0.3, [18, 40]); await wait(1500); });
  afterAll(() => { proc.kill(); rmSync(tmp, { recursive: true, force: true }); });

  it('shows the Done card and the Done chip after a run of several seconds', async () => {
    document.documentElement.innerHTML = readFileSync('arm.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
    const adapter = new ArmAdapter({ url: `ws://127.0.0.1:${port}`, socketFactory: (u) => new WS(u) as unknown as SocketLike });
    await adapter.marks({ start: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, drop: { x: 0.6, y: 0.1, w: 0.2, h: 0.2 } });
    const storage = memStorage(); storage.setItem('sio.arm.live.v1', JSON.stringify([job]));
    const { synth } = fakeSynth();
    mountArmLive(document, { adapter, speech: new Speech(synth), storage, dwellMs: 300 });
    await wait(1500);
    key(' ');
    await wait(100); key(' ');
    const card = document.getElementById('arm-card')!;
    const shown = await until(() => !card.hidden, 70000);
    const dump = `card=${card.className} text=${card.textContent} chip=${document.getElementById('hero-state')?.textContent} status=${document.getElementById('status')!.textContent}`;
    expect(shown, dump).toBe(true);
    expect(card.textContent, dump).toContain('Done');
    await wait(5000);   // later quiet checks never take the Done card or chip away
    const chip = () => document.getElementById('hero-state')!.textContent;
    expect(card.hidden, `chip=${chip()} status=${document.getElementById('status')!.textContent}`).toBe(false);
    expect(chip(), `card=${card.textContent} status=${document.getElementById('status')!.textContent} log=${document.getElementById('log')!.textContent}`).toBe('Done · the medicine bottle is at the drop-off spot');
  }, 110000);
});
