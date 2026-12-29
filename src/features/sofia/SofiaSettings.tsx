"use client";

import { useActionState } from "react";
import { saveSofiaSettings } from "./admin-actions";
import { SOFIA_MODELS } from "./protocol";

export type SofiaConfig = {
  enabled: boolean;
  model: string;
  daily_limit: number;
  max_output_tokens: number;
  prompt: string;
  prompt_version: number;
};

const field = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink";

export function SofiaSettings({
  config,
  configured,
  destiny = false,
}: {
  destiny?: boolean;
  config: SofiaConfig;
  configured: boolean;
}) {
  const [result, action, pending] = useActionState(saveSofiaSettings, { ok: false, message: "" });
  return (
    <form action={action} className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <label className="flex items-center gap-2 font-semibold">
        <input name="enabled" type="checkbox" defaultChecked={config.enabled} /> Habilitar a Sofia
        para fãs e criadores
      </label>
      {!configured && (
        <p className="text-sm text-ink-muted">A credencial da IA está ausente neste ambiente.</p>
      )}
      <div className={destiny ? "grid gap-4 md:grid-cols-2" : "grid gap-4 md:grid-cols-3"}>
        <label hidden={destiny} className="space-y-1 text-sm">
          Modelo padrão do AI Gateway
          <select name="model" defaultValue={config.model} className={field}>
            {SOFIA_MODELS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          Tentativas diárias por conta
          <input
            required
            name="dailyLimit"
            type="number"
            min={1}
            max={100}
            defaultValue={config.daily_limit}
            className={field}
          />
        </label>
        <label className="space-y-1 text-sm">
          Tokens por resposta
          <input
            required
            name="maxTokens"
            type="number"
            min={256}
            max={2048}
            defaultValue={config.max_output_tokens}
            className={field}
          />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        Instruções editoriais do prompt · Versão {config.prompt_version}
        <textarea
          required
          name="prompt"
          rows={5}
          maxLength={4000}
          defaultValue={config.prompt}
          className={field}
        />
      </label>
      <label className="block space-y-1 text-sm">
        Motivo da alteração
        <input required name="reason" minLength={5} maxLength={500} className={field} />
      </label>
      <button
        className="rounded-lg border border-border bg-surface-alt px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "Salvando…" : "Salvar configuração"}
      </button>
      <p role="status" className="text-sm text-ink-muted">
        {result.message}
      </p>
    </form>
  );
}
