-- Primeira versão publicada, para o site já mostrar a versão e as novidades.
-- Idempotente: se alguém já criou a 1.0.0 pelo admin, não mexe.
insert into public.app_releases (version, title, items, status, published_at)
values (
  '1.0.0',
  'Lançamento da Secretfans',
  array[
    'Cadastro e login com aviso +18 e verificação de criadores',
    'Perfis, seguir criadores, Explorar e feed',
    'Publicações grátis, para assinantes e pagas (PPV), com curtidas e comentários',
    'Vídeos e pacotes de mídia',
    'Assinaturas e compras com Pix e cartão',
    'Chat entre fã e criador, com mensagens pagas e mimos',
    'Notificações no site e por e-mail',
    'Carteira, extrato e saques por Pix para criadores',
    'Verificação em duas etapas (MFA) opcional para todos'
  ],
  'published',
  now()
)
on conflict (version) do nothing;
