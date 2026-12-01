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
