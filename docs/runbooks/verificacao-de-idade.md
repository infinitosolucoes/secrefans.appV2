# Verificação de idade do público

O aviso continua acessível sem login. Com a flag `audience_age_verification` ativa, uma verificação documental positiva na Yoti permite criar uma conta ou habilita uma conta existente. Visitas às áreas restritas, consultas de conteúdo e emissão de URLs de mídia protegida exigem conta com verificação vigente.

## Homologação e ativação

1. Aplique a migração e publique o código. A flag começa desligada. Durante um deploy anterior à migração, o fluxo anterior só continua se a função e a flag ainda estiverem ausentes no banco.
2. Configure `YOTI_AGE_SDK_ID`, `YOTI_AGE_API_TOKEN` e `YOTI_AGE_CALLBACK_ORIGIN` no servidor. Use a origem HTTPS do ambiente, sem barra final. A sessão roda na interface hospedada da Yoti.
3. Em homologação, habilite a flag com uma conta administrativa com MFA em Super Admin → Configurações. Teste cadastro com documento aceito no Brasil, reaproveitamento de uma conta existente, resultado inconclusivo, cancelamento, expiração e contestação por `contato@secretfans.app.br`. Confirme também que capas e fotos deixam de responder pelos endereços públicos do Storage.
4. Antes de ativar em produção, valide o contrato da Yoti e o tratamento de dados, confira o aviso de privacidade e verifique os materiais institucionais públicos. Fotos e vídeos entregues durante a verificação ativa passam pela checagem da sessão e da maioridade a cada solicitação. URLs assinadas de mídia emitidas antes da ativação vencem em até 15 minutos. Confirme a invalidação de caches antigos de fotos e capas. Valide o cadastro real e a leitura como visitante e como conta já existente.

O SecretFans guarda a referência técnica temporária da sessão da Yoti e descarta essa referência após confirmação. A sessão da Yoti vence em até 15 minutos. A prova para cadastro vale 20 minutos e pode ser usada uma única vez. Após o vínculo à conta, a verificação vale 180 dias. A rotina diária `/api/cron/conciliar` remove registros expirados mesmo com pagamentos desligados.

Em caso de indisponibilidade do provedor, mantenha a flag ativa para que contas sem prova vigente sigam bloqueadas. O canal de privacidade recebe contestações e os documentos são apresentados na interface do provedor.

[API Yoti Age Verification](https://developers.yoti.com/age-verification-api) · [ECA Digital](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm) · [Decreto nº 12.880/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12880.htm)
