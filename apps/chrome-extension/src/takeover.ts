/** One copy of the content script owns a page. A copy whose extension is gone (reloaded or removed) is dead: a new copy replaces it. */
export interface Owner { alive(): boolean; dispose(): void }

/** Returns true if this copy may run. A live earlier copy keeps the page; a dead one is stopped and replaced. */
export function claimPage(win: { __sio?: Owner }, mine: Owner): boolean {
  const old = win.__sio;
  if (old) {
    let live = false;
    try { live = old.alive(); } catch { live = false; }
    if (live) return false;
    try { old.dispose(); } catch { /* the dead copy cannot clean up after itself */ }
  }
  win.__sio = mine;
  return true;
}
