export interface ProductRow {
  id: number;
  store: string;
  name: string;
  brand: string | null;
  price: number | null;
  promo_price: number | null;
  list_price: number | null;
  unit_price: number | null;
  unit: string | null;
  quantity: string | null;
  category: string | null;
  url: string | null;
  image_url: string | null;
}

export interface ScrapeRun {
  store: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  products_seen: number;
  detail: string | null;
}

export interface ScrapeStatus {
  running: boolean;
  pid: number | null;
}

export interface Tick {
  status: ScrapeStatus;
  runs: ScrapeRun[];
  log: string;
}

export interface StoreStat {
  store: string;
  produtos: number;
  em_promo: number;
  atualizado: string | null;
}

export interface StatsResponse {
  perStore: StoreStat[];
  dbPath: string;
  dbSizeMB: number;
}

export interface StoreHealth {
  store: string;
  label: string;
  products: number;
  last_seen: string | null;
  age_days: number | null;
  stale: boolean;
  empty: boolean;
  status: "ok" | "stale" | "empty";
  last_run_status: string | null;
}

export interface HealthResponse {
  stores: StoreHealth[];
  anyIssues: boolean;
}

export interface CatalogoResponse {
  count: number;
  items: ProductRow[];
}

export interface ComparadorResponse {
  query_used: string;
  columns: { store: string; items: ProductRow[] }[];
  best: ProductRow | null;
  /** Unit the winner was ranked in — the pool's dominant unit ("kg" | "L" | "un"). */
  best_unit: string | null;
}

export interface HistHit {
  id: number;
  store: string;
  name: string;
  label: string;
}

export interface Series {
  id: number;
  label: string;
  points: { t: string; price: number }[];
}

export interface StoreCategories {
  available: string[];
  disabled: string[];
}

export interface ConfigResponse {
  stores: string[];
  categories: Record<string, StoreCategories>;
  schedule: { hour: number; minute: number };
}

export interface AssistantSettings {
  configured: boolean;
  provider_label: string;
  base_url: string;
  model: string;
  has_key: boolean;
  key_masked: string | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface Watch {
  id: number;
  query: string;
  target_price: number | null;
  target_unit_price: number | null;
  stores: string | null;
  active: number;
  created_at: string;
  last_triggered_at: string | null;
  best: ProductRow | null;
  triggered: boolean;
  reasons: string[];
}
