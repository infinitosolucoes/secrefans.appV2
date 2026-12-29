import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/layout/LegalDocument";
import { LEGAL_DOCUMENT_VERSIONS } from "@/lib/legal-documents";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  robots: { index: false },
};

export default function Page() {
  return (
    <LegalDocument title="Política de Privacidade" version={LEGAL_DOCUMENT_VERSIONS.privacy}>
      <LegalSection title="Quem trata seus dados">
        <p>
          Esta política explica como o SecretFans trata dados de visitantes, fãs, criadores e
          pessoas que entram em contato com a plataforma. O serviço é destinado a pessoas com 18
          anos completos ou mais.
        </p>
        <p>
          A controladora é a Infinito Soluções e Consultoria Ltda., inscrita no CNPJ sob o nº
          23.539.783/0001-81, com sede na Rua Aspásia, nº 8, casa 2, lote 8, quadra 168, Guaratiba,
          Rio de Janeiro/RJ, CEP 23031-020.
        </p>
        <p>
          Para questões de privacidade e pedidos relacionados a seus dados, escreva para{" "}
          <a
            className="break-all text-accent-text underline"
            href="mailto:contato@secretfans.app.br"
          >
            contato@secretfans.app.br
          </a>
          . Encarregado: [identificação e contato, quando aplicável].
        </p>
      </LegalSection>

      <LegalSection title="O que coletamos e para quê">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Conta e acesso.</strong> Usamos e-mail, nome público, nome de usuário, tipo de
            perfil, registros de aceite e dados de autenticação para criar e proteger a conta,
            confirmar e-mail, recuperar acesso e enviar avisos sobre o serviço.
          </li>
          <li>
            <strong>Pré-cadastro.</strong> Quem se inscreveu na lista de lançamento pode ter
            informado nome, e-mail, tipo de perfil, WhatsApp e Instagram. Usamos o e-mail confirmado
            para vincular o pré-cadastro à conta correspondente.
          </li>
          <li>
            <strong>Idade e identidade.</strong> Registramos a declaração de maioridade. Na
            verificação de criadores, a equipe analisa o documento de identificação e a selfie
            enviados no Studio. Esses arquivos ficam em armazenamento privado, com acesso restrito à
            equipe autorizada. Quando a verificação do público está ativa, o documento é apresentado
            à Yoti. O SecretFans recebe a confirmação do limite de idade e guarda a data e a
            validade da verificação por até 180 dias. Uma confirmação para criação de conta expira
            após 20 minutos se não for usada. Informações sobre o tratamento na verificação estão na{" "}
            <a
              className="text-accent-text underline"
              href="https://www.yoti.com/privacy/age-verification/pt-br/"
            >
              política de privacidade da Yoti
            </a>
            .
          </li>
          <li>
            <strong>Perfis, publicações e interações.</strong> Processamos fotos, vídeos, textos,
            comentários, curtidas e perfis seguidos para oferecer os recursos da plataforma. O que
            fica visível a terceiros depende do recurso, das permissões de acesso e das opções de
            visibilidade disponíveis. Mensagens e anexos são processados para entrega às pessoas da
            conversa e podem ser tratados quando necessário para segurança, denúncias ou obrigações
            legais.
          </li>
          <li>
            <strong>Denúncias e segurança.</strong> Tratamos o material denunciado, as informações
            enviadas para análise e dados técnicos, como IP e horário de acesso, para investigar
            abusos, proteger contas, diagnosticar falhas e atender a deveres legais.
          </li>
          <li>
            <strong>Marketing.</strong> A opção de receber comunicações promocionais é facultativa.
            Você pode retirar essa autorização pelo canal de privacidade.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Bases legais">
        <p>
          O tratamento necessário para fornecer os recursos que você solicitou pode se basear na
          execução do contrato ou em procedimentos a seu pedido. Também tratamos dados para cumprir
          obrigações legais ou regulatórias e exercer direitos. Para dados comuns, segurança e
          prevenção a abusos podem se apoiar em legítimo interesse, observados seus direitos e as
          circunstâncias do tratamento. Comunicações promocionais dependem da opção facultativa de
          recebimento.
        </p>
        <p>
          Conteúdos e documentos podem revelar dados sensíveis. O tratamento desses dados depende
          das hipóteses específicas da LGPD, como consentimento específico e destacado, obrigação
          legal ou exercício regular de direitos, conforme a finalidade. [Validar a base e os
          controles de cada operação com dados sensíveis antes da publicação.]
        </p>
      </LegalSection>

      <LegalSection title="Compartilhamento e transferências internacionais">
        <p>
          O SecretFans utiliza serviços de infraestrutura e hospedagem (Vercel), banco de dados,
          autenticação e armazenamento (Supabase) e, conforme a configuração do ambiente, envio de
          e-mail (Resend), proteção contra abuso (Upstash) e registro de erros (Sentry). Também pode
          compartilhar informações nos limites exigidos por lei ou por determinação válida de
          autoridade competente.
        </p>
        <p>
          Se você optar por vincular uma conta do Telegram, os dados do vínculo são usados para
          confirmar a associação entre as contas e gerenciar a entrada no grupo. A atividade no
          Telegram também está sujeita às regras de privacidade daquele serviço.
        </p>
        <p>
          Fornecedores podem tratar dados fora do Brasil. Nesses casos, as transferências devem
          observar os mecanismos previstos pela LGPD e pela ANPD. [Identificar países, fornecedores,
          finalidades e mecanismos efetivamente aplicados.]
        </p>
      </LegalSection>

      <LegalSection title="Cookies e medição de audiência">
        <p>
          Cookies de sessão permitem manter a conta conectada. Um cookie de confirmação do aviso de
          maioridade guarda a resposta por até um ano. Você pode apagar cookies no navegador. Isso
          pode encerrar a sessão ou fazer o aviso aparecer novamente. O site integra Vercel
          Analytics para medir a utilização das páginas. [Confirmar a configuração de produção e os
          dados efetivamente enviados.]
        </p>
      </LegalSection>

      <LegalSection title="Guarda, eliminação e proteção">
        <p>
          Os dados são mantidos pelo período necessário à finalidade informada e pelos prazos de
          guarda aplicáveis. Registros de acesso sujeitos ao Marco Civil da Internet são guardados
          por seis meses, ressalvadas hipóteses legais de preservação. Após o encerramento da conta,
          dados ainda necessários ao cumprimento de obrigações, à preservação de provas ou ao
          exercício de direitos podem ficar retidos pelo prazo aplicável. [Confirmar prazos de
          documentos de verificação, mensagens, denúncias e cópias de segurança.]
        </p>
        <p>
          Adotamos controles de acesso para restringir a consulta a dados privados. Você pode ativar
          a autenticação em dois fatores na sua conta. Em caso de incidente com risco ou dano
          relevante, as comunicações observarão as regras da LGPD e da ANPD.
        </p>
      </LegalSection>

      <LegalSection title="Seus direitos">
        <p>
          Você pode solicitar confirmação do tratamento, acesso, correção, portabilidade e
          informação sobre compartilhamento. Também pode solicitar anonimização, bloqueio ou
          eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei. Quando
          o tratamento depender de consentimento, você pode revogá-lo, solicitar a eliminação dos
          dados nos casos previstos em lei e pedir informações sobre as consequências de recusar o
          consentimento. Você pode se opor ao tratamento irregular e pedir revisão de decisões
          exclusivamente automatizadas que afetem seus interesses, quando aplicável.
        </p>
        <p>
          Envie seu pedido ao canal de privacidade. Podemos confirmar sua identidade para proteger
          os dados solicitados. Você também pode peticionar à ANPD conforme o procedimento
          aplicável. Alterações relevantes nesta política serão comunicadas pelos canais da
          plataforma.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
