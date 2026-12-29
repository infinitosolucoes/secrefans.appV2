import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { SofiaChat } from "@/features/sofia/SofiaChat";
import { requireRole } from "@/server/auth/session";
import { sofiaEnabled } from "@/server/sofia/access";

export const metadata: Metadata = {
  title: "Sofia AI · Studio",
  robots: { index: false, follow: false },
};

export default async function SofiaPage() {
  const user = await requireRole(["creator"], "/estudio/sofia");
  const enabled = await sofiaEnabled();
  return (
    <AppShell user={user} active="/estudio/sofia">
      <h1 className="sr-only">Sofia AI</h1>
      <div className="h-[min(740px,calc(100dvh-165px))] min-h-[480px]">
        <SofiaChat enabled={enabled} />
      </div>
    </AppShell>
  );
}
