import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Como o moqueca.news trata dados pessoais, conforme a LGPD.",
};

export default function PrivacidadePage() {
  return (
    <Prose title="Política de Privacidade">
      <p>
        Esta política explica como o {SITE.name} trata dados pessoais, de acordo com a Lei Geral de Proteção de Dados
        (Lei nº 13.709/2018, LGPD).
      </p>

      <h2>Quais dados coletamos</h2>
      <ul>
        <li>
          <strong>Estatísticas de audiência:</strong> número de visitas, páginas lidas, país/região aproximada, tipo de
          aparelho e navegador. Usamos uma ferramenta de estatísticas que não usa cookies e não identifica você pessoalmente.
        </li>
        <li>
          <strong>Contagem de leituras:</strong> para montar a lista “Mais lidas”, registramos que uma notícia foi aberta,
          sem guardar quem a abriu.
        </li>
        <li>
          <strong>Preferências no seu navegador:</strong> guardamos no seu próprio aparelho se você já aceitou este aviso
          e quais notícias já contou como lidas na sessão.
        </li>
        <li>
          <strong>Contato:</strong> se você nos escrever por e-mail, usamos seus dados apenas para responder.
        </li>
      </ul>

      <h2>Para que usamos</h2>
      <p>Para entender o que interessa aos leitores, melhorar o site e manter o serviço funcionando. Não vendemos dados pessoais.</p>

      <h2>Serviços de terceiros</h2>
      <p>
        O site é hospedado na Vercel e usa o Supabase como banco de dados. Ao clicar em botões de compartilhamento
        (WhatsApp, Facebook, X, Telegram), você é levado ao site dessas empresas, que têm políticas próprias. Imagens de
        reprodução podem ser carregadas diretamente dos sites das fontes citadas. Caso futuramente passemos a exibir
        anúncios, esta política será atualizada.
      </p>

      <h2>Seus direitos</h2>
      <p>
        Você pode pedir acesso, correção ou exclusão de dados pessoais que tenhamos sobre você, escrevendo para{" "}
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
      </p>

      <p className="text-sm text-muted">Última atualização: novembro de 2026.</p>
    </Prose>
  );
}
