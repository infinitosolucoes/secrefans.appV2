"use client";

import { useActionState } from "react";
import { Alert, Button, Checkbox, Field, Label, Textarea } from "@/components/ui";
import { deleteReleaseDraftAction, saveReleaseAction } from "./actions";

interface Initial {
  id?: string;
  version: string;
  title: string;
  items: string[];
  published: boolean;
}

/** Cria ou edita uma versão. `idSuffix` evita ids duplicados com vários formulários na página. */
export function ReleaseForm({ initial, idSuffix }: { initial?: Initial; idSuffix: string }) {
  const [state, action, pending] = useActionState(saveReleaseAction, null);
  const published = initial?.published ?? false;
  return (
    <form action={action} className="flex flex-col gap-4">
      {state && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <Field
          name="version"
          label="Versão"
          placeholder="1.2.0"
          defaultValue={initial?.version}
          readOnly={published}
          help={published ? "Publicada: o número não muda." : "Formato 1.2.3."}
          required
        />
        <Field
          name="title"
          label="Título"
          placeholder="Ex.: Mensagens em massa e novo extrato"
          defaultValue={initial?.title}
          maxLength={120}
          required
        />
      </div>
      <div>
        <Label htmlFor={`items-${idSuffix}`}>Novidades (uma por linha)</Label>
        <Textarea
          id={`items-${idSuffix}`}
          name="items"
          className="min-h-32"
          defaultValue={initial?.items.join("\n")}
          placeholder={"Mensagem em massa para assinantes\nExtrato com exportação em CSV"}
        />
      </div>
      {!published && (
        <Checkbox name="publish">Publicar agora (aparece em /novidades e no rodapé)</Checkbox>
      )}
      <div>
        <Label htmlFor={`reason-${idSuffix}`}>Motivo (vai para a auditoria)</Label>
        <Textarea
          id={`reason-${idSuffix}`}
          name="reason"
          required
          minLength={5}
          maxLength={300}
          className="min-h-12"
        />
      </div>
      <Button type="submit" size="sm" loading={pending} className="self-start">
        {initial?.id ? "Salvar alterações" : "Criar versão"}
      </Button>
    </form>
  );
}

export function DeleteDraftForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(deleteReleaseDraftAction, null);
  return (
    <form action={action} className="flex flex-col gap-2 border-t border-border pt-4">
      {state && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <input type="hidden" name="id" value={id} />
      <Field
        name="reason"
        label="Motivo para excluir o rascunho"
        minLength={5}
        maxLength={300}
        required
      />
      <Button type="submit" variant="danger" size="sm" loading={pending} className="self-start">
        Excluir rascunho
      </Button>
    </form>
  );
}
