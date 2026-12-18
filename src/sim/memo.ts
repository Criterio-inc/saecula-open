// Kortlivade cachar för dyra läsningar av världen (rikets utveckling, pågående krig). Med drygt 200 riken
// anropas de tusentals gånger per dag. Allt som kan ändra svaret måste anropa invalidate(): varje kommando,
// varje del av dygnets beräkning och varje direkt ändring av ägare, krig eller utveckling.
let epoch = 0;
const store = new WeakMap<object, { epoch: number; values: Map<string, unknown> }>();

export function invalidate(): void { epoch++; }

// SAECULA_NO_MEMO=1 stänger av cachen, för att jämföra resultat vid felsökning.
const disabled = Boolean((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.SAECULA_NO_MEMO);

export function memo<T>(world: object, key: string, compute: () => T): T {
  if (disabled) return compute();
  let entry = store.get(world);
  if (!entry || entry.epoch !== epoch) { entry = { epoch, values: new Map() }; store.set(world, entry); }
  if (entry.values.has(key)) return entry.values.get(key) as T;
  const value = compute();
  entry.values.set(key, value);
  return value;
}
