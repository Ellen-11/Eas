// A single in-memory value per layer. Its inputs come from the visibility
// filter on every turn, so a correction or deletion wins even within the TTL.
const ttl = {
  人格: 300,
  常驻世界书: 300,
  长期记忆: 120,
  七日摘要: 600,
  用户印象: 60,
  未完话题: 60,
  表情规则: 300,
};
type Layer = keyof typeof ttl;
type Cell = {
  signature: unknown;
  value: string;
  expires: number;
  hits: number;
  misses: number;
};
const cells = new Map<Layer, Cell>();
// Values are plain records and arrays of primitives. Compare the filtered
// projections without rebuilding the serialized prompt on every hit.
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const entries = Object.entries(a);
  return (
    entries.length === Object.keys(b).length &&
    entries.every(
      ([k, value]) =>
        Object.hasOwn(b, k) && same(value, (b as Record<string, unknown>)[k]),
    )
  );
}
export function layer(
  name: Layer,
  inputs: unknown,
  build: () => string,
  now = Date.now(),
) {
  const prev = cells.get(name);
  if (prev && prev.expires > now && same(inputs, prev.signature)) {
    prev.hits++;
    return prev.value;
  }
  const value = build();
  cells.set(name, {
    signature: structuredClone(inputs),
    value,
    expires: now + ttl[name] * 1000,
    hits: prev?.hits ?? 0,
    misses: (prev?.misses ?? 0) + 1,
  });
  return value;
}
export const layerStats = () =>
  Object.entries(ttl).map(([name, seconds]) => {
    const c = cells.get(name as Layer);
    return { name, seconds, hits: c?.hits ?? 0, misses: c?.misses ?? 0 };
  });
export function clearLayers() {
  cells.clear();
}
