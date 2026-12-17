"use client";

import { useActionState, useRef, useState } from "react";
import { Alert, Button, Checkbox, Field, Label, SelectField, Textarea } from "@/components/ui";
import { MAX_POST_IMAGES } from "@/features/content/constants";
import { MediaPicker, type PickedFile } from "@/features/content/MediaPicker";
import { removeUploaded, uploadMedia, type UploadedMedia } from "@/features/content/upload";
import {
  publishPlatformPostAction,
  sendAnnouncementAction,
  type AnnouncementResult,
} from "./announcement-actions";
import { PLATFORM_MAX_VIDEO_MB, PLATFORM_MEDIA_BUCKET } from "./platform-post-media";

export function AnnouncementForm({
  requestId,
  feedUserId,
}: {
  requestId: string;
  feedUserId?: string;
}) {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [progress, setProgress] = useState("");
  const uploadedFiles = useRef(new Map<string, UploadedMedia>());
  const [result, action, pending] = useActionState(async (
    previous: AnnouncementResult | null,
    formData: FormData,
  ): Promise<AnnouncementResult> => {
    if (!feedUserId) return sendAnnouncementAction(previous, formData);

    const nextRequestId = previous?.nextRequestId;
    const media: UploadedMedia[] = [];
    let uploading = true;
    try {
      for (const [index, file] of files.entries()) {
        let uploaded = uploadedFiles.current.get(file.id);
        if (!uploaded) {
          setProgress(`Enviando arquivo ${index + 1} de ${files.length}…`);
          uploaded = await uploadMedia(
            file.file,
            `${feedUserId}/${formData.get("requestId")}`,
            PLATFORM_MEDIA_BUCKET,
          );
          uploadedFiles.current.set(file.id, uploaded);
        }
        media.push(uploaded);
      }

      uploading = false;
      setProgress("Publicando…");
      const published = await publishPlatformPostAction(previous, formData, media);
      if (published.ok) {
        const selected = new Set(files.map((file) => file.id));
        const unused = [...uploadedFiles.current]
          .filter(([id]) => !selected.has(id))
          .map(([, item]) => item);
        await removeUploaded(unused, PLATFORM_MEDIA_BUCKET).catch(() => {});
        uploadedFiles.current.clear();
        files.forEach(({ preview }) => URL.revokeObjectURL(preview));
        setFiles([]);
      }
      return published;
    } catch (error) {
      return {
        ok: false,
        message: uploading && error instanceof Error
          ? error.message
          : "Não foi possível confirmar a publicação. Tente com os mesmos dados.",
        nextRequestId,
      };
    } finally {
      setProgress("");
    }
  }, null);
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
        feed={Boolean(feedUserId)}
        files={files}
        onFilesChange={setFiles}
      />
      {progress && <p role="status" className="mt-3 type-caption text-ink-muted">{progress}</p>}
    </form>
  );
}

function AnnouncementInputs({
  requestId,
  pending,
  feed,
  files,
  onFilesChange,
}: {
  requestId: string;
  pending: boolean;
  feed: boolean;
  files: PickedFile[];
  onFilesChange: (files: PickedFile[]) => void;
}) {
  const [audience, setAudience] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [reason, setReason] = useState("");
  const [pickError, setPickError] = useState<string | null>(null);
  const bodyId = feed ? "feed-body" : "notification-body";
  const maxLength = feed ? 2000 : 280;
  const bodyRequired = !feed || files.length === 0;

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
        <Label
          htmlFor={bodyId}
          hint={`${bodyRequired ? "" : "opcional · "}até ${maxLength} caracteres`}
        >
          Mensagem
        </Label>
        <Textarea
          id={bodyId}
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={maxLength}
          required={bodyRequired}
        />
      </div>
      {feed && (
        <fieldset>
          <legend className="mb-1 type-label text-ink">Fotos e vídeos (opcional)</legend>
          <p className="mb-3 type-caption text-ink-muted">
            Até {MAX_POST_IMAGES} arquivos. Fotos JPG, PNG ou WebP até 25 MB. Vídeos MP4 até
            {PLATFORM_MAX_VIDEO_MB} MB e 10 minutos.
          </p>
          <MediaPicker
            files={files}
            onChange={onFilesChange}
            max={MAX_POST_IMAGES}
            maxVideoBytes={PLATFORM_MAX_VIDEO_MB * 1024 * 1024}
            error={pickError ?? undefined}
            onError={setPickError}
            label="Adicionar arquivos"
          />
        </fieldset>
      )}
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
