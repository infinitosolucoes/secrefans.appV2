/** Orientações revisadas para o chat e o suporte. Nunca reproduza dados do chamado. */
export function publicationHelp(message: string, paid: boolean) {
  const q = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (
    q.length > 500 ||
    /\b(human[oa]|pessoa|atendente|equipe|denuncia\w*|denunciar|cobraram|debito|chargeback|roubo|invasao|cancelar|assedio|fraude|golpe|menor|vazou|reembolso|estorno|cobranca|cobrad[oa]|paguei|pix|senha|banid[oa]|suspens\w*|bloque\w*|continua|persiste|ja tentei|nao resolveu)\b/.test(
      q,
    )
  )
    return;

  const publication = /\b(public\w+|post\w*|studio|legenda|conteudos?)\b/.test(q);
  const exclusive = /\b(pag[oa]s?|assinantes?|assinaturas?|ppv|pay.per.view)\b/.test(q);
  const sale =
    /\b(vend(er|a|as)|monetizar|cobrar)\b/.test(q) &&
    /\b(fotos?|videos?|conteudos?|assinaturas?|publicacoes|posts?)\b/.test(q);
  const photo =
    /\b(fotos?|imagem|imagens|midias?)\b/.test(q) &&
    /\b(postar|publicar|anex\w*|adicion\w*|inclu\w*|selecion\w*|upload|texto|envi\w*|coloc\w*)\b/.test(
      q,
    ) &&
    !/\b(perfil|avatar|capa|documento\w*|mensage\w*|chat|verificacao)\b/.test(q);
  const steps: string[] = [];
  if (!paid && ((publication && exclusive) || sale)) {
    steps.push(
      "Ainda não é possível vender conteúdo, cobrar assinaturas ou publicar só para assinantes. No momento, apenas o modo Grátis está disponível. O conteúdo gratuito é público. Não publique material exclusivo nesse modo. Se ainda aparecem opções pagas, atualize a página e abra Nova publicação novamente.",
    );
  }
  if (photo && (publication || /anex\w*|texto/.test(q))) {
    steps.push(
      "Para anexar fotos, a conta de criador precisa estar aprovada. Abra Nova publicação no Creator Studio. Abaixo do texto, em Fotos e vídeos, toque em Adicionar e selecione uma foto JPG, PNG ou WebP. Se só aparecer o campo de texto, atualize a página e abra Nova publicação de novo.",
    );
  }
  return steps.length ? steps.join("\n\n") : undefined;
}

export function publicationSupportReply(message: string, paid: boolean) {
  const answer = publicationHelp(message, paid);
  if (!answer) return;
  return (
    answer +
    "\n\nSe ainda precisar de ajuda, responda aqui com o dispositivo, o navegador e a etapa em que travou. A equipe poderá verificar. Não envie fotos pessoais, documentos ou senhas."
  );
}
