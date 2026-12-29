import type { ReactNode, InputHTMLAttributes } from "react";
export const panel =
  "rounded-2xl border border-border bg-surface-alt p-5 claro:bg-surface space-y-4 min-w-0 break-words";
export const grid = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3";
export const input =
  "w-full min-w-0 rounded-xl bg-surface text-ink border border-border p-3 focus:border-accent";
export const row = "flex flex-wrap gap-3 items-center";
export const title = "text-2xl font-bold tracking-tight text-ink";
export function Field({ label, ...p }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-semibold">
      {label}
      <input className={input} required {...p} />
    </label>
  );
}
export function Select({
  label,
  name,
  children,
  value,
  onChange,
}: {
  label: string;
  name: string;
  children: ReactNode;
  value?: string;
  onChange?: (s: string) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-semibold">
      {label}
      <select
        className={input}
        name={name}
        defaultValue={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {children}
      </select>
    </label>
  );
}
export function Options({ items }: { items: string[] }) {
  return items.map((s) => <option key={s}>{s}</option>);
}
export function Hidden({ op, id }: { op: string; id?: string }) {
  return (
    <>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="id" value={id ?? ""} />
    </>
  );
}
export function Photo({
  src,
  alt = "",
  className = "aspect-video w-full rounded-xl object-cover",
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  // Signed Storage URLs expire. Avoid proxy caching private assets.
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img loading="lazy" src={src} className={className} alt={alt} /> : null;
}
