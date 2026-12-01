export class Speech {
  enabled = true;
  rate = 1;
  constructor(private synth: SpeechSynthesis | undefined = (globalThis as any).speechSynthesis) {}
  get available() { return !!this.synth; }
  speak(text: string) {
    if (!this.enabled || !this.synth) return;
    try {
      this.synth.cancel();
      const Utt = (globalThis as any).SpeechSynthesisUtterance;
      const u = Utt ? new Utt(text) : ({ text } as any);
      u.rate = this.rate;
      this.synth.speak(u);
    } catch { /* speech must never break the app */ }
  }
  cancel() {
    try { this.synth?.cancel(); } catch { /* ignore */ }
  }
  setRate(r: number) { this.rate = Math.min(2, Math.max(0.5, r)); }
  setEnabled(on: boolean) { this.enabled = on; if (!on) this.cancel(); }
}
