const TZ = "America/Sao_Paulo";

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: TZ,
      }).format(new Date(iso))
    : "—";

export const formatDate = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: TZ }).format(new Date(iso))
    : "—";

export function formatLastSeen(iso: string, now = new Date()) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime()) || date > now) return "";
  const day = formatDate(iso);
  const yesterday = new Date(now.getTime() - 86400000);
  const when =
    day === formatDate(now.toISOString())
      ? "hoje"
      : day === formatDate(yesterday.toISOString())
        ? "ontem"
        : "em " + day;
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `Visto por último ${when} às ${time}`;
}

/** "há 5 min", "há 2 h", "há 3 d" e, depois de uma semana, a data curta. */
export function formatRelative(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "";
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `há ${d} d`;
  return formatDate(iso);
}

/** Datas civis (YYYY-MM-DD) sem conversão de fuso. */
export const formatCivilDate = (d: string | null | undefined) => {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
};
