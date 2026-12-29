# SecretFans Ads e Shopping

## Ativação em homologação

Antes do cadastro, confira em Authentication → URL Configuration se o Supabase de homologação permite o retorno exato `https://secretfans-hml.vercel.app/auth/callback?next=/empresa`. A entrada sem a consulta pode ser insuficiente. Confira o domínio de `redirect_to` no e-mail sem registrar o token. Se apontar para produção, interrompa o teste e revise a configuração. Abra o link no navegador que iniciou o cadastro para concluir a troca PKCE e confira a chegada em `/empresa`.

Para validar o destaque avulso, aprove a loja e o anúncio pelo painel. Confira o preço e a origem `https://sandbox.asaas.com` antes de usar o cartão fictício. Aguarde a mudança de “Aguardando pagamento” para “Pago” sem intervenção no banco. Confira “Em veiculação”, a identificação “Patrocinado” em outra sessão em `/lojas` e a impressão em `/empresa/relatorios`.

1. Aplique as migrações incrementais de Shopping e notificações de Ads, nessa ordem, em um ambiente de teste com o esquema anterior. Não execute reset em banco com dados. Verifique previamente se algum perfil usa os nomes empresa, anuncie, lojas ou ofertas e resolva as colisões antes de publicar as novas rotas.
2. Defina `NEXT_PUBLIC_SHOPPING_ENABLED=true` antes do build para liberar cadastro, área comercial, vitrines, página Anuncie e administração. A configuração padrão mantém tudo oculto. A navegação utiliza a barreira +18 existente.
3. Use `ADS_ENABLED=true` para habilitar a veiculação. O painel e a preparação de campanhas funcionam com a veiculação desligada. Desativar `ADS_BILLING_ENABLED` impede novas vendas e preserva o processamento de cobranças e assinaturas existentes. Mantenha as credenciais e o webhook ativos.
4. Para testar pagamentos configure APP_STAGE como local ou hml, PAYMENT_PROVIDER como asaas e ASAAS_ENV como sandbox. Defina as credenciais e o token do webhook no cofre do ambiente. Configure o recebimento de eventos em `/api/webhooks/asaas` e o cron autenticado em `/api/cron/conciliar`.
5. Configure o limite de uploads do ambiente para aceitar os formulários. Cada arquivo pode ter até 900 KB. Os buckets business-private e business-media são privados. Os comprovantes são acessíveis por links assinados de 120 segundos para Super Admin com MFA.

## Operação comercial

Cada usuário pode ser responsável por uma empresa sem perder o acesso de fã ou criador. A propriedade é determinada pelo identificador da sessão. As tabelas comerciais têm RLS fechado para clientes e são operadas no servidor. O cadastro exige CNPJ numérico, telefone com 55 e documento. O site é opcional. A vitrine aparece somente após aprovação e quando habilitada pela marca. Mudanças cadastrais iniciam nova revisão. O catálogo aceita o domínio registrado ou WhatsApp da empresa. O lojista conduz pagamento, entrega e atendimento da venda externa.

Em `/super-admin/publicidade`, confira CNPJ, identidade da marca e domínio antes de aprovar. Confira as duas versões do texto, imagem e destino de cada anúncio. Exija correções com motivo. Consulte denúncias e suspenda a empresa ou campanha quando necessário. Confira períodos vendidos antes de reduzir capacidade ou desativar um espaço. O preço e a quantidade de créditos usados ficam no pedido.

| Plano | Mensalidade inicial | Produtos | Cupons | Crédito por ciclo | Desconto |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gratuito | R$ 0 | 5 | 1 | R$ 0 | 0% |
| Business | R$ 99 | 30 | 5 | R$ 30 | 5% |
| Premium | R$ 249 | 100 | 15 | R$ 100 | 10% |
| Black | R$ 499 | 300 | 30 | R$ 250 | 15% |

Os preços de espaços são editados em centavos para 1, 3, 7 e 30 dias. O simulador em `/anuncie` consulta a tabela atual. Cada espaço começa com quatro vagas por dia. As reservas consideram dias inteiros, independentemente de filtro de horário. A exibição segue o calendário de São Paulo. A compra por período não garante impressões. A pausa não estende a vigência.

