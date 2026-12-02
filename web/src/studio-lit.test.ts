import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot, key } from './test-utils.js';
import { Speech } from '../../skeleton/src/speech.js';

const css = readFileSync('src/styles.css', 'utf8');
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());

describe('the lit job', () => {
  it('has the card parts on the lit row: caption in the spoken words, dwell line, next text', () => {
    boot(2000);
    key(' ');
    const lit = document.querySelector('.sio-highlight')!;
    expect(lit.querySelector('.row-caption')!.textContent).toBe('“Press the chess clock, arm recording”');
    expect(lit.querySelector('.row-dwell')).not.toBeNull();
    expect(lit.querySelector('.row-speaking')!.textContent).toBe('Speaking');
    expect(lit.querySelector('.row-next')!.textContent).toBe('next in 2.0 s');
    expect((document.getElementById('sio-list') as HTMLElement).style.getPropertyValue('--sio-dwell')).toBe('2000ms');
  });
  it('the card CSS: 64px mark, 32px name, 3px ring, fill animation, reduced motion text', () => {
    expect(css).toMatch(/\.sio-item\.sio-highlight \.row-mark\s*\{\s*width: 64px; height: 64px/);
    expect(css).toMatch(/\.sio-item\.sio-highlight \.row-name\s*\{\s*font-size: 2rem/);
    expect(css).toMatch(/outline: 3px solid var\(--green\)/);
    expect(css).toMatch(/animation: sio-fill var\(--sio-dwell/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce) {\n  .sio-item'));
    expect(reduced).toMatch(/\.row-dwell\s*\{\s*display: none/);
    expect(reduced).toMatch(/\.row-next\s*\{\s*display: block/);
  });
  it('SPEAKING shows only while the label is read', () => {
    const { app } = boot(2000);
    let end: (() => void) | undefined;
    const synth = { cancel: vi.fn(), speak: (u: { onend?: () => void }) => { end = u.onend; } } as unknown as SpeechSynthesis;
    const sp = new Speech(synth);
    sp.onSpeaking = (on) => document.getElementById('menu')!.classList.toggle('is-speaking', on);
    sp.speak('hello');
    expect(document.getElementById('menu')!.classList.contains('is-speaking')).toBe(true);
    end!();
    expect(document.getElementById('menu')!.classList.contains('is-speaking')).toBe(false);
    expect(app.speech.onSpeaking).toBeTypeOf('function');
    app.speech.speak('x');
    expect(document.getElementById('menu')!.classList.contains('is-speaking')).toBe(true);
    app.speech.cancel();
    expect(document.getElementById('menu')!.classList.contains('is-speaking')).toBe(false);
  });
});
