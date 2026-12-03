/** The only place safety constants live. */
export const MAX_SPEED = 0.5;
export const CHECK_TIMEOUT_MS = 5000;
export const RUN_TIMEOUT_MS = 30000;
export const STOP_TIMEOUT_MS = 3000;
export const HONEST_LINE =
  "It replays the exact move and can't really see. The object goes on its mark. Keep hands out of the reach. STOP works when this page is focused. Keep a hand on the power switch for the first runs.";

export function clampSpeed(v: unknown): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return 0;
  return Math.min(MAX_SPEED, Math.max(0, v));
}

// Mirrors of the arm service caps (apps/arm-helper/service/motion.py). Used only to estimate how long a step takes.
const ARM_CAP_DEG_S = 30;      // JOINT_MAX_SPEED
const ARM_DEFAULT_DEG_S = 10;  // DEFAULT_SPEED, when a step has no speed
const ARM_FIRST_MOVE_DEG_S = 8; // FIRST_MOVE_SPEED
const RAMP_ALLOWANCE_DEG = 180; // the current pose is unknown: allow a worst-case ramp to the first pose
const PAD_MS = 10000;

/** How long an arm step may take: expected time at the speed actually used, times 1.5, plus 10 s.
 *  Moves: the largest joint travel of the whole path, plus the ramp to the first pose.
 *  Grips: the full 0-100 travel. Returns null for any other step (those keep the fixed run timeout). */
export function armStepTimeoutMs(step: { action: string; params: Record<string, unknown> }): number | null {
  const sp = step.params.speed;
  const speed = typeof sp === 'number' && sp > 0 && Number.isFinite(sp) ? Math.min(sp, 1) * ARM_CAP_DEG_S : ARM_DEFAULT_DEG_S;
  if (step.action === 'grip') return Math.round(((100 / speed) * 1.5) * 1000 + PAD_MS);
  if (step.action !== 'move') return null;
  const path = step.params.path;
  if (!Array.isArray(path) || path.length === 0 || !path.every((p) => Array.isArray(p))) return null;
  let travel = 0;
  for (let j = 0; j < 5; j++) {
    let sum = 0;
    for (let i = 1; i < path.length; i++) sum += Math.abs(Number((path[i] as unknown[])[j]) - Number((path[i - 1] as unknown[])[j])) || 0;
    travel = Math.max(travel, sum);
  }
  const seconds = travel / speed + RAMP_ALLOWANCE_DEG / Math.min(speed, ARM_FIRST_MOVE_DEG_S);
  return Math.round(seconds * 1.5 * 1000 + PAD_MS);
}
