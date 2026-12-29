# Checklist de produção (go-live)

Nada de cobrança real antes de **todos** os itens de "Bloqueantes".

## Situação em 06/12/2026

Conferido no código (`main`) e nos painéis acessíveis (Vercel e Supabase). Nenhum item abaixo foi
marcado como feito só por suposição.

**Pronto no código:** interruptores por feature flag (`payments_enabled`, `creator_publishing`,
`wallets`), monitoramento com Sentry no servidor (só envia com `SENTRY_DSN`), correções de
pagamento (Pix pago após vencer, estorno com split, disputa ganha, renovação, cobrança órfã) e CI
completo verde (lint, tipos, pgTAP, e2e).

**Ainda não existe:**

- Projeto Vercel de produção. O único projeto é `secretfans-hml`, que roda com `APP_STAGE=hml`,
  `ASAAS_ENV=sandbox` e `ALLOW_SIMULATED_PAYMENTS=true`. Não promover esse projeto para produção.
- Projeto Supabase de produção. A homologação usa outro projeto; nenhum projeto Secretfans de
  produção foi encontrado.
- `SENTRY_DSN`: não está definido nem na homologação, então hoje nenhum erro chega ao Sentry.
- Domínio final: `NEXT_PUBLIC_SITE_URL` ainda é `https://secretfans-hml.vercel.app`.
- Variáveis do bot do Telegram (`TELEGRAM_*`) não estão na homologação.

**Depende de terceiros:** aprovação do Asaas para +18 e resposta sobre o split em chargeback
(`docs/runbooks/pagamentos-pendencias.md`), revisão jurídica.

## Bloqueantes

- [ ] **Asaas:** aprovação escrita para o segmento +18; conta de produção CNPJ aprovada; split
      habilitado; chave Pix da conta; Pix de saque testado em produção com valor baixo.
- [ ] **Asaas:** resposta escrita sobre quem arca com o split em chargeback (três perguntas em
      `docs/runbooks/pagamentos-pendencias.md`) e, se preciso, o ajuste do ledger com teste pgTAP.
- [ ] **Jurídico:** Termos de uso, Política de privacidade (LGPD), política de compras e
      reembolso, regras de conteúdo e de consentimento revisadas por advogado.
- [ ] **Ambiente de produção separado:** novo projeto Supabase (plano pago, região sa-east-1) e
      novo projeto Vercel (plano Pro, região gru1). Não reaproveitar a homologação.
- [ ] **Domínio:** apontar o domínio final, `NEXT_PUBLIC_SITE_URL` e as URLs de redirecionamento
      do Supabase Auth.

## Configuração do ambiente de produção

Ordem recomendada: Supabase → `db push` → desligar `payments_enabled` → variáveis na Vercel →
deploy → webhooks → domínio.

- [ ] `npx supabase db push` no projeto novo (sem `seed.sql`).
- [ ] Feature flags: a migration `20261122000001_feature_flags.sql` liga as três por padrão. Logo
      após o `db push`, **antes de registrar o webhook do Asaas e de apontar o domínio**, desligue
      `payments_enabled` (Super Admin → Configurações, com justificativa, que fica na auditoria) e
      só ligue com o Asaas de produção aprovado. Se o Super Admin ainda não estiver no ar, dá para
      desligar no SQL Editor do Supabase com
      `update public.feature_flags set enabled = false, updated_at = now() where key = 'payments_enabled';`
      (sem registro na auditoria; anote quem fez e quando). Anote quem pode acionar o interruptor numa emergência (`wallets` e
      `creator_publishing` também).
- [ ] Variáveis (ver `.env.example`): `APP_STAGE=producao`, `PAYMENT_PROVIDER=asaas`,
      `ASAAS_ENV=production`, `ALLOW_SIMULATED_PAYMENTS=false`, chaves novas (nunca as de HML).
      Não criar `SIMULATED_WEBHOOK_SECRET` nem as variáveis `BRILHA_*` na produção.
- [ ] `ASAAS_WEBHOOK_TOKEN`, `ASAAS_TRANSFER_VALIDATION_TOKEN` e `CRON_SECRET` gerados de novo.
- [ ] Webhook do Asaas registrado (`scripts/asaas-register-webhook.mjs`) e validação de saque
      ativada no painel de produção (sem validação de splits).
- [ ] Resend: chave de produção só com permissão de envio; SMTP do Supabase Auth apontando para
      ela.
- [ ] Upstash Redis de produção conectado (`UPSTASH_REDIS_REST_*` ou as `KV_REST_API_*` da
      integração da Vercel; o rate limit aceita as duas). Não reaproveitar o store da homologação.
- [ ] Bot do Telegram de produção: `TELEGRAM_*` e webhook, seguindo
      `docs/runbooks/telegram-bot.md`. Sem as variáveis o bot fica desligado.
- [ ] Taxas estimadas (Financeiro) e comissão (Comissões) conferidas com o contrato do Asaas.
- [ ] Prazos de liberação de saque: 7 dias Pix, 32 cartão; saque mínimo definido.
- [ ] Super Admin e equipe com MFA; separar quem aprova saque de quem é criador.

## Antes de abrir para o público

- [ ] Logo vetorial (SVG) e imagens licenciadas.
- [ ] Sentry: criar o projeto (região UE ou EUA, conforme a política de dados), definir
      `SENTRY_DSN` na Vercel (produção e homologação, DSNs separados) e criar alertas para as tags
      `webhook.asaas.*`, `webhook.validacao-saque*` e `cron.*` (inclui `cron.conciliar.*` e
      `cron.telegram.*`). Sem o DSN nada é enviado; o log JSON (`"level":"error"`) continua como
      segunda fonte. Conferir no primeiro evento real que não há dados pessoais. Vale definir
      primeiro na homologação para ver os eventos antes da produção.
- [ ] Backup do banco conferido (plano pago do Supabase) e teste de restauração.
- [ ] Rodar a suíte completa contra o ambiente de produção antes de abrir (com dados de teste
      apagados em seguida).
- [ ] Revisar `docs/runbooks/homologacao.md` → "Dados de teste" (nada disso deve existir em
      produção).
