import { expect, it } from "vitest";
import { inboxFilter, inboxUrl, routeLabel } from "@/features/support/inbox";
it("preserva o filtro e separa a página da lista da página da conversa", () => {
  expect(inboxFilter("constructor")).toBe("todas");
  expect(inboxFilter("sofia")).toBe("sofia");
  expect(inboxUrl("equipe", 2, "abc", 4)).toMatch(/\?filtro=equipe&conversa=abc&lista=2&pagina=4$/);
  expect(inboxUrl("sofia", 2)).toMatch(/\?filtro=sofia&pagina=2$/);
});
it("distingue pedido direto, triagem e histórico sem classificação", () => {
  expect(routeLabel(null)).toBeNull();
  expect(routeLabel("direct")).not.toBe(routeLabel("triage"));
});
