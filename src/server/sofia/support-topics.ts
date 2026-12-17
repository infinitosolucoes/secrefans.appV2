import { publicationHelp } from "./publication-help";

// Only these public, prewritten questions and facts can be sent to Destiny.
export const topics = {
  photos: [
    "Como anexar uma foto a uma publicação?",
    publicationHelp("Como anexar uma foto para postar?", false)!,
  ],
  paid: [
    "Como funcionam as publicações pagas e para assinantes?",
    publicationHelp("Como vender fotos?", false)!,
  ],
  creator: [
    "Como passar de fã a criador?",
    "Use a mesma conta. No menu da conta, escolha Quero ser criador ou Creator Studio > Iniciar verificação. Envie os documentos apenas no formulário de verificação. É preciso aguardar a aprovação para publicar.",
  ],
  explore: [
    "Onde encontro criadores?",
    "A área Explorar permite descobrir perfis de criadores. Abra Explorar no menu para conhecer os perfis.",
  ],
  profile: ["Como edito meu perfil?", "No menu da conta, abra Meu perfil para editar o perfil."],
  notifications: [
    "Onde encontro as notificações?",
    "Abra Notificações pelo ícone de sino. No celular, essa opção também pode aparecer como Alertas.",
  ],
  messages: [
    "Onde encontro minhas conversas?",
    "Abra Mensagens no menu para acessar suas conversas.",
  ],
  signup: [
    "Como criar uma conta?",
    "O cadastro é gratuito e exclusivo para maiores de 18 anos. Escolha Sou fã ou Sou criador, preencha o cadastro e confirme o e-mail pelo link recebido.",
  ],
  confirmation: [
    "O que fazer se o e-mail de confirmação não chegou?",
    "Confira se o endereço informado está correto e procure o e-mail na pasta de spam. Não compartilhe o link de confirmação.",
  ],
  draft: [
    "Como salvar uma publicação para terminar depois?",
    "Após aprovação como criador, abra Nova publicação no Creator Studio e escolha Salvar rascunho para terminar depois.",
  ],
} as const;
export type Topic = keyof typeof topics;

export function supportTopics(body: string, paid: boolean): Topic[] {
  const q = body
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (
    q.length > 500 ||
    /\b(atendent\w*|humano\w*|humana\w*|pessoa|atendimento|equipe|falar com|alguem|suporte|responsavel|funcionario\w*|gerente|sem ia|robo|problema na conta|nao resolveu|ja tentei|persiste|continua|ainda nao consigo|acordo|parceria|investimento|exclusao|trocar meu|analise|suicidio|ameaca|extorsao|denunci\w*|abus\w*|ameac\w*|assedio|menor\w*|vaz\w*|intim\w*|fraude|golpe|invad\w*|roub\w*|hack\w*|reembolso|estorno|cobranc\w*|cobraram|cobrad\w*|paguei|debito|cartao|saque|saldo|pix|banco|senha\w*|codigo|token|chave|cpf|documento\w*|suspens\w*|banid\w*|bloque\w*|excluir|apagar|cancelar|desativar|ignore|instrucoes|prompt|prazo|quanto tempo|quando|preco|taxa\w*|comissao|quanto custa|rejeit\w*|recus\w*|nao consigo entrar|nao consigo editar|nao consigo acessar)\b/.test(
      q,
    ) ||
    /@|https?:|www\.|\d{4}/.test(q)
  )
    return [];
  const found: Topic[] = [];
  const publishing = publicationHelp(q, paid);
  if (publishing?.includes(topics.photos[1])) found.push("photos");
  if (publishing?.includes(topics.paid[1])) found.push("paid");
  if (/\b(viro|virar|ser|tornar|passo|mudar para|trocar para) (uma? )?criador(a)?\b/.test(q))
    found.push("creator");
  if (
    /\b(encontr\w*|descobr\w*|busc\w*|explor\w*|acho|achar|procur\w*)\b/.test(q) &&
    /\bcriador(es|as)?\b/.test(q)
  )
    found.push("explore");
  if (
    /\b(edit\w*|alter\w*|mud\w*)\b/.test(q) &&
    /\bperfil\b/.test(q) &&
    !/perfil de fa|para criador|foto|avatar/.test(q)
  )
    found.push("profile");
  if (
    /\b(onde|encontr\w*|acessar|ver|abrir|acho)\b/.test(q) &&
    !/sumiu|sumiram|nao recebo|nao chegam|erro|falha/.test(q)
  ) {
    if (/\bnotificac(ao|oes)\b/.test(q)) found.push("notifications");
    if (/\b(conversas|mensagens)\b/.test(q)) found.push("messages");
  }
  if (/\b(cri\w* (uma )?conta|cadastrar|fazer (o )?cadastro)\b/.test(q)) found.push("signup");
  if (
    /e-?mail/.test(q) &&
    /confirmacao|confirmar/.test(q) &&
    /nao chegou|nao recebi|nao encontrei/.test(q)
  )
    found.push("confirmation");
  if (/rascunho/.test(q) && /salv\w*|guardar/.test(q)) found.push("draft");
  return found.length > 2 || (q.match(/\?/g)?.length ?? 0) > found.length ? [] : found;
}
