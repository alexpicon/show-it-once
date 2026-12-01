export interface VideoLike {
  src?: string;
  currentTime: number;
  play(): Promise<void> | void;
  pause(): void;
  getAttribute?(n: string): string | null;
  setAttribute?(n: string, v: string): void;
}

/** Plays one segment of a clip, then resolves. cancel() stops it at once. */
export class ClipPlayer {
  private cancelFn: (() => void) | null = null;
  constructor(private video: VideoLike, private autoplay = true) {}

  setAutoplay(on: boolean) { this.autoplay = on; }

  play(src: string, start: number, end: number): Promise<void> {
    this.cancel();
    const v = this.video;
    try {
      if (v.getAttribute && v.setAttribute) { if (v.getAttribute('src') !== src) v.setAttribute('src', src); }
      else v.src = src;
      v.currentTime = start;
      if (this.autoplay) Promise.resolve(v.play()).catch(() => {});
    } catch { /* a missing media element must not break the run */ }
    return new Promise<void>((resolve) => {
      const done = () => { clearTimeout(t); this.cancelFn = null; try { v.pause(); } catch { /* ignore */ } resolve(); };
      const t = setTimeout(done, Math.max(0, end - start) * 1000);
      this.cancelFn = done;
    });
  }

  cancel() { this.cancelFn?.(); }
}
