"use client";

import { useActionState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { setFeatureFlagAction } from "./flags-actions";

/** Liga/desliga uma feature flag (motivo obrigatório). */
export function FlagForm({ flagKey, enabled }: { flagKey: string; enabled: boolean }) {
  const [state, action, pending] = useActionState(setFeatureFlagAction, null);
  return (
    <form action={action} className="mt-3 flex flex-col gap-3">
      {state && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <input type="hidden" name="key" value={flagKey} />
      <input type="hidden" name="enable" value={enabled ? "false" : "true"} />
      <Field name="reason" label="Motivo da mudança" minLength={5} maxLength={300} required />
      <Button
        type="submit"
        variant={enabled ? "danger" : "secondary"}
        size="sm"
        loading={pending}
        className="self-start"
      >
        {enabled ? "Desligar" : "Ligar"}
      </Button>
    </form>
  );
}
