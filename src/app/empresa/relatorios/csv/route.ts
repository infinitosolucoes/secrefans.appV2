import { owner } from "@/features/ads/server";
import { report } from "@/features/ads/Reports";
export async function GET() {
  const { b } = await owner();
  if (!b) return new Response(null, { status: 403 });
  const { rows } = await report(b.id);
  const csv = [Object.keys(rows[0]!), ...rows.map((r) => Object.values(r))]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^([\s=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
  return new Response("\ufeff" + csv, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=secretfans-ads.csv",
      "Cache-Control": "private,no-store",
    },
  });
}
