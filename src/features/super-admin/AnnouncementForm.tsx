"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Checkbox, Field, Label, SelectField, Textarea } from "@/components/ui";
import { publishPlatformPostAction, sendAnnouncementAction } from "./announcement-actions";

export function AnnouncementForm({
  requestId,
  feed = false,
}: {
  requestId: string;
  feed?: boolean;
}) {
  const [result, action, pending] = useActionState(
    feed ? publishPlatformPostAction : sendAnnouncementAction,
    null,
  );
  const currentRequestId = result?.nextRequestId ?? requestId;
  return (
    <form action={action} className="max-w-xl rounded-lg border border-border bg-surface-alt p-5">
      {result && (
        <div className="mb-4">
          <Alert tone={result.ok ? "success" : "error"}>{result.message}</Alert>
        </div>
      )}
      <AnnouncementInputs
        key={currentRequestId}
        requestId={currentRequestId}
        pending={pending}
        feed={feed}
      />
    </form>
  );
}

function AnnouncementInputs({
  requestId,
  pending,
  feed,
}: {
  requestId: string;
  pending: boolean;
  feed: boolean;
}) {
  const [audience, setAudience] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [reason, setReason] = useState("");
  const bodyId = feed ? "feed-body" : "notification-body";
  const maxLength = feed ? 2000 : 280;

  return (
    <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      {!feed && (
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
      )}
      <Field
        name="title"
        id={feed ? "feed-title" : "notification-title"}
        label="Título"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={140}
        required
      />
      <div>
        <Label htmlFor={bodyId} hint={`até ${maxLength} caracteres`}>
          Mensagem
        </Label>
        <Textarea
          id={bodyId}
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={maxLength}
          required
        />
      </div>
      <Field
        name="reason"
        id={feed ? "feed-reason" : "notification-reason"}
        label="Motivo do envio"
        help="Visível apenas na auditoria."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        minLength={5}
        maxLength={300}
        required
      />
      <Checkbox name="confirm" required>
        {feed
          ? "Confirmo a publicação no feed de todos."
          : "Confirmo o envio para todo o público selecionado."}
      </Checkbox>
      <Button type="submit" loading={pending} className="self-start">
        {feed ? "Publicar no feed" : "Enviar comunicado"}
      </Button>
    </fieldset>
  );
}
