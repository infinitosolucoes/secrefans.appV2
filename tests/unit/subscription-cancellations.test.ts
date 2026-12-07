import { expect, it, vi } from "vitest";
import {
  reconcileSubscriptionCancellations,
  syncSubscriptionCancellation,
} from "@/server/subscriptions";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  cancelSubscription: vi.fn(),
  reportError: vi.fn(),
}));

vi.mock("@/server/auth/supabase", () => ({
  createServiceSupabase: () => ({ from: mocks.from }),
}));
vi.mock("@/server/providers/payments", () => ({
  getAsaasProvider: () => ({ cancelSubscription: mocks.cancelSubscription }),
}));
vi.mock("@/server/monitoring", () => ({ reportError: mocks.reportError }));

it("mantém o cancelamento após falha e remove a fila quando o cron o conclui", async () => {
  const providerId = "sub_test";
  const failure = new Error("timeout");
  mocks.cancelSubscription.mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined);

  const reschedule = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq: reschedule });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const limit = vi.fn().mockResolvedValue({
    data: [{ provider_subscription_id: providerId }],
    error: null,
  });
  const order = vi.fn().mockReturnValueOnce({ order: vi.fn().mockReturnValue({ limit }) });
  const lte = vi.fn().mockReturnValue({ order });
  mocks.from.mockReturnValue({
    update,
    delete: () => ({ eq: remove }),
    select: () => ({ lte }),
  });

  await expect(syncSubscriptionCancellation(providerId)).resolves.toBe(false);
  expect(mocks.reportError).toHaveBeenCalledWith("subscriptions.cancel.asaas", failure);
  expect(update).toHaveBeenCalledWith({ next_attempt_at: expect.any(String) });
  expect(reschedule).toHaveBeenCalledWith("provider_subscription_id", providerId);
  expect(remove).not.toHaveBeenCalled();

  await expect(reconcileSubscriptionCancellations()).resolves.toEqual({ checked: 1, settled: 1 });
  expect(lte).toHaveBeenCalledWith("next_attempt_at", expect.any(String));
  expect(mocks.cancelSubscription.mock.calls).toEqual([[providerId], [providerId]]);
  expect(remove).toHaveBeenCalledWith("provider_subscription_id", providerId);
});
