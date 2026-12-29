export const PAGE_SIZE = 8;
export type Position = { at: string; id: string };

// Encerra cada grupo de três lotes com uma pausa para alcançar o rodapé.
export function automaticBatch(batch: number) {
  return batch % 3 !== 0;
}

// Posições formadas exclusivamente com valores do banco na ação do servidor.
// O desempate por ID crescente também vale para comentários em ordem cronológica.
export function afterCreation({ at, id }: { at: string; id: string | number }, ascending = false) {
  return `created_at.${ascending ? "gt" : "lt"}.${at},and(created_at.eq.${at},id.gt.${id})`;
}
