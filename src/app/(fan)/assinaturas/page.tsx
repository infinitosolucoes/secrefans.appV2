import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";

export default async function Page() {
  await requireUser("/assinaturas");
  redirect("/biblioteca?aba=assinaturas");
}
