# Sofia AI V1

A migração cria a configuração com a Sofia desligada. Use as credenciais do Supabase de homologação e uma chave de AI Gateway exclusiva desse ambiente em `AI_GATEWAY_API_KEY`. Configure o orçamento mensal dessa chave no Gateway antes de habilitar a Sofia. A credencial fica no servidor.

Coloque o PNG original aprovado em `public/brand/sofia.png`. A interface usa o símbolo do SecretFans enquanto o arquivo estiver ausente.

No projeto `secretfans-hml`, defina `SOFIA_PREVIEW_MODEL=google/gemini-2.5-flash-lite` somente no ambiente Preview com `APP_STAGE=hml`.

Em produção, `APP_STAGE=producao` e `SOFIA_PRODUCTION_MODEL=google/gemini-2.5-flash-lite` selecionam Gemini para respostas e moderação na Vercel. Sem a chave explícita, o SDK usa OIDC do projeto. Antes de retirar essa variável de modelo, valide se o plano aceita o modelo configurado no banco e o moderador padrão.

Após a migração `sofia_fans`, entre como fã e abra `/mensagens/suporte`. Clique em “Perguntar à Sofia IA” e pergunte como editar o perfil. Confira o histórico em `/mensagens/sofia` e o retorno pelo link “Falar com a equipe”. O chat de IA não recebe o histórico dos chamados humanos.

1. Aplique as migrações na base de homologação e publique um preview vinculado a ela.
2. Acesse `/super-admin/sofia` como Super Admin com MFA. Confirme o modelo efetivo, as 20 tentativas diárias por conta e os 1.024 tokens por resposta. Habilite a Sofia com um motivo de auditoria.
3. Entre como criador e abra o botão no Studio. Envie uma pergunta não sensível sobre planejamento editorial, confira os blocos da resposta e recarregue `/estudio/sofia` para validar o histórico. Teste também interrupção, nova tentativa, exclusão e desativação.
4. Confira o uso agregado e o custo conhecido no Super Admin. Compare os valores com o Gateway. Estimativas da aplicação usam tarifas de entrada e saída sem desconto e o painel distingue tentativas cujo uso ficou desconhecido.

O Cron da Vercel usa o `CRON_SECRET` existente para executar `/api/cron/sofia` diariamente. A rotina expira conversas inativas há 90 dias e reconcilia tentativas interrompidas. O histórico vencido também deixa de aparecer imediatamente nas leituras. A exclusão manual apaga a conversa e suas mensagens. O registro operacional independente mantém o limite diário e também expira após 90 dias.

A base inicial usa o guia oficial, os termos e a política de privacidade publicados pelo SecretFans. Quando essas páginas mudarem, atualize os trechos de `sofia_knowledge` por migração. Inclua apenas informações conferidas na fonte indicada.

A configuração de produção depende da aprovação da publicação, do orçamento, dos limites finais e das condições aplicáveis ao processamento e à retenção de dados pelo provedor. Confirme o aviso de privacidade aos criadores antes da ativação. Para suspender novas gerações, desative a Sofia no Super Admin.
