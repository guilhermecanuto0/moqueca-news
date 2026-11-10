import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sobre e expediente",
  description: "Quem somos, como produzimos as notícias e o expediente do moqueca.news.",
};

export default function SobrePage() {
  return (
    <Prose title="Sobre o moqueca.news">
      <p>
        O <strong>moqueca.news</strong> reúne as notícias mais importantes do Espírito Santo e do Brasil, com olhar capixaba:
        Grande Vitória, interior, política, economia, esportes e cultura, num só lugar e em linguagem direta.
      </p>

      <h2>Como produzimos as notícias</h2>
      <ul>
        <li>Monitoramos veículos de imprensa do Espírito Santo e agências nacionais.</li>
        <li>
          Usamos inteligência artificial como ferramenta de apoio para resumir e reescrever as informações. A IA é
          orientada a usar apenas fatos presentes na fonte, sem inventar dados ou declarações.
        </li>
        <li>
          <strong>Nenhuma notícia é publicada sem revisão humana.</strong> Toda matéria passa pela aprovação da redação antes de ir ao ar.
        </li>
        <li>Sempre citamos e linkamos a fonte original ao fim de cada notícia. Fotos de terceiros trazem o crédito de reprodução.</li>
      </ul>

      <h2>Correções</h2>
      <p>
        Errou? Avise a gente. Se encontrar alguma informação incorreta, escreva para{" "}
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>. Corrigimos o texto e registramos a atualização na própria notícia.
      </p>

      <h2>Expediente</h2>
      <ul>
        <li>
          <strong>Editor-responsável:</strong> {SITE.editor || "a definir"}
        </li>
        <li>
          <strong>Sede:</strong> {SITE.city}
        </li>
        <li>
          <strong>Contato:</strong> <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
        </li>
      </ul>
      <p>
        Veja também a nossa <Link href="/privacidade">Política de Privacidade</Link> e a página de <Link href="/contato">Contato</Link>.
      </p>
    </Prose>
  );
}
