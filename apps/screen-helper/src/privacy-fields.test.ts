// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ScreenAdapter } from './adapter.js';

const type = (el: HTMLInputElement, v: string) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
async function taught(html: string) {
  document.body.innerHTML = html;
  const say = vi.fn(); const a = new ScreenAdapter(document, say); a.startTeaching();
  for (const el of Array.from(document.querySelectorAll<HTMLInputElement>('input'))) { el.click(); type(el, '4111111111111111'); }
  return { steps: await a.record(), say };
}

describe('card numbers and codes without autocomplete', () => {
  const secret = [
    '<input aria-label="Number" name="card-number">',
    '<input aria-label="Number" id="cardNumber">',
    '<input aria-label="Box" placeholder="CVC">',
    '<input aria-label="Box" name="cvv">',
    '<label for="x">Security code</label><input id="x">',
    '<input aria-label="Box" placeholder="One-time code">',
    '<input aria-label="Box" name="otp">',
    '<input aria-label="Box" placeholder="Verification code">',
    '<input aria-label="Box" inputmode="numeric" maxlength="6" placeholder="Enter code">',
    '<input aria-label="Box" inputmode="numeric" maxlength="4" name="pin">',
  ];
  for (const html of secret) {
    it(`skips ${html}`, async () => {
      const { steps, say } = await taught(html);
      expect(steps).toEqual([]);
      expect(say).toHaveBeenCalledWith("I don't record card numbers or codes.");
    });
  }
  it('still records ordinary fields, including a numeric one with no code words', async () => {
    const { steps } = await taught('<input aria-label="Search"><input aria-label="Age" inputmode="numeric" maxlength="3"><input aria-label="Discard note">');
    expect(steps.map((s) => s.params.name)).toEqual(['Search', 'Age', 'Discard note']);
  });
  it('passwords keep their own line', async () => {
    const { say } = await taught('<input aria-label="Pass" type="password">');
    expect(say).toHaveBeenCalledWith("I don't record passwords.");
  });
});