A empresa envia a peça, aguarda aprovação e escolhe Pix ou cartão. Em planos, cartão cria recorrência e Pix vale por um ciclo. Créditos promocionais são aplicados a campanhas após desconto e não podem ser sacados. Uma campanha integralmente coberta é paga internamente. A reserva vence em 30 minutos. Cobranças tardias de campanhas ficam em revisão e não liberam o espaço automaticamente. Solicite estorno integral pelo painel e confira o webhook. A conciliação auxiliar examina até 50 pedidos recentes com referência por execução. A referência externa usa o prefixo ads e o UUID do pedido comercial. Os valores não entram no split dos criadores.

## Homologação

O script opcional `scripts/sandbox-qa.ts` é independente do build e do teste de navegador. Com o ambiente de homologação configurado, use `node --conditions=react-server --import tsx scripts/sandbox-qa.ts`. A execução requer `ADS_QA_RUN=sandbox-only` e `ADS_QA_METHOD` igual a `pix`, `card` ou `both`. Para cartão, forneça em `ADS_QA_TEST_CARD` o número fictício de aprovação Visa ou Mastercard da documentação do Asaas. Mantenha as variáveis de teste somente no processo de teste. Cada execução gera registros sintéticos e tenta cancelar a assinatura e suspender a loja ao terminar.

- Rode `npm test`, `npm run typecheck`, `npm run lint` e `npm run build`. No Supabase de testes, rode `scripts/check-shopping.sql` com um usuário sem empresa. O script usa rollback.
- Com o Shopping habilitado e o servidor configurado, rode `npx playwright test tests/e2e/ads` em uma instância local isolada com seed. O teste empresarial usa o fã e o administrador locais, cria uma empresa temporária e deixa notificações no banco de teste. Com ADS_ENABLED ativo, também simula confirmação no banco, confere a impressão e pausa a campanha. Valide a barreira de idade também em uma sessão sem cookies.
- Use duas contas empresariais de teste distintas, uma conta de criador e uma administrativa com MFA. Confira isolamento de cadastro, arquivos e relatórios. Verifique que uma sessão de outra empresa não pode pausar uma campanha alheia.
- Cadastre uma vitrine e uma marca sem vitrine. Teste recusa, reenvio e aprovação. Publique produto, cupom e anúncio com dois títulos. Confira a proposta de parceria na conta do criador e a resposta na empresa.
- No sandbox, valide Pix, cartão, renovação, cancelamento, pagamento tardio, estorno e contestação. Compare os valores do Asaas com ad_orders e confirme que não há pedido de criador associado. Reenvie eventos e confira que não duplicam créditos.
- Verifique a entrega com conta diferente do anunciante, limite de três impressões por campanha em 24 horas, visibilidade de 50% por um segundo, CTR, CSV, pausa e suspensão. Cliques, cópias e alcance estimado não comprovam vendas externas.
- Antes de abrir vendas, revise termos comerciais, retenção dos documentos e eventos, privacidade, aprovação do provedor e capacidade operacional.

## Cobrança de publicidade em produção

1. Confirme com o Asaas a elegibilidade da publicidade na plataforma +18, o titular recebedor e a habilitação de Pix, cartão e recorrência. Mantenha `ADS_BILLING_ENABLED=false` durante a preparação.
2. Em Production de secretfans-prd, defina `APP_STAGE=producao`, `ADS_ASAAS_ENV=production`, `ADS_ASAAS_API_KEY` e `ADS_ASAAS_WEBHOOK_TOKEN` exclusivos. Guarde os dois últimos como segredos. Preserve `PAYMENT_PROVIDER` e as credenciais dos criadores. A Vercel fornece `VERCEL_ENV=production`.
3. Publique o endpoint e configure o webhook em ambiente protegido com os mesmos segredos usando `node scripts/asaas-ads-webhook.mjs --apply`. Sem o argumento, o script só verifica. O endereço é `https://www.secretfans.app.br/api/webhooks/asaas-ads`. Verifique a entrega e a autenticação antes de vender. O cron de conciliação depende de `CRON_SECRET` compartilhado pelos demais crons.
4. Confirme as tarifas no painel. Habilite `ADS_BILLING_ENABLED=true` e publique novamente. Mantenha a opção de pagamentos dos fãs independente. Para interromper novas vendas, reverta a variável e publique novamente. Assinaturas existentes requerem cancelamento individual.
