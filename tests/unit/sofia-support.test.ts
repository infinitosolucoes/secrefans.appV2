import { describe, expect, it } from "vitest";
import { publicationSupportReply } from "@/server/sofia/publication-help";
import { supportAnswer } from "@/server/sofia/content";

describe("Sofia no atendimento de publicações", () => {
  it.each([
    ["Não consigo anexar fotos para postar, somente digitar texto...", "Adicionar"],
    ["Não consigo postar fotos", "Fotos e vídeos"],
    [
      "Só é possível postar no grátis, não publica se for pago ou para assinantes, ele trava.",
      "Grátis",
    ],
    ["Como publicar um post para assinantes?", "público"],
    ["Falha nas publicações pagas", "opções pagas"],
    ["Como vender fotos?", "vender conteúdo"],
  ])("responde nos dois canais a %s", (message, fragment) => {
    expect(publicationSupportReply(message, false)).toContain(fragment);
    expect(supportAnswer(message, false)).toContain(fragment);
  });
  it.each([
    "Falar com atendente sobre publicações pagas",
    "Como colocar foto de perfil?",
    "Já tentei anexar foto e não resolveu",
    "Paguei pela publicação e quero reembolso",
    "Quero denunciar uma publicação paga",
    "Oi",
    "Não consigo anexar fotos no chat",
  ])("reserva para a equipe: %s", (message) => {
    expect(publicationSupportReply(message, false)).toBeUndefined();
  });
  it("respeita recursos pagos e não repete texto do usuário", () => {
    expect(publicationSupportReply("Não publica para assinantes", true)).toBeUndefined();
    expect(
      publicationSupportReply("Como anexar foto para postar? dado-privado", true),
    ).not.toContain("dado-privado");
  });
});
