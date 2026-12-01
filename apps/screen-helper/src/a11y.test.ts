// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { roleOf, nameOf, findByRoleName } from './a11y.js';

const html = (s: string) => { document.body.innerHTML = s; return document.body; };

describe('roleOf', () => {
  it('implicit and explicit roles', () => {
    const b = html('<button>A</button><a href="#">L</a><a>no</a><div role="button">D</div><input type="range"><input type="text">');
    const k = Array.from(b.children);
    expect(k.map(roleOf)).toEqual(['button', 'link', null, 'button', 'slider', 'textbox']);
  });
});
describe('nameOf', () => {
  it('uses labelledby, aria-label, label, content, alt, title in order', () => {
    const b = html(`<span id="x">Lab</span><button aria-labelledby="x" aria-label="no">t</button>
      <button aria-label=" Join ">t</button><label for="i">Field</label><input id="i">
      <label>Wrapped <input id="w"></label><button><img alt="Icon"></button><button title="Tip"></button>
      <button>  Hello \n  world </button><input type="submit" value="Send">`);
    const els = Array.from(b.querySelectorAll('button,input'));
    expect(els.map(nameOf)).toEqual(['Lab', 'Join', 'Field', 'Wrapped', 'Icon', 'Tip', 'Hello world', 'Send']);
  });
  it('is empty for unnamed', () => { expect(nameOf(html('<button></button>').firstElementChild!)).toBe(''); });
  it('trims and ignores case when finding', () => {
    fc.assert(fc.property(fc.stringMatching(/^[A-Za-z]{1,8}$/), (n) => {
      html(`<button>  ${n}  </button>`);
      expect(findByRoleName(document, 'button', n.toUpperCase()).length).toBe(1);
      expect(findByRoleName(document, 'button', ` ${n.toLowerCase()} `).length).toBe(1);
    }));
  });
});
describe('findByRoleName', () => {
  it('returns all matches and filters by role', () => {
    html('<button>Join</button><button>Join</button><a href="#">Join</a>');
    expect(findByRoleName(document, 'button', 'join').length).toBe(2);
    expect(findByRoleName(document, 'link', 'Join').length).toBe(1);
  });
});
