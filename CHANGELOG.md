# Changelog

Mudanças relevantes do Secretfans 2.0, da mais recente para a mais antiga. O formato segue o
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e a numeração segue o
[SemVer](https://semver.org/lang/pt-BR/). Este arquivo é a referência técnica. O texto que o usuário
lê em `/novidades` é publicado no Super Admin, em **Versões**.

Levantado em 28/12/2026 a partir do histórico, dos PRs e do código da branch `feature-prd` (`bb477f0`).

## Disponibilidade das features

Estar no código não significa estar visível para o usuário. Estes são os padrões do repositório. O
valor atual de cada flag e variável em produção fica no Super Admin e no provedor de hospedagem.

| Feature                                            | Controle                                                       | Padrão no repositório          |
| -------------------------------------------------- | -------------------------------------------------------------- | ------------------------------ |
| Assinaturas, PPV, pacotes, mimos e mensagens pagas | `NEXT_PUBLIC_PAID_FEATURES_ENABLED` e flag `payments_enabled`  | Desligado                      |
| Carteira e saques                                  | `NEXT_PUBLIC_PAID_FEATURES_ENABLED` e flag `wallets`           | Desligado                      |
| Publicação de criadores                            | Flag `creator_publishing`                                      | Ligado                         |
| Eventos                                            | Flag `events_enabled`                                          | Desligado                      |
| Verificação de idade por documento (Yoti)          | Flag `audience_age_verification` e variáveis `YOTI_AGE_*`      | Desligado                      |
| Sofia (IA)                                         | Super Admin → Sofia e chave do provedor de IA                  | Desligado                      |
| Lojas, ofertas e área empresarial                  | `NEXT_PUBLIC_SHOPPING_ENABLED`                                 | Ligado no `vercel.json`        |
| Veiculação de anúncios                             | `ADS_ENABLED`                                                  | Ligado no `vercel.json`        |
| Cobrança de anúncios e planos empresariais         | `ADS_BILLING_ENABLED`                                          | Desligado (anúncios gratuitos) |
| Bot do Telegram                                    | Quatro variáveis `TELEGRAM_*`                                  | Desligado sem as variáveis     |
| Google Analytics                                   | `NEXT_PUBLIC_GOOGLE_ANALYTICS_ID` e consentimento do visitante | Desligado sem a variável       |
| Sentry                                             | `SENTRY_DSN`                                                   | Desligado sem a variável       |

## [Não lançado]

Mudanças de 07/12 a 28/12/2026 na `feature-prd`, ainda fora da `main`. Sugestão de número: `1.1.0`.

### Adicionado

**Lançamento gratuito**

- Modo gratuito: recursos pagos ficam ocultos e bloqueados no servidor e no banco, com aviso no feed e no cadastro. (`e1117c0`, `fd2b811`, `e8d412d`)
- Importação dos pré-cadastros da landing antiga, com vínculo automático à conta quando o e-mail é confirmado. (`e1117c0`)
- Guia público em `/como-comecar`, sitemap, robots e metadados para busca no domínio oficial. (`1fa1708`, `f4de7c4`)

**Eventos**

- Catálogo em `/eventos`, agenda com confirmação de presença em `/eventos/minha-agenda` e gestão no Estúdio, para criadores verificados. Eventos presenciais ou online, gratuitos ou com link externo de ingresso. ([#15](https://github.com/infinitosolucoes/secrefans.appV2/pull/15))
- Envio, troca e remoção de banner do evento. (`6990cae`)

**Lojas e publicidade (SecretFans Ads)**

- Área empresarial em `/empresa`: cadastro com CNPJ e aprovação, vitrine, produtos, cupons, campanhas, parcerias com criadores e relatórios com CSV. (`a5bbdce`)
- Vitrines em `/lojas`, cupons em `/ofertas` e página comercial com simulador em `/anuncie`. (`a5bbdce`)
- Campanhas com dois títulos, reserva por 1, 3, 7 ou 30 dias, identificação "Patrocinado" e revisão no Super Admin. (`a5bbdce`)
- Reserva gratuita de anúncios enquanto a cobrança está desligada. (`6f4ced7`)

**Chat**

- Confirmação de entrega e de leitura, presença online e último acesso. (`9e73f6a`, `9983f46`)
- Indicador de digitação em tempo real. (`5062625`)
- Mensagens de voz de até 2 minutos. (`ac5b84b`)

**Suporte e Sofia (IA)**

- Chat de suporte entre usuário e equipe em `/mensagens/suporte`, com caixa de entrada no Super Admin. (`9697314`)
- Sofia, assistente de IA para fãs e criadores, com histórico, limite diário, moderação e painel de uso. (`f98cc1c`, `7ac40ce`)
- No suporte, a Sofia responde a dúvidas frequentes e encaminha o restante à equipe. O Super Admin mostra as respostas dela e os encaminhamentos. (`5399bca`, `d419969`, `687b869`)

**Comunicação e aparência**

- Comunicados em massa por notificação, com escolha entre criadores, usuários ou todos. (`7e591c8`)
- Publicações da plataforma no feed de todos, com fotos e vídeos. (`9697314`, `e657a0a`)
- Tema Claro, com seletor. O tema Neon continua como padrão. (`9e4f805`)

**Conformidade e métricas**

- Verificação de maioridade por documento com a Yoti, cobrindo cadastro, consultas e mídia. ([#14](https://github.com/infinitosolucoes/secrefans.appV2/pull/14))
- Minutas dos Termos de Uso e da Política de Privacidade, com registro da versão aceita no cadastro. ([#12](https://github.com/infinitosolucoes/secrefans.appV2/pull/12), [#13](https://github.com/infinitosolucoes/secrefans.appV2/pull/13))
- Google Analytics nas páginas públicas, só com consentimento, e Vercel Speed Insights. (`9c1cca5`, [#11](https://github.com/infinitosolucoes/secrefans.appV2/pull/11))

### Alterado

- Links e e-mails usam o domínio oficial `www.secretfans.app.br`. As páginas do endereço antigo da Vercel são redirecionadas. (`228c379`, `f33cfb4`, `d260c18`)
- Menos requisições à CDN em suporte, pedidos e navegação: a consulta só roda com a aba visível. (`8f4564f`)
- Chaves do Redis separadas por projeto e ambiente. (`9bec952`)
- Configuração de deploy na ShardCloud. (`bb477f0`)

### Corrigido

- A curtida permanece marcada depois da confirmação do servidor. (`c85746e`)
- Remetente dos e-mails de notificação. (`b3d1191`)
- Controles de voz visíveis no chat em telas pequenas. (`4e6acad`)

### Segurança

- Cadastro protegido por CAPTCHA de uso único (ALTCHA), também exigido no banco. (`ae58cfe`, `2e6d3ec`)
- Bloqueio de e-mails temporários, validação do domínio de e-mail e reserva de nomes de suporte. (`ae58cfe`, `40ca4c1`)
- Alertas de segurança no Super Admin, revisão de novos domínios descartáveis e controle do descarte de documentos privados. (`784dda2`)
- Diagnóstico do Redis no Super Admin, com disponibilidade e recuperação. (`29f3233`)
- Atualização do Vite. (`98fc93b`)

## [1.0.0] - 2026-12-05

Primeira versão publicada em `/novidades`. Reúne o MVP (etapas S0 a S8), desenvolvido desde
06/11/2026, e os ajustes de pagamento que entraram na `main` até 07/12.

### Adicionado

**Conta e acesso**

- Aviso +18, cadastro como fã ou criador, login, confirmação de e-mail e recuperação de senha, com e-mails em português. (`c9a4496`, `b6e32e7`)
- Verificação de identidade do criador, com análise da equipe. O selo de verificado exige aprovação. (`c9a4496`, `4e3f423`)
- Verificação em duas etapas (TOTP), opcional para fãs e criadores e obrigatória na área administrativa. (`63e5c71`)

**Perfis, descoberta e conteúdo**

- Perfil público com contadores, bio, redes sociais, tipo de criador e aba Mídias. (`e27406a`, `ce29f59`, `f63123f`, `c35283b`)
- Seguir criadores, Explorar com filtro e feed. (`e27406a`, `f63123f`)
- Publicações com fotos e vídeos MP4, gratuitas, para assinantes ou pagas (PPV), com curtidas e comentários. (`e27406a`, `ce29f59`, `df557a4`)
- Pacotes de mídia com versões e biblioteca de compras. (`ce29f59`, `df557a4`)
- Denúncias e moderação de conteúdo. (`e27406a`)

**Vendas e pagamentos**

- Checkout com Pix e cartão pelo Asaas, assinaturas recorrentes e divisão do valor com a conta do criador. (`df557a4`, `9d3641c`, `5f4509a`)
- Comissão configurável e versionada, com taxa inicial de 10% e aprovação em duas etapas. (`df557a4`)
- Planos de 3, 6 e 12 meses e promoção do primeiro período com vagas limitadas. (`2ab344e`)
- Mimos com valor livre e mensagem opcional. (`8c59e11`, `d2f72da`)
- Ledger de partidas dobradas e conciliação diária. (`9d3641c`)
- Extrato com CSV, carteira, chave Pix e saques aprovados pelo financeiro. (`4437907`, `1ec5f57`, `7c1b2a7`, `4060021`)

**Mensagens e notificações**

- Chat entre fã e criador, com mídia, emoji, mensagem paga e mensagem em massa. (`2f11315`, `46b8248`)
- Notificações no site e por e-mail. (`4437907`, `46b8248`)

**Administração e operação**

- Super Admin: usuários, verificações, comissões, financeiro, saques, denúncias, auditoria e configurações. (`c9a4496`, `330326c`)
- Interruptores de emergência para pagamentos, publicação e carteira. ([#4](https://github.com/infinitosolucoes/secrefans.appV2/pull/4))
- Versões do aplicativo no Super Admin e página `/novidades`. ([#5](https://github.com/infinitosolucoes/secrefans.appV2/pull/5), [#6](https://github.com/infinitosolucoes/secrefans.appV2/pull/6))
- Bot do Telegram para o grupo VIP: vínculo com a conta, aprovação de entrada, antispam, advertências, banimento e denúncias. ([#1](https://github.com/infinitosolucoes/secrefans.appV2/pull/1))
- Vercel Web Analytics e monitoramento de erros do servidor com Sentry, sem dados pessoais. ([#2](https://github.com/infinitosolucoes/secrefans.appV2/pull/2), [#4](https://github.com/infinitosolucoes/secrefans.appV2/pull/4))

### Alterado

- Novo layout "Telas MVP" na home, Explorar, perfil, feed, checkout, mensagens, carteira, Estúdio e Super Admin. (`3836cce`, `733866d`, `f4fed39`, `5178072`, `2f55a2f`)
- Landing com banner de tela cheia. (`71d2d7d`, `a0db026`, `904a5a8`)

### Corrigido

- Pix pago depois do vencimento libera o acesso e entra no ledger. ([#8](https://github.com/infinitosolucoes/secrefans.appV2/pull/8))
- Estorno com split, disputa de chargeback ganha, renovação pelo valor cobrado e cobrança órfã. ([#8](https://github.com/infinitosolucoes/secrefans.appV2/pull/8))
- Cancelamento de assinatura com nova tentativa no Asaas em caso de falha. (`fb3c0ba`)
- Varredura do Telegram paginada e reativação de quem volta ao grupo. ([#4](https://github.com/infinitosolucoes/secrefans.appV2/pull/4))

### Segurança

- RLS em todas as tabelas, papéis e permissões por função e auditoria imutável. (`c9a4496`)
- CSP com nonce por requisição e limite de requisições nas ações sensíveis. (`0a69898`, `330326c`)
- Declaração de direitos, maioridade e consentimento ao publicar conteúdo ou enviar mídia no chat. (`330326c`, `46b8248`)
- Correção do PostCSS (GHSA-qx2v-qp2m-jg93). (`2dd4799`)

[Não lançado]: https://github.com/infinitosolucoes/secrefans.appV2/compare/main...feature-prd
[1.0.0]: https://github.com/infinitosolucoes/secrefans.appV2/tree/main
