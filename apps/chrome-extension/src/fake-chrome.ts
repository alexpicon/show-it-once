// A small fake of the chrome API for tests. No browser needed.
type L = (msg: any, sender: any, send: (r?: any) => void) => any;
export interface FakeChrome {
  storage: any; runtime: any; tabs: any; notifications: any; alarms: any; sidePanel: any; scripting: any;
  _store: Record<string, any>; _notes: any[]; _alarms: string[]; _alarmInfo: Record<string, any>; _fireAlarm(name: string): void;
}
export function makeFakeChrome(): FakeChrome {
  const store: Record<string, any> = {};
  const listeners: L[] = [];
  const changed: Array<(c: any, area: string) => void> = [];
  const notes: any[] = [];
  const alarms: string[] = [];
  const alarmInfo: Record<string, any> = {};
  const alarmListeners: Array<(a: { name: string }) => void> = [];
  const clone = (v: any) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const dispatch = (msg: any, sender: any) =>
    new Promise<any>((resolve) => {
      let answered = false;
      const send = (r?: any) => { answered = true; resolve(r); };
      for (const l of listeners) {
        const keep = l(clone(msg), sender, send);
        if (keep === true) answered = true;
      }
      if (!answered) resolve(undefined);
    });
  return {
    _store: store, _notes: notes, _alarms: alarms, _alarmInfo: alarmInfo, _fireAlarm: (name: string) => alarmListeners.forEach((f) => f({ name })),
    storage: {
      local: {
        async get(key?: string | string[]) {
          const keys = key === undefined ? Object.keys(store) : Array.isArray(key) ? key : [key];
          const out: Record<string, any> = {};
          for (const k of keys) if (k in store) out[k] = clone(store[k]);
          return out;
        },
        async set(obj: Record<string, any>) {
          const c: Record<string, any> = {};
          for (const [k, v] of Object.entries(obj)) { c[k] = { oldValue: store[k], newValue: clone(v) }; store[k] = clone(v); }
          for (const f of changed) f(c, 'local');
        },
        async remove(key: string) { delete store[key]; },
      },
      onChanged: { addListener: (f: any) => changed.push(f) },
    },
    runtime: {
      onMessage: { addListener: (f: L) => listeners.push(f) },
      sendMessage: (msg: any) => dispatch(msg, {}),
      _fromTab: (msg: any, tabId: number) => dispatch(msg, { tab: { id: tabId } }),
      getURL: (p: string) => `chrome-extension://fake/${p}`,
    },
    tabs: {} as any,
    notifications: { create: (...a: any[]) => { notes.push(a); } },
    alarms: { create: (n: string, info?: any) => { const i = alarms.indexOf(n); if (i < 0) alarms.push(n); alarmInfo[n] = info; }, clear: (n: string) => { const i = alarms.indexOf(n); if (i >= 0) alarms.splice(i, 1); delete alarmInfo[n]; }, onAlarm: { addListener: (f: any) => alarmListeners.push(f) } },
    sidePanel: { setPanelBehavior: async () => {} },
    scripting: { executeScript: async () => {} },
  };
}
