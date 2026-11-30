import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { getCurrentCommissionRule } from "@/features/commerce/queries";
import { UUID_RE } from "@/features/content/constants";
import { PackageEditor, type PackageEditorInitial } from "@/features/packages/PackageEditor";
import { getPackageForEdit } from "@/features/packages/queries";

export const metadata: Metadata = { title: "Editor de pacote · Studio" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole(["creator"], `/estudio/pacotes/${id}`);

  let initial: PackageEditorInitial;
  if (id === "novo") {
    initial = {
      packageId: randomUUID(),
      isNew: true,
      hasPublished: false,
      version: 1,
      title: "",
      description: "",
      category: null,
      priceCents: null,
      audience: "all",
      coverPath: null,
      items: [],
    };
  } else {
    if (!UUID_RE.test(id)) notFound();
    const pkg = await getPackageForEdit(id, user.id);
    if (!pkg || pkg.status === "removed") notFound();
    initial = { ...pkg, packageId: pkg.id, isNew: false };
  }

  const supabase = await createServerSupabase();
  const [rule, { data: versions }] = await Promise.all([
    getCurrentCommissionRule(),
    initial.isNew
      ? Promise.resolve({ data: [] as Array<{ id: string }> })
      : supabase.from("package_versions").select("id").eq("package_id", initial.packageId),
  ]);
  const versionIds = (versions ?? []).map((v) => v.id);
  const { data: sales } = versionIds.length
    ? await supabase
        .from("orders")
        .select("creator_net_cents")
        .eq("kind", "package")
        .eq("status", "paid")
        .eq("creator_id", user.id)
        .in("target_id", versionIds)
    : { data: [] as Array<{ creator_net_cents: number }> };
  const performance = initial.isNew
    ? null
    : {
        sales: (sales ?? []).length,
        netCents: (sales ?? []).reduce((t, o) => t + o.creator_net_cents, 0),
      };

  return (
    <AppShell user={user} active="/estudio/pacotes">
      <Link
        href="/estudio/pacotes"
        className="mb-6 inline-block type-label font-semibold text-accent-text hover:underline"
      >
        ← Meus Pacotes
      </Link>
      <PackageEditor
        userId={user.id}
        initial={initial}
        rateBps={rule?.rateBps ?? null}
        performance={performance}
      />
    </AppShell>
  );
}
