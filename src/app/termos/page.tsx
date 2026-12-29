import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalSection } from "@/components/layout/LegalDocument";
import { LEGAL_DOCUMENT_VERSIONS } from "@/lib/legal-documents";

export const metadata: Metadata = {
  title: "Termos de Uso",
  robots: { index: false },
};

export default function Page() {
  return (
    <LegalDocument title="Termos de Uso" version={LEGAL_DOCUMENT_VERSIONS.terms}>
      <LegalSection title="A plataforma">
        <p>
          O SecretFans é uma plataforma para pessoas com 18 anos completos ou mais. Criadores podem
          publicar conteúdo e fãs podem acompanhar perfis, interagir com publicações e trocar
          mensagens conforme os recursos disponíveis em suas contas.
        </p>
        <p>
          O cadastro é gratuito. Assinaturas pagas, compras de conteúdo, mensagens pagas, mimos e
          saques estão indisponíveis nesta versão. Quando houver oferta paga, as condições de preço,
          cobrança, cancelamento e reembolso serão apresentadas antes da contratação.
        </p>
        <p>
          O SecretFans é operado pela Infinito Soluções e Consultoria Ltda., inscrita no CNPJ sob o
          nº 23.539.783/0001-81, com sede na Rua Aspásia, nº 8, casa 2, lote 8, quadra 168,
          Guaratiba, Rio de Janeiro/RJ, CEP 23031-020.
        </p>
      </LegalSection>

      <LegalSection title="Idade, cadastro e segurança">
        <p>
          O acesso às áreas e aos conteúdos restritos exige idade mínima de 18 anos e está sujeito à
          verificação de idade aplicável. Forneça dados corretos, confirme seu e-mail, mantenha suas
          credenciais em sigilo e avise a equipe se suspeitar de acesso indevido. Criadores também
          passam pela verificação de identidade do Studio para publicar.
        </p>
        <p>
          Leia a{" "}
          <Link className="text-accent-text underline" href="/privacidade">
            Política de Privacidade
          </Link>{" "}
          para saber quais informações são usadas no cadastro e na verificação.
        </p>
      </LegalSection>

      <LegalSection title="Publicação e direitos sobre o conteúdo">
        <p>
          Envie apenas material sobre o qual você tenha os direitos necessários. Cada pessoa
          retratada deve ter 18 anos completos ou mais na data da produção e ter autorizado a
          gravação e a divulgação do material no contexto em que será usado, inclusive em mensagens
          privadas. Guarde os comprovantes de idade, consentimento e direitos em segurança. A equipe
          poderá solicitá-los para apurar uma denúncia ou avaliar um risco.
        </p>
        <p>
          Você mantém os direitos sobre seu conteúdo. Ao enviá-lo, autoriza o SecretFans a
          armazenar, processar tecnicamente e exibir o material conforme as permissões de acesso
          necessárias para operar a plataforma. Essa autorização é limitada à operação do serviço e
          à guarda justificada por lei ou pela proteção de direitos.
        </p>
      </LegalSection>

      <LegalSection title="Condutas proibidas">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Exploração ou sexualização de menores de idade, inclusive em montagens ou material
            sintético.
          </li>
          <li>
            Conteúdo íntimo sem autorização, inclusive gravações ocultas, montagens e imagens
            manipuladas.
          </li>
          <li>
            Coerção, exploração sexual, ameaças, extorsão, assédio, discriminação e exposição
            indevida de dados pessoais.
          </li>
          <li>
            Fraude, falsidade de identidade, spam, acesso indevido a contas e burla de controles de
            acesso ou moderação.
          </li>
          <li>
            Cópia, gravação, revenda ou redistribuição de conteúdo sem autorização de quem detém os
            direitos, ressalvados os usos permitidos por lei.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Denúncias, remoções e revisão de decisões">
        <p>
          Use a opção Denunciar em publicações e perfis. Pessoas sem conta, participantes retratados
          em conteúdo íntimo e seus representantes também podem solicitar remoção pelo e-mail{" "}
          <a
            className="break-all text-accent-text underline"
            href="mailto:contato@secretfans.app.br"
          >
            contato@secretfans.app.br
          </a>
          . Informe o link ou identificador do material, o motivo e um contato para retorno. Evite
          reenviar a mídia íntima.
        </p>
        <p>
          Em caso de violação, risco a pessoas ou determinação de autoridade competente, o
          SecretFans pode limitar o acesso ao material, removê-lo ou restringir, suspender ou
          encerrar a conta. A pessoa afetada poderá pedir revisão pelo mesmo e-mail. A comunicação
          da decisão observará restrições legais, de segurança e de proteção de terceiros.
        </p>
      </LegalSection>

      <LegalSection title="Encerramento e mudanças">
        <p>
          Para pedir atendimento ou encerrar a conta, escreva para{" "}
          <a
            className="break-all text-accent-text underline"
            href="mailto:contato@secretfans.app.br"
          >
            contato@secretfans.app.br
          </a>
          . A guarda e a eliminação dos dados seguem a Política de Privacidade. Mudanças relevantes
          serão comunicadas pelos canais da plataforma, com indicação da nova data de vigência e
          solicitação de aceite quando necessário. Permanecem assegurados os direitos previstos na
          legislação brasileira.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
