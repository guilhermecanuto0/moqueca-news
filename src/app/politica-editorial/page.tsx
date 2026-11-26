import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Política editorial",
  description: "Princípios, fontes, uso de inteligência artificial, imagens e correções no moqueca.news.",
  alternates: { canonical: "/politica-editorial" },
};

export default function PoliticaEditorialPage() {
  const mail = <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>;
  return (
    <Prose title="Política editorial">
      <p>
        O <strong>moqueca.news</strong> é um portal de notícias do Espírito Santo. Nosso compromisso é informar o leitor
        capixaba com precisão, rapidez e linguagem direta. Estes são os princípios que seguimos em tudo o que publicamos.
      </p>

      <h2>Princípios</h2>
      <ul>
        <li>
          <strong>Precisão antes de velocidade.</strong> Só publicamos o que pode ser atribuído a uma fonte identificada.
        </li>
        <li>
          <strong>Independência.</strong> Não temos vínculo com partidos, governos ou empresas citados nas notícias. Conteúdo
          patrocinado, quando houver, será sempre identificado como tal.
        </li>
        <li>
          <strong>Separação entre notícia e opinião.</strong> Notícias relatam fatos. Textos de opinião, se publicados,
          serão marcados como opinião.
        </li>
        <li>
          <strong>Interesse público.</strong> Priorizamos o que afeta a vida de quem mora no Espírito Santo. Fofoca e
          conteúdo sensacionalista não entram na nossa pauta.
        </li>
        <li>
          <strong>Respeito às pessoas.</strong> Não expomos vítimas, menores de idade ou suspeitos além do necessário para
          a compreensão do fato e presumimos a inocência de quem não foi condenado.
        </li>
      </ul>

      <h2>Fontes</h2>
      <p>
        Usamos informações de órgãos públicos, agências de notícias, comunicados oficiais e outros veículos de imprensa.
        Toda notícia que parte de outro veículo traz, ao final, o nome e o link da fonte original. Quando a informação vem
        de um comunicado oficial, isso é dito no texto.
      </p>

      <h2>Uso de inteligência artificial</h2>
      <p>
        Usamos inteligência artificial como ferramenta de apoio para organizar, resumir e reescrever informações. A IA é
        orientada a usar apenas fatos presentes na fonte, sem criar dados, números ou declarações.{" "}
        Parte das notícias é reescrita pela IA e publicada automaticamente, sempre com link para a fonte original; a
        redação acompanha o que vai ao ar e corrige ou retira o que for preciso. A responsabilidade pelo conteúdo é sempre
        da redação.
      </p>

      <h2>Imagens</h2>
      <p>
        Usamos fotos próprias, imagens de divulgação de órgãos públicos e instituições, fotos de agências com licença
        aberta e bancos de imagem de uso livre, sempre com o crédito do autor ou da origem. Se você é autor de uma imagem
        publicada aqui e não autorizou o uso, escreva para {mail} e ela será retirada.
      </p>

      <h2 id="correcoes">Correções</h2>
      <p>
        Erros acontecem e são corrigidos com transparência. Ao identificar uma informação incorreta, corrigimos o texto e
        a notícia passa a exibir o horário da atualização. Correções que mudem o sentido da notícia são informadas no
        próprio texto. Encontrou um erro? Escreva para {mail} ou use a página de <Link href="/contato">contato</Link>.
      </p>

      <h2>Direito de resposta</h2>
      <p>
        Pessoas e instituições citadas podem enviar sua versão dos fatos para {mail}. Manifestações pertinentes são
        acrescentadas à notícia, conforme a Lei nº 13.188/2015.
      </p>

      <p>
        Saiba mais sobre quem faz o portal no nosso <Link href="/sobre#expediente">expediente</Link>.
      </p>
    </Prose>
  );
}
