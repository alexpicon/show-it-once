export class Speech {
  enabled = true;
  rate = 1;
  speaking = false;
  /** Optional: called with true when a label starts to be read and false when it ends or is cancelled. */
  onSpeaking?: (on: boolean) => void;
  constructor(private synth: SpeechSynthesis | undefined = (globalThis as any).speechSynthesis) {}
  get available() { return !!this.synth; }
  speak(text: string) {
    if (!this.enabled || !this.synth) return;
    try {
      this.synth.cancel();
      const Utt = (globalThis as any).SpeechSynthesisUtterance;
      const u = Utt ? new Utt(text) : ({ text } as any);
      u.rate = this.rate;
      const end = () => this.setSpeaking(false);
      u.onend = end;
      u.onerror = end;
      this.synth.speak(u);
      this.setSpeaking(true);
    } catch { /* speech must never break the app */ }
  }
  cancel() {
    try { this.synth?.cancel(); } catch { /* ignore */ }
    this.setSpeaking(false);
  }
  private setSpeaking(on: boolean) {
    if (this.speaking === on) return;
    this.speaking = on;
    try { this.onSpeaking?.(on); } catch { /* a listener must not break speech */ }
  }
  setRate(r: number) { this.rate = Math.min(2, Math.max(0.5, r)); }
  setEnabled(on: boolean) { this.enabled = on; if (!on) this.cancel(); }
}
