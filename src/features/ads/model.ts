export const shopping = process.env.NEXT_PUBLIC_SHOPPING_ENABLED === "true";
export const durations = [1, 3, 7, 30];
export const categories = [
  "Sex shop",
  "Lingerie",
  "Bem-estar íntimo",
  "Acessórios",
  "Eventos",
  "Fabricantes",
  "Outros",
];
export const regions =
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
export const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const today = (date = new Date()) =>
  date.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
export const end = (start: string, n: number) =>
  new Date(Date.parse(start) + 86400000 * n).toISOString().slice(0, 10);
export const labels: Record<string, string> = {
  pending: "Em análise",
  approved: "Aprovado",
  rejected: "Recusado",
  suspended: "Suspenso",
  paused: "Pausado",
  paid: "Pago",
  review: "Revisão financeira",
  failed: "Falhou",
  refunded: "Estornado",
  chargeback: "Contestação",
  accepted: "Aceita",
  declined: "Recusada",
};
export function destination(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) &&
      !u.hostname.endsWith(".local")
      ? u.href
      : "";
  } catch {
    return "";
  }
}
export function validCnpj(s: string) {
  if (!/^\d{14}$/.test(s) || /^(\d)\1+$/.test(s)) return false;
  return [12, 13].every((i) => {
    const v =
      s
        .slice(0, i)
        .split("")
        .reduce((a, d, j) => a + Number(d) * (((i - j - 1) % 8) + 2), 0) % 11;
    return Number(s[i]) === (v < 2 ? 0 : 11 - v);
  });
}
type Row = { id: string; created_at: string };
type Owned = Row & { business_id: string };
export type Business = Row & {
  owner_id: string;
  slug: string;
  name: string;
  legal: string;
  cnpj: string;
  contact: string;
  category: string;
  region: string;
  bio: string;
  site: string;
  phone: string;
  storefront: boolean;
  logo: string;
  cover: string;
  document: string;
  status: string;
  note: string;
  customer: string | null;
};
export type Rate = {
  id: string;
  label: string;
  prices: number[];
  capacity: number;
  products: number;
  coupons: number;
  discount: number;
  credit: number;
  enabled: boolean;
};
export type Item = Owned & {
  kind: string;
  title: string;
  description: string;
  price: number;
  code: string;
  image: string;
  url: string;
  ends: string | null;
  active: boolean;
};
export type Campaign = Owned & {
  slot: string;
  title: string;
  alternate: string;
  image: string;
  url: string;
  region: string;
  context: string;
  device: string;
  starts: string;
  days: number;
  hour_from: number;
  hour_to: number;
  weekdays: number[];
  status: string;
  note: string;
};
export type Order = Owned & {
  campaign_id: string | null;
  rate: string;
  amount: number;
  credit: number;
  credit_source: string | null;
  allowance: number;
  method: string;
  charge: string | null;
  subscription: string | null;
  canceled: boolean;
  status: string;
  expires: string;
  paid_at: string | null;
  valid_until: string | null;
  invoice: string | null;
  pix: string | null;
};
export type Metric = Owned & { target: string; visitor: string; variant: string; kind: string };
type Tables = {
  businesses: Business;
  ad_rates: Rate;
  shop_items: Item;
  ad_campaigns: Campaign;
  ad_orders: Order;
  ad_events: Metric;
  shop_favorites: { user_id: string; target: string };
  ad_log: Row & {
    actor: string | null;
    business_id: string | null;
    action: string;
    detail: string;
  };
  ad_partnerships: Owned & { creator: string; proposal: string; status: string };
};
export type AdsDB = {
  public: {
    Tables: {
      [K in keyof Tables]: {
        Row: Tables[K];
        Insert: Partial<Tables[K]>;
        Update: Partial<Tables[K]>;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      ad_plan: { Args: { bid: string }; Returns: Rate };
      ad_book_free: {
        Args: { bid: string; placement: string; campaign: string };
        Returns: Order;
      };
      ad_book: {
        Args: { bid: string; placement: string; campaign: string | null; pay: string };
        Returns: Order;
      };
      ad_track: {
        Args: { bid: string; item: string; who: string; event: string; version: string };
        Returns: boolean;
      };
      ad_settle: {
        Args: { ref: string; payment: string; sub: string | null; gross: number; result: string };
        Returns: string;
      };
    };
  };
};
export function eligible(
  c: Campaign,
  region: string,
  context: string,
  device: string,
  now = new Date(),
) {
  const day = today(now),
    hour = Number(
      now.toLocaleTimeString("sv-SE", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        hourCycle: "h23",
      }),
    );
  return (
    c.status === "approved" &&
    c.starts <= day &&
    end(c.starts, c.days) > day &&
    (!c.region || c.region === region) &&
    (!c.context || c.context === context) &&
    (!c.device || c.device === device) &&
    c.hour_from <= hour &&
    hour < c.hour_to &&
    c.weekdays.includes(new Date(day).getUTCDay())
  );
}
export function summary(events: Metric[], spent: number) {
  const count = (k: string) => events.filter((e) => e.kind === k).length;
  const views = count("view"),
    clicks = count("click") + count("whatsapp");
  return {
    Impressões: views,
    Alcance: new Set(events.filter((e) => e.kind === "view").map((e) => e.visitor)).size,
    Cliques: clicks,
    CTR: (views ? (100 * clicks) / views : 0).toFixed(2) + "%",
    Investimento: money(spent),
    CPC: clicks ? money(spent / clicks) : "—",
    CPM: views ? money((1000 * spent) / views) : "—",
    WhatsApp: count("whatsapp"),
    "Cupons copiados": count("copy"),
    Favoritos: count("save"),
  };
}
