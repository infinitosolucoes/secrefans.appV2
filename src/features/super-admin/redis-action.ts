"use server";

import { requireStaffMfa } from "@/server/auth/session";
import { observeRedis } from "@/server/security/redisMonitor";

export async function checkRedis() {
  await requireStaffMfa("audit.read");
  return observeRedis();
}
