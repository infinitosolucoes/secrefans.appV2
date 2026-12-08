# Primeira versão de produção

O projeto `secretfans-prd` na Vercel usa a branch `feature-prd` e um projeto Supabase
exclusivo para produção. O deploy usa `APP_STAGE=producao`,
`NEXT_PUBLIC_PAID_FEATURES_ENABLED=false`, `PAYMENT_PROVIDER=simulado` e
`ALLOW_SIMULATED_PAYMENTS=false`, sem chaves do Asaas. A migration deixa pagamentos e
carteira desligados no banco. O seed é reservado aos testes locais.

Configure o domínio do deploy em `NEXT_PUBLIC_SITE_URL` e nas URLs de redirecionamento do
Supabase Auth. Confirme que o SMTP de produção entrega os e-mails de confirmação e recuperação
para destinatários externos antes de abrir o cadastro.

## Google Analytics

No Google Analytics, abra **Administrador → Fluxos de dados → Web** e desative **Medição
otimizada** no fluxo `G-0LBB1GTD7E`. O site envia as visualizações das páginas institucionais
manualmente. Em seguida, defina `NEXT_PUBLIC_GOOGLE_ANALYTICS_ID=G-0LBB1GTD7E` no ambiente
Production da Vercel. Após o deploy, aceite os cookies de análise no site e confirme a visita no
relatório **Tempo real**.

## Pré-cadastros

A origem é o projeto [SecretFans: Reveal Soon](https://lovable.dev/projects/a968f4fe-0e5c-42c7-866e-70fb31297adf)
na Lovable, tabela `public.pre_registrations`. Carregue somente registros com aceite, via
`public.import_lovable_pre_registrations`, usando a credencial de servidor do Supabase de
produção. Envie nome, e-mail, tipo de perfil, WhatsApp, Instagram, aceite, data do aceite,
origem e data de criação. Compare a contagem por tipo com a origem.

Cada pessoa cria sua conta com o mesmo e-mail, escolhe a própria senha e valida o endereço.
Ao confirmar o e-mail, o banco vincula a conta ao pré-cadastro. O fluxo aplica os aceites
do cadastro atual e a verificação normal de criadores. A importação deixa os pré-cadastros
existentes intactos e pode ser repetida.
