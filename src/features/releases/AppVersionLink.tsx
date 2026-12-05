import Link from "next/link";
import { getCurrentRelease } from "./queries";

/** "v1.2.0" linkando para /novidades; some se nenhuma versão foi publicada. */
export async function AppVersionLink({ className }: { className?: string }) {
  const current = await getCurrentRelease();
  if (!current) return null;
  return (
    <Link
      href="/novidades"
      className={className ?? "type-caption text-ink-muted hover:text-ink"}
      title={`Versão ${current.version}: ver novidades`}
    >
      v{current.version} · Novidades
    </Link>
  );
}
