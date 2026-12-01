import { MIN_DWELL_MS, MAX_DWELL_MS } from './scanner.js';

export const DEFAULT_DWELL_MS = 2000;
export const DEFAULT_MARGIN_MS = 500;

const median = (sorted: number[]) => {
  const m = sorted.length >> 1;
  return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
};

/**
 * Scan time per item from measured press delays (ms from a cue to the press).
 * Slowest typical press (90th percentile) plus a margin, never below the median plus the margin,
 * then clamped to the scanner's MIN/MAX. Bad or empty input gives the default.
 */
export function scanTimeFromDelays(delays: number[], marginMs = DEFAULT_MARGIN_MS): number {
  const d = delays.filter((x) => Number.isFinite(x) && x >= 0).sort((a, b) => a - b);
  if (d.length === 0) return DEFAULT_DWELL_MS;
  const margin = Number.isFinite(marginMs) && marginMs >= 0 ? marginMs : DEFAULT_MARGIN_MS;
  const p90 = d[Math.min(d.length - 1, Math.ceil(0.9 * d.length) - 1)];
  const t = Math.max(p90, median(d)) + margin;
  return Math.round(Math.min(MAX_DWELL_MS, Math.max(MIN_DWELL_MS, t)));
}
