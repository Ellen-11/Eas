import type { Receipt } from "./requestArchive";
// Count only what the provider reports. A missing token count is not zero.
export type MeterValues = {
  input?: number;
  output?: number;
  read?: number;
  write?: number;
  five?: number;
  hour?: number;
  ordinary?: number;
};
export type Price = Partial<
  Record<"input" | "read" | "write" | "hour" | "output", number>
>;
type Target = { site: string; name: string; model: string };
export type Sample = Target &
  MeterValues & { time: number; task: string; trace?: Receipt };
export type Totals = {
  calls: number;
  measured: number;
  denominator: number;
  tokens: MeterValues;
  pricedWrite: number;
  pricedHour: number;
  pricedRead: number;
};
type Bucket = Target & Totals & { day: string };
export type Meter = { days: Bucket[]; recent: Sample[] };
export const newMeter = (): Meter => ({ days: [], recent: [] });
export const meterKey = (t: Pick<Target, "site" | "model">) =>
  JSON.stringify([t.site, t.model]);

function count(...args: unknown[]): number | undefined {
  for (const n of args)
    if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0) return n;
}
export function normalizeUsage(response: any, protocol: string): MeterValues {
  const u = response?.usage ?? response?.usageMetadata ?? {};
  const native = protocol === "anthropic";
  let five = count(
    u.cache_write_5m,
    u.cache_creation?.ephemeral_5m_input_tokens,
  );
  let hour = count(
    u.cache_write_1h,
    u.cache_creation?.ephemeral_1h_input_tokens,
  );
  const split = five != null && hour != null ? five + hour : undefined;
  const write = count(u.cache_creation_input_tokens, split);
  if (write != null) {
    if (five == null && hour != null && hour <= write) five = write - hour;
    if (hour == null && five != null && five <= write) hour = write - five;
    if ((five ?? 0) + (hour ?? 0) !== write) five = hour = undefined;
  }
  const read = count(
    u.cache_read_input_tokens,
    u.prompt_tokens_details?.cached_tokens,
    u.prompt_cache_hit_tokens,
    u.input_tokens_details?.cached_tokens,
    u.cachedContentTokenCount,
  );
  const miss = count(u.prompt_cache_miss_tokens);
  const output = count(
    u.completion_tokens,
    u.output_tokens,
    u.candidatesTokenCount,
  );
  const raw = count(
    native ? u.uncached_input_tokens : undefined,
    u.input_tokens,
  );
  // Claude's input_tokens excludes cache reads and writes. OpenAI and Gemini
  // already include cached input in their prompt totals.
  const input = native
    ? count(
        u.prompt_tokens,
        raw != null && read != null && write != null
          ? raw + read + write
          : undefined,
      )
    : count(
        u.prompt_tokens,
        u.promptTokenCount,
        raw,
        miss != null && read != null ? miss + read : undefined,
      );
  if (input != null && (read ?? 0) + (write ?? 0) > input)
    return { input, output };
  const ordinary = native
    ? raw
    : input != null && read != null
      ? input - read - (write ?? 0)
      : undefined;
  return {
    input,
    output,
    read,
    write,
    ordinary,
    five,
    hour,
  };
}

export function totals(): Totals {
  return {
    calls: 0,
    measured: 0,
    denominator: 0,
    tokens: {},
    pricedWrite: 0,
    pricedHour: 0,
    pricedRead: 0,
  };
}

function addTokens(dest: MeterValues, values: MeterValues) {
  for (const key of [
    "input",
    "output",
    "read",
    "write",
    "ordinary",
    "five",
    "hour",
  ] as const) {
    const n = values[key];
    if (n != null) dest[key] = (dest[key] ?? 0) + n;
  }
}
export function recordUsage(
  meter: Meter,
  date: string,
  target: Target,
  task: string,
  usage: MeterValues,
  time = Date.now(),
  trace?: Receipt,
  responded = true,
) {
  const sample = { ...target, ...usage, task, time, trace };
  meter.recent.unshift(sample);
  meter.recent.length = Math.min(100, meter.recent.length);
  if (!responded) return;
  let row = meter.days.find(
    (d) => d.day === date && d.site === target.site && d.model === target.model,
  );
  if (!row) {
    row = { ...target, ...totals(), day: date };
    meter.days.unshift(row);
  }
  row.calls++;
  addTokens(row.tokens, usage);
  if (usage.input && usage.read != null) {
    row.measured++;
    row.denominator += usage.input;
    row.pricedRead += usage.read;
    row.pricedWrite += (usage.write ?? 0) - (usage.hour ?? 0);
    row.pricedHour += usage.hour ?? 0;
  }
  const start = weekStart(date);
  meter.days = meter.days.filter((d) => d.day >= start);
}
export const weekStart = (day: string) =>
  new Date(Date.parse(day) - 6 * 86400000).toISOString().slice(0, 10);
export function sumUsage(rows: Totals[]) {
  const all = totals();
  for (const r of rows) {
    for (const k of [
      "calls",
      "measured",
      "denominator",
      "pricedRead",
      "pricedWrite",
      "pricedHour",
    ] as const)
      all[k] += r[k];
    addTokens(all.tokens, r.tokens);
  }
  return all;
}
export function estimateCost(row: Sample, price?: Price) {
  if (
    !price ||
    row.input == null ||
    row.read == null ||
    row.output == null ||
    price.input == null ||
    (row.read && price.read == null) ||
    (row.output && price.output == null)
  )
    return;
  const long = row.hour ?? 0,
    short = (row.write ?? 0) - long;
  if ((long && price.hour == null) || (short && price.write == null)) return;
  return (
    ((row.input - row.read - long - short) * price.input +
      row.read * (price.read ?? 0) +
      long * (price.hour ?? 0) +
      short * (price.write ?? 0) +
      row.output * (price.output ?? 0)) /
    1e6
  );
}
export function savings(rows: Bucket[], prices: Record<string, Price>) {
  let yuan = 0,
    measured = 0;
  for (const row of rows) {
    if (!row.measured) continue;
    const price = prices[meterKey(row)];
    if (
      price?.input == null ||
      (row.pricedRead && price.read == null) ||
      (row.pricedWrite && price.write == null) ||
      (row.pricedHour && price.hour == null)
    )
      return;
    measured += row.measured;
    yuan +=
      row.pricedRead * (price.input - (price.read ?? 0)) +
      row.pricedWrite * (price.input - (price.write ?? 0)) +
      row.pricedHour * (price.input - (price.hour ?? 0));
  }
  if (measured) return yuan / 1e6;
}
