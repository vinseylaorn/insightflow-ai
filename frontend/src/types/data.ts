export type Business = {
  id: string;
  name: string;
  role: string;
  rights: string[];
  branches: { id: string; name: string }[];
  anchor: string | null;
};
export type Profile = {
  name: string;
  email: string;
  demo: boolean;
  mfa: boolean;
  businesses: Business[];
  provider: string;
};
export type Filters = {
  start: string;
  end: string;
  currency: string;
  branch: string;
  category: string;
  lang: string;
};
export type Amount = number | null;
export type Point = { name: string; value: number; units?: number };
export type Balance = {
  name: string;
  branch: string;
  count: number;
  threshold: number;
  status: string;
};
export type Daily = {
  day: string;
  revenue: number;
  profit: Amount;
  customers: number;
  orders: number;
  expenses: Amount;
  baseline: Amount;
};
export type Snapshot = {
  empty: boolean;
  start: string;
  end: string;
  currency: string;
  categories: Record<string, string>;
  quality: string;
  previous_start: string;
  previous_end: string;
  metrics: Record<
    string,
    { value: Amount; previous: Amount; delta: Amount; spark: Amount[] }
  >;
  series: Daily[];
  heat: number[][];
  category: Point[];
  branch: Point[];
  product?: Point[];
  customer?: Point[];
  payment: Point[];
  stock?: Balance[];
};
export const money = (v: Amount, currency: string, compact = false) =>
  v === null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        notation: compact ? "compact" : "standard",
        maximumFractionDigits: currency === "KHR" ? 0 : 2,
        minimumFractionDigits: compact ? 0 : currency === "KHR" ? 0 : 2,
      }).format(v);
export const dateISO = (d: Date) => d.toISOString().slice(0, 10);
export function dates(day: string, preset: string) {
  const end = new Date(day + "T00:00:00Z");
  const start = new Date(end);
  switch (preset) {
    case "yesterday":
      start.setUTCDate(start.getUTCDate() - 1);
      end.setUTCDate(end.getUTCDate() - 1);
      break;
    case "7":
    case "30":
      start.setUTCDate(start.getUTCDate() - Number(preset) + 1);
      break;
    case "month":
      start.setUTCDate(1);
      break;
    case "last":
      start.setUTCDate(1);
      start.setUTCMonth(start.getUTCMonth() - 1);
      end.setUTCDate(0);
      break;
    case "year":
      start.setUTCMonth(0, 1);
      break;
  }
  return { start: dateISO(start), end: dateISO(end) };
}
