const slot = "ascension-presence";
const lifetime = 15 * 60_000;
const valid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export function presenceKey(storage: Pick<Storage,"getItem"|"setItem">, now: number) {
  const [id, at] = (storage.getItem(slot) ?? "").split(":");
  const age = now - Number(at);
  const key = valid.test(id) && age >= 0 && age < lifetime ? id : crypto.randomUUID();
  storage.setItem(slot, key + ":" + now);
  return key;
}

export async function visitorKey() {
  const get = () => presenceKey(window.localStorage, Date.now());
  try {
    return await (navigator.locks ? navigator.locks.request(slot, get) : get());
  } catch {
    // Private browsing may disable storage.
    return crypto.randomUUID();
  }
}

export function visibleCount(state: Record<string, unknown[]>, self: string) {
  const keys = Object.keys(state).filter(key => valid.test(key) && state[key]?.length);
  return keys.includes(self) ? keys.length : null;
}
