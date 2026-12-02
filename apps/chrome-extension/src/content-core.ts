import { ScreenAdapter } from '../../screen-helper/src/adapter.js';
import type { Step } from '../../../skeleton/src/skill.js';
import type { Speech } from '../../../skeleton/src/speech.js';

export interface ContentEnv {
  doc: Document;
  /** Sends a message to the service worker. */
  send(msg: any): Promise<any>;
  speech: Pick<Speech, 'speak' | 'cancel'>;
  url(): string;
}

/** Everything the content script does on one page. content.ts wires it to chrome; tests wire it to a fake. */
export function createContent(env: ContentEnv) {
  const { doc } = env;
  const adapter = new ScreenAdapter(doc);
  let teacher: ScreenAdapter | null = null;

  function startTeach(startAt: number) {
    teacher = new ScreenAdapter(
      doc,
      (t) => { env.speech.speak(t); void env.send({ type: 'note', text: t }); },
      { url: env.url, spot: true, startAt, onStep: (step) => { void env.send({ type: 'step-recorded', step }); } },
    );
    teacher.startTeaching();
  }
  async function stopTeach() { if (teacher) { await teacher.record(); teacher = null; } }

  async function handle(msg: any): Promise<any> {
    switch (msg?.type) {
      case 'teach-on': startTeach(Number(msg.startAt) || 0); return { ok: true };
      case 'teach-off': await stopTeach(); return { ok: true };
      case 'say': env.speech.speak(String(msg.text)); return { ok: true };
      case 'check': return adapter.check(msg.step as Step);
      case 'run': await adapter.run(msg.step as Step); return { ok: true };
      case 'stop': await adapter.stop(); env.speech.cancel(); return { ok: true };
      default: return undefined;
    }
  }

  async function init() {
    const h = await env.send({ type: 'hello' });
    if (h?.teaching) startTeach(Number(h.startAt) || 0);
  }
  return { handle, init };
}
