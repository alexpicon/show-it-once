// A small fake of the chrome API for tests. No browser needed.
type L = (msg: any, sender: any, send: (r?: any) => void) => any;
export interface FakeChrome {
  ports: Array<{ name: string; disconnect(): void }>; storage: any; runtime: any; tabs: any; notifications: any; alarms: any; sidePanel: any; scripting: any;
  _session: Record<string, any>; _store: Record<string, any>; _notes: any[]; _alarms: string[]; _alarmInfo: Record<string, any>; _fireAlarm(name: string): void;
}
export function makeFakeChrome(): FakeChrome {
  const store: Record<string, any> = {};
  const listeners: L[] = [];
  const changed: Array<(c: any, area: string) => void> = [];
  const notes: any[] = [];
  const alarms: string[] = [];
  const alarmInfo: Record<string, any> = {};
  const session: Record<string, any> = {};
  const ports: Array<{ name: string; disconnect(): void }> = [];
  const connectListeners: Array<(p: any) => void> = [];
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
    ports, _session: session, _store: store, _notes: notes, _alarms: alarms, _alarmInfo: alarmInfo, _fireAlarm: (name: string) => alarmListeners.forEach((f) => f({ name })),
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
      session: {
        async get(key: string) { return key in session ? { [key]: clone(session[key]) } : {}; },
        async set(obj: Record<string, any>) { for (const [k, v] of Object.entries(obj)) session[k] = clone(v); },
        async remove(key: string) { delete session[key]; },
      },
      onChanged: { addListener: (f: any) => changed.push(f) },
    },
    runtime: {
      onMessage: { addListener: (f: L) => listeners.push(f) },
      sendMessage: (msg: any) => dispatch(msg, {}),
      _fromTab: (msg: any, tabId: number) => dispatch(msg, { tab: { id: tabId } }),
      onConnect: { addListener: (f: (p: any) => void) => connectListeners.push(f) },
      connect: ({ name }: { name: string }) => {
        const port = { name, postMessage() {}, disconnect() { const i = ports.indexOf(port); if (i >= 0) ports.splice(i, 1); } };
        ports.push(port); connectListeners.forEach((f) => f(port)); return port;
      },
      getURL: (p: string) => `chrome-extension://fake/${p}`,
    },
    tabs: {} as any,
    notifications: { create: (...a: any[]) => { notes.push(a); } },
    alarms: { get: async (n: string) => (alarms.includes(n) ? { name: n, scheduledTime: alarmInfo[n]?.when, periodInMinutes: alarmInfo[n]?.periodInMinutes } : undefined), create: (n: string, info?: any) => { const i = alarms.indexOf(n); if (i < 0) alarms.push(n); alarmInfo[n] = info; }, clear: (n: string) => { const i = alarms.indexOf(n); if (i >= 0) alarms.splice(i, 1); delete alarmInfo[n]; }, onAlarm: { addListener: (f: any) => alarmListeners.push(f) } },
    sidePanel: { setPanelBehavior: async () => {} },
    scripting: { executeScript: async () => {} },
  };
}
