import type { Step } from '../../../skeleton/src/skill.js';

/** One step in plain words, for the panel and for speech. */
export function describeStep(s: Step): string {
  const name = String(s.params.name ?? '');
  if (s.action === 'type') return `Typed '${String(s.params.text ?? '')}' in ${name}`;
  return `Pressed ${name}`;
}
