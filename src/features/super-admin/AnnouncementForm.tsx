"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Checkbox, Field, Label, SelectField, Textarea } from "@/components/ui";
import { sendAnnouncementAction } from "./announcement-actions";

export function AnnouncementForm({ requestId }: { requestId: string }) {
  const [result, action, pending] = useActionState(sendAnnouncementAction, null);
  const currentRequestId = result?.nextRequestId ?? requestId;
  return (
    <form action={action} className="max-w-xl rounded-lg border border-border bg-surface-alt p-5">
      {result && (
        <div className="mb-4">
          <Alert tone={result.ok ? "success" : "error"}>{result.message}</Alert>
        </div>
      )}
      <AnnouncementInputs key={currentRequestId} requestId={currentRequestId} pending={pending} />
    </form>
  );
}

function AnnouncementInputs({ requestId, pending }: { requestId: string; pending: boolean }) {
  const [audience, setAudience] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [reason, setReason] = useState("");

  return (
    <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      <SelectField
        name="audience"
        label="Público"
        value={audience}
        onChange={(e) => setAudience(e.target.value)}
        required
      >
        <option value="" disabled>
          Selecione o público
        </option>
        <option value="creators">Criadores</option>
        <option value="users">Usuários sem perfil de criador</option>
        <option value="all">Criadores e usuários</option>
      </SelectField>
      <Field
        name="title"
        label="Título"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={140}
        required
      />
      <div>
        <Label htmlFor="body" hint="até 280 caracteres">
          Mensagem
        </Label>
        <Textarea
          id="body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={280}
          required
        />
      </div>
      <Field
        name="reason"
        label="Motivo do envio"
        help="Visível apenas na auditoria."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        minLength={5}
        maxLength={300}
        required
      />
      <Checkbox name="confirm" required>
        Confirmo o envio para todo o público selecionado.
      </Checkbox>
      <Button type="submit" loading={pending} className="self-start">
        Enviar comunicado
      </Button>
    </fieldset>
  );
}
