"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Label, Textarea } from "@/components/ui";
import { sendSupportMessageAction } from "./actions";

export function SupportComposer({
  requestId,
  recipient,
}: {
  requestId: string;
  recipient: string | null;
}) {
  const [result, action, pending] = useActionState(
    sendSupportMessageAction.bind(null, recipient),
    null,
  );
  const [initialId] = useState(requestId);
  const id = result?.nextId ?? initialId;

  return (
    <form action={action} className="flex flex-col gap-3">
      {result?.error && <Alert tone="error">{result.error}</Alert>}
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-2">
        <input type="hidden" name="requestId" value={id} />
        <Label htmlFor="support-message">
          {recipient ? "Resposta" : "Mensagem para o suporte"}
        </Label>
        <MessageInput key={id} />
        {!recipient && (
          <label className="flex items-center gap-2 type-caption text-ink">
            <input type="checkbox" name="humanOnly" />
            Falar diretamente com a equipe, sem resposta automática
          </label>
        )}
        {!recipient && (
          <p className="type-caption text-ink-muted">
            A Sofia usa a Destiny AI para responder a dúvidas gerais. A Destiny recebe uma pergunta
            padrão sobre o assunto, sem o texto da sua conversa. Não inclua dados pessoais ou
            senhas. Para atendimento exclusivamente humano, marque a opção acima.
          </p>
        )}
        {pending && !recipient && (
          <p role="status" className="type-caption text-ink-muted">
            Processando sua mensagem…
          </p>
        )}
        <Button type="submit" loading={pending} className="self-end">
          {recipient ? "Enviar resposta" : "Enviar mensagem"}
        </Button>
      </fieldset>
    </form>
  );
}

function MessageInput() {
  const [body, setBody] = useState("");
  return (
    <Textarea
      id="support-message"
      name="body"
      rows={3}
      value={body}
      onChange={(event) => setBody(event.target.value)}
      maxLength={2000}
      required
    />
  );
}
