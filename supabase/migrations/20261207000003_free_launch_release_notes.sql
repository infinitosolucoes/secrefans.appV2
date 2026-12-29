-- Ajusta as novidades geradas pelo seed de lançamento sem sobrescrever uma edição da equipe.
update public.app_releases
   set items = array[
     'Cadastro e login com aviso +18 e verificação de criadores',
     'Perfis, seguir criadores, Explorar e feed',
     'Publicações gratuitas de fotos e vídeos, com curtidas e comentários',
     'Chat entre fã e criador',
     'Notificações no site e por e-mail',
     'Verificação em duas etapas (MFA) opcional para todos'
   ]
 where version = '1.0.0'
   and title = 'Lançamento da Secretfans'
   and created_by is null
   and updated_by is null
   and 'Assinaturas e compras com Pix e cartão' = any (items);
