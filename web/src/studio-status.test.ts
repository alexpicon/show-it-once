import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boot } from './test-utils.js';
import { renderStatusBar } from './statusbar.js';
import { mountArmLive } from './arm-live.js';
import { Speech } from '../../skeleton/src/speech.js';
import { memStorage, fakeSynth } from './test-utils.js';

const bar = () => [...document.querySelectorAll('#statusbar .sb-item')].map((e) => e.textContent);
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;

describe('status bar', () => {
  it('shows switch, voice, the real scan time and arm recordings on the live link', () => {
    boot(2000);
    expect(bar()).toEqual(['Switch: Space', 'Voice on', 'Scan 2.0 s', 'Arm: recordings']);
  });
  it('follows the voice checkbox and the scan slider', () => {
    boot(2000);
    $('sio-speech').checked = false;
    $('sio-speech').dispatchEvent(new Event('change'));
    $('sio-speed').value = '3500';
    $('sio-speed').dispatchEvent(new Event('input'));
    expect(bar()).toEqual(['Switch: Space', 'Voice off', 'Scan 3.5 s', 'Arm: recordings']);
  });
  it('shows a saved scan time from setup at mount', () => {
    const st = memStorage();
    st.setItem('sio.scantime.v1', '2500');
    boot(1000, st);
    expect(bar()[2]).toBe('Scan 2.5 s');
  });
  it('plain text with dots, no pills; arm.html says connected', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\.sb-dot\s*\{[^}]*width: 7px/);
    expect(css).not.toMatch(/\.sb-item\s*\{[^}]*border-radius: (9\d|\d{3})/);
    document.body.innerHTML = '<p id="statusbar"></p>';
    renderStatusBar(document.getElementById('statusbar')!, { voice: true, scanMs: 1500, arm: 'connected' });
    expect(bar()).toEqual(['Switch: Space', 'Voice on', 'Scan 1.5 s', 'Arm: connected']);
  });
  it('arm.html mounts with a top bar STOP and the connected bar', () => {
    const html = readFileSync('arm.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
    document.documentElement.innerHTML = html;
    const adapter = { record: async () => [], check: async () => ({ ok: true as const }), run: async () => {}, stop: async () => {}, startTeaching: async () => {} };
    mountArmLive(document, { adapter, speech: new Speech(fakeSynth().synth), storage: memStorage(), dwellMs: 2000 });
    expect(document.getElementById('topbar-stop')!.contains(document.getElementById('sio-stop'))).toBe(true);
    expect(bar()[3]).toBe('Arm: connected');
  });
});
