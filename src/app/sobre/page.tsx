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
          Parte das notícias é publicada automaticamente depois de reescrita pela IA. A redação acompanha o que vai ao ar e
          corrige ou retira o que for preciso.
        </li>
        <li>Sempre citamos e linkamos a fonte original ao fim de cada notícia. Toda imagem traz o crédito do autor ou da origem.</li>
      </ul>
      <p>
        Os detalhes estão na nossa <Link href="/politica-editorial">Política editorial</Link>.
      </p>

      <h2>Correções</h2>
      <p>
        Errou? Avise a gente. Se encontrar alguma informação incorreta, escreva para{" "}
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>. Corrigimos o texto e registramos a atualização na própria notícia.
        Veja a <Link href="/politica-editorial#correcoes">política de correções</Link>.
      </p>

      <h2 id="expediente">Expediente</h2>
      <ul>
        {SITE.editor && (
          <li>
            <strong>Editor-responsável:</strong> {SITE.editor}
          </li>
        )}
        <li>
          <strong>Redação:</strong> Redação moqueca.news
        </li>
        {SITE.legalName && (
          <li>
            <strong>Razão social:</strong> {SITE.legalName}
            {SITE.cnpj && <> · CNPJ {SITE.cnpj}</>}
          </li>
        )}
        <li>
          <strong>No ar desde:</strong> {SITE.founded}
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
