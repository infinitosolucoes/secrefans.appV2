"use client";
import { useActionState, useState } from "react";
import { savePolicy } from "./finops-actions";
import type { Policy } from "@/server/sofia/finops";

const field =
  "mt-1 block w-full min-w-0 rounded-lg border border-border bg-surface-alt p-2 text-ink";
export function PolicyForm({
  policy,
  revision,
  models,
  automatic,
  fixed,
}: {
  policy: Policy | null;
  revision: string;
  models: string[];
  automatic: string;
  fixed: string;
}) {
  const [model, setModel] = useState(fixed || policy?.model || "auto");
  const [message, action, pending] = useActionState(savePolicy, "");
  const effective = model === "auto" ? automatic : model;
  const priced = policy?.priceModel === effective ? policy : null;
  return (
    <form action={action} className="space-y-4 text-sm">
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="priceModel" value={effective} />
      <label className="block">
        Modelo para respostas e moderação do chat
        <select
          className={field}
          value={model}
          name="model"
          onChange={(e) => setModel(e.target.value)}
        >
          {!fixed && <option value="auto">Automático · {automatic}</option>}
          {model !== "auto" && !models.includes(model) && (
            <option disabled value={model}>
              {model} (indisponível)
            </option>
          )}
          {models
            .filter((id) => !fixed || fixed === id)
            .map((id) => (
              <option key={id}>{id}</option>
            ))}
        </select>
      </label>
      {fixed && <p>Modelo fixado no servidor por DESTINY_AI_MODEL.</p>}
      <p className="text-ink-muted">
        Tarifas de {effective} em US$ por milhão de tokens. Deixe ambas em branco se o contrato não
        tiver preço por token.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {(["input", "output"] as const).map((k) => (
          <label key={effective + k}>
            {k === "input" ? "Entrada" : "Saída"}
            <input
              className={field}
              name={k}
              inputMode="decimal"
              placeholder="Sem tarifa"
              defaultValue={priced?.[k] ?? ""}
            />
          </label>
        ))}
        <label>
          Meta de 30 dias (US$)
          <input
            name="target"
            className={field}
            inputMode="decimal"
            defaultValue={policy?.target ?? ""}
            placeholder="Sem meta"
          />
        </label>
      </div>
      <label className="block">
        Motivo da alteração
        <input className={field} required name="reason" minLength={5} maxLength={500} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-ink px-4 py-2 font-semibold text-surface"
      >
        {pending ? "Salvando…" : "Salvar modelo e tarifas"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
