# Pagamentos: comportamento atual e pendências com o Asaas

Este documento registra como o ledger trata cada evento do Asaas e o que ainda precisa de confirmação do Asaas antes do go-live.

## Como cada evento é tratado

| Evento no Asaas                                           | Pedido                                                               | Ledger                                                                                                                   | Acesso                                               |
| --------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Pago (`RECEIVED`, `CONFIRMED`)                            | `paid` (também a partir de `failed`, para Pix pago depois de vencer) | `sale` e, com split, `split_settlement`                                                                                  | liberado                                             |
| Vencido (`OVERDUE`) ou excluído                           | `failed` (só se estava `pending`)                                    | nada                                                                                                                     | nada                                                 |
| Estorno total (`REFUNDED`)                                | `refunded`                                                           | `refund` (inverso da venda) e `split_reversal` (inverso do split, porque o Asaas estorna o split da subconta do criador) | revogado                                             |
| Chargeback (`CHARGEBACK_REQUESTED`, `CHARGEBACK_DISPUTE`) | `chargeback`                                                         | `chargeback` (inverso da venda). O split **não** é revertido                                                             | revogado                                             |
| Disputa ganha (`AWAITING_CHARGEBACK_REVERSAL`)            | volta a `paid`                                                       | `chargeback_reversal` (inverso do chargeback)                                                                            | devolvido, e a assinatura daquele pedido é reativada |

## Pendência: chargeback de venda com split

A documentação do Asaas confirma que o **estorno** total desfaz o split, tirando o valor da subconta do criador. Para o **chargeback**, ela não diz de quem o valor é debitado quando o split já foi repassado.

Hoje o ledger supõe que o Asaas debita **a conta da plataforma**. Nesse caso, o criador fica com saldo negativo no valor do split e passa a dever esse valor, que sai dos próximos repasses.

Se o Asaas também tirar o split da subconta do criador no chargeback, o criador seria cobrado duas vezes. A correção é de uma linha: em `private.ledger_post_reversal`, trocar `if p_kind = 'refund'` por `if p_kind in ('refund', 'chargeback')`. Assim o chargeback também lança `split_reversal`. Se isso for feito, a restauração da disputa ganha também precisa reverter o `split_reversal`.

**Situação em 06/12/2026:** sem resposta registrada do Asaas. Continua bloqueante para o
go-live (ver `docs/runbooks/go-live.md`). Quando a resposta chegar, registrar aqui a data, quem
respondeu e o texto, e, se o Asaas também debitar a subconta, fazer o ajuste acima numa migration
nova com teste pgTAP cobrindo chargeback e disputa ganha.

**Perguntar ao Asaas (suporte ou gerente de conta):**

1. Em chargeback de cobrança com split, o valor do split é debitado da carteira que o recebeu ou da conta emissora?
2. Se a carteira de destino não tiver saldo, a diferença fica negativa nela ou cai na conta emissora?
3. Quando a disputa é ganha (`AWAITING_CHARGEBACK_REVERSAL`), o split volta para a carteira de destino ou fica na conta emissora?

## Limites conhecidos

Cancelamentos novos ficam registrados até o Asaas confirmar a remoção da recorrência. Em caso de
falha, a conciliação diária tenta novamente e a tag `subscriptions.cancel.asaas` registra o erro.
Para cancelamentos anteriores a essa mudança, confira as recorrências no painel do Asaas.

- **Dois chargebacks no mesmo pedido.** O ledger tem um lançamento por tipo e pedido. Se um pedido sofrer um segundo chargeback depois de ganhar a disputa, o segundo lançamento falha e o webhook passa a responder 500. É raro, mas aparece no Sentry (`webhook.asaas.apply`). A correção é manual, pelo financeiro.
- **Estorno parcial.** O app não faz estornos parciais. Um estorno parcial feito no painel do Asaas não desfaz o split sozinho, e o ledger não o reconhece, porque só o status `REFUNDED` (total) muda o pedido.
- **Cobrança órfã.** Se a criação da cobrança der timeout depois de chegar ao Asaas, a nova tentativa do mesmo pedido reaproveita a cobrança pelo `externalReference`, e o webhook vincula pelo mesmo campo uma cobrança paga sem vínculo. Esse vínculo só acontece com pedido pendente, sem cobrança e com o mesmo valor. Um pedido que já tenha outra cobrança vinculada não é trocado.
