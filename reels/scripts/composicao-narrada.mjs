// Composição HyperFrames do reel NARRADO do Correio do Itabira.
// Mesmo padrão visual dos cartões (papel, cabeçalho gótico entre fios duplos, foto em moldura, vermelho carimbo),
// com narração, legenda palavra por palavra (a palavra falada fica em vermelho) e quadros de dados sobre a foto.
import { PAPEL, PAPEL2, TINTA, TINTA2, CARIMBO, esc, dataDeHoje, edicao, gravura, TEXTURA } from "./composicao-correio.mjs";

const r2 = (n) => Math.round(n * 100) / 100;

/** Divide as palavras de um bloco em linhas de legenda curtas (até ~26 caracteres, quebra em pontuação) */
function trechos(palavras) {
  const out = [];
  let cur = [];
  let len = 0;
  for (const p of palavras) {
    const l = p.w.length + 1;
    if (cur.length && (len + l > 26 || /[.,;:?!]$/.test(cur[cur.length - 1].w) && len > 12)) {
      out.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(p);
    len += l;
  }
  if (cur.length) out.push(cur);
  // palavra sozinha na linha ("Prefeitura."): puxa uma palavra da linha de cima para fazer companhia
  for (let i = 1; i < out.length; i++) {
    const ant = out[i - 1];
    if (out[i].length === 1 && ant.length >= 3 && !/[.,;:?!]$/.test(ant[ant.length - 1].w)) out[i].unshift(ant.pop());
  }
  // junta de dois em dois: cada tela mostra até 2 linhas
  const telas = [];
  for (let i = 0; i < out.length; i += 2) telas.push(out.slice(i, i + 2));
  return telas;
}

function dadoHtml(d, id) {
  if (!d) return "";
  if (d.tipo === "numero")
    return `<div class="dado" id="${id}"><div class="d-valor">${esc(d.valor)}</div><div class="d-rotulo">${esc(d.rotulo)}</div></div>`;
  if (d.tipo === "lista")
    return `<div class="dado" id="${id}">${d.itens.map((x, i) => `<div class="d-item" id="${id}-i${i}">${esc(x)}</div>`).join("")}</div>`;
  if (d.tipo === "comparacao")
    return `<div class="dado d-comp" id="${id}"><div><div class="d-valor sm">${esc(d.a.valor)}</div><div class="d-rotulo">${esc(d.a.rotulo)}</div></div><div class="d-x">→</div><div><div class="d-valor sm red">${esc(d.b.valor)}</div><div class="d-rotulo">${esc(d.b.rotulo)}</div></div></div>`;
  if (d.tipo === "troca")
    return `<div class="dado" id="${id}"><div class="d-de" id="${id}-de">${esc(d.de)}</div><div class="d-para" id="${id}-para">${esc(d.para)}</div></div>`;
  return "";
}

const OURO = "#F2CF8B";

/** 1ª frase do 1º bloco (o gancho) e o momento da troca: no meio da pausa depois dela */
export function aberturaDe(b0) {
  const ps = b0.palavras;
  let k = ps.findIndex((p) => /[.!?…]["”»)]*$/.test(p.w));
  if (k < 0 || k === ps.length - 1) k = ps.length - 1;
  const fim = ps[k].e;
  const prox = ps[k + 1]?.s ?? b0.fim + 0.45;
  // entra o jornal no silêncio, antes da próxima palavra (nunca antes de 1,2 s)
  const troca = r2(Math.max(1.2, Math.min(fim + 0.32, prox - 0.08)));
  return { n: k + 1, palavras: ps.slice(0, k + 1), troca, frase: ps.slice(0, k + 1).map((p) => p.w).join(" ") };
}

function aberturaHtml({ ab, T, midia, editoria, lugar, credito }) {
  const dur = r2(T + 0.3);
  const tam = ab.frase.length <= 30 ? 112 : ab.frase.length <= 48 ? 98 : ab.frase.length <= 72 ? 84 : 72;
  const ehVideo = /\.mp4$/i.test(midia);
  const fundo = ehVideo
    ? `<video id="ab-v" class="clip ab-midia" src="${esc(midia)}" muted playsinline data-start="0" data-duration="${dur}" data-track-index="20" style="z-index:30"></video>`
    : `<div id="ab-fundo" class="clip" data-start="0" data-duration="${dur}" data-track-index="20" style="position:absolute;inset:0;overflow:hidden;z-index:30"><img id="ab-img" src="${esc(midia)}" alt=""></div>`;
  const lugarCurto = String(lugar).replace(/ · Sul do ES$/, "");
  const palavras = ab.palavras.map((p, i) => `<span id="aw${i}" class="aw">${esc(p.w)}</span>`).join(" ");
  return `${fundo}
  <div id="ab-clip" class="clip" data-start="0" data-duration="${dur}" data-track-index="21" style="position:absolute;inset:0;z-index:31">
    <div id="ab-txt">
      <div id="ab-sombra"></div>
      <div id="ab-mast">Correio do Itabira</div>
      <div id="ab-tag">${esc(editoria)} · ${esc(lugarCurto)}</div>
      <div id="ab-frase" style="font-size:${tam}px">${palavras}</div>
      <div id="ab-cred">${esc(credito ?? "")}</div>
    </div>
  </div>`;
}

function aberturaTweens(ab, T) {
  // frame 0 já com a frase inteira (vira a capa do reel); a palavra falada fica dourada
  const w = ab.palavras.map((p, i) => `tl.set("#aw${i}", { color: "${OURO}" }, ${r2(p.s)}); tl.set("#aw${i}", { color: "#fff" }, ${r2(Math.max(p.e, p.s + 0.12))});`).join(" ");
  return `${w}
  tl.fromTo("#ab-img", { scale: 1.04 }, { scale: 1.12, duration: ${r2(T + 0.3)}, ease: "none" }, 0);
  tl.to(["#ab-txt", "#ab-v", "#ab-fundo"], { opacity: 0, duration: 0.25, ease: "power1.in" }, ${r2(T - 0.05)});`;
}

/**
 * @param {object} p
 * @param {string} p.titulo manchete (aparece na capa)
 * @param {string} p.editoria
 * @param {string} p.lugar ex.: "Cachoeiro de Itapemirim"
 * @param {{inicio:number, fim:number, palavras:{w:string,s:number,e:number}[], imagem:string, credito:string, dado?:object}[]} p.blocos
 * @param {string} p.pergunta pergunta final (tela de encerramento)
 * @param {string} p.fontes
 * @param {number} p.duracaoVoz
 * @param {boolean} [p.music]
 * @param {string} [p.abertura] imagem ou vídeo em pé (1080x1920) para a abertura; sem ela, usa a do 1º bloco
 */
export function buildNarrada({ titulo, editoria, lugar, blocos, pergunta, fontes, duracaoVoz, music = false, data = new Date(), abertura = null }) {
  const FIM_VOZ = r2(duracaoVoz + 0.35);
  const CTA_DUR = 2.4;
  const TOTAL = r2(FIM_VOZ + CTA_DUR);
  const tituloSize = titulo.length <= 34 ? 64 : titulo.length <= 52 ? 54 : 46;

  // ---- abertura: imagem em tela cheia + a 1ª frase (o gancho) em letra grande; na pausa depois dela, entra o jornal ----
  const ab = aberturaDe(blocos[0]);
  const T = ab.troca;

  // ---- imagens: uma por bloco (repetidas reaproveitam o mesmo arquivo) ----
  const fotos = blocos
    .map((b, i) => {
      const ini = i === 0 ? 0 : b.inicio - 0.15;
      const fim = i === blocos.length - 1 ? FIM_VOZ + 0.5 : blocos[i + 1].inicio - 0.15;
      // vídeo: o próprio <video> é o clipe (sem Ken Burns, o movimento já vem da cena)
      if (/\.mp4$/i.test(b.imagem))
        return `<video id="f${i}" class="clip foto-video" src="${esc(b.imagem)}" muted playsinline data-start="${r2(ini)}" data-duration="${r2(fim - ini + 0.35)}" data-track-index="${10 + (i % 2)}" style="z-index:${3 + (i % 2)}"></video>`;
      return `<div id="f${i}" class="clip foto" data-start="${r2(ini)}" data-duration="${r2(fim - ini + 0.35)}" data-track-index="${10 + (i % 2)}" style="z-index:${3 + (i % 2)}"><img id="fi${i}" src="${esc(b.imagem)}" alt=""></div>`;
    })
    .join("\n    ");

  const creditos = blocos
    .map((b, i) => {
      const ini = i === 0 ? 0 : b.inicio - 0.15;
      const fim = i === blocos.length - 1 ? FIM_VOZ : blocos[i + 1].inicio - 0.15;
      return `<div class="clip credito" data-start="${r2(ini)}" data-duration="${r2(fim - ini)}" data-track-index="12" style="z-index:6">${fontes && b.credito?.includes(fontes) ? `<span>${esc("Foto e fonte: " + fontes)}</span><span></span>` : `<span>${esc(b.credito)}</span><span>${esc(fontes ? `${/ e |,/.test(fontes) ? "Fontes" : "Fonte"}: ${fontes}` : "")}</span>`}</div>`;
    })
    .join("\n  ");

  const dados = blocos
    .map((b, i) =>
      b.dado
        ? `<div class="clip dado-clip" data-start="${r2(b.inicio)}" data-duration="${r2(b.fim - b.inicio + 0.25)}" data-track-index="13" style="z-index:8">${dadoHtml(b.dado, `d${i}`)}</div>`
        : "",
    )
    .join("\n  ");

  // ---- legenda (a 1ª frase já aparece grande na abertura) ----
  let wid = 0;
  const legTweens = [];
  const legendas = blocos
    .map((b, bi) => {
      const telas = trechos(bi === 0 ? b.palavras.slice(ab.n) : b.palavras);
      return telas
        .map((tela, ti) => {
          const ini = tela[0][0].s - 0.12;
          const prox = telas[ti + 1]?.[0]?.[0]?.s ?? (blocos[bi + 1]?.palavras[0]?.s ?? FIM_VOZ + 0.1);
          // a próxima tela entra 0,12 s antes da palavra: esta sai logo antes, para as duas não se sobreporem
          const fim = Math.min(prox - 0.14, ti === telas.length - 1 ? b.fim + 0.2 : prox - 0.14);
          const linhas = tela
            .map(
              (linha) =>
                `<div class="leg-linha">${linha
                  .map((p) => {
                    const id = `w${wid++}`;
                    legTweens.push(`tl.set("#${id}", { opacity: 1, color: "${CARIMBO}" }, ${r2(p.s)}); tl.set("#${id}", { color: "${TINTA}" }, ${r2(Math.max(p.e, p.s + 0.12))});`);
                    return `<span id="${id}" class="w">${esc(p.w)}</span>`;
                  })
                  .join(" ")}</div>`,
            )
            .join("");
          return `<div class="clip legenda" data-start="${r2(Math.max(0, ini))}" data-duration="${r2(Math.max(0.3, fim - Math.max(0, ini)))}" data-track-index="14" style="z-index:9">${linhas}</div>`;
        })
        .join("\n  ");
    })
    .join("\n  ");

  // ---- animação dos dados ----
  const dadoTweens = blocos
    .map((b, i) => {
      if (!b.dado) return "";
      const a = r2(b.inicio + 0.1);
      const base = `tl.fromTo("#d${i}", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, ${a});`;
      if (b.dado.tipo === "lista") {
        const passo = Math.max(0.35, (b.fim - b.inicio - 0.8) / b.dado.itens.length);
        return base + b.dado.itens.map((_, k) => `tl.fromTo("#d${i}-i${k}", { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.3 }, ${r2(a + 0.2 + k * passo)});`).join("");
      }
      if (b.dado.tipo === "troca")
        return base + `tl.fromTo("#d${i}-para", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4 }, ${r2(a + (b.fim - b.inicio) * 0.55)}); tl.to("#d${i}-de", { opacity: 0.45, duration: 0.3 }, ${r2(a + (b.fim - b.inicio) * 0.55)});`;
      return base;
    })
    .join("\n  ");

  const kenBurns = blocos
    .map((b, i) => (/\.mp4$/i.test(b.imagem) ? "" : `tl.fromTo("#fi${i}", { scale: 1.02, xPercent: ${i % 2 ? 1.5 : -1.5} }, { scale: 1.12, xPercent: ${i % 2 ? -1.5 : 1.5}, duration: ${r2(b.fim - b.inicio + 1.2)}, ease: "none" }, ${r2(Math.max(0, b.inicio - 0.15))});`))
    .join("\n  ");
  const trocas = blocos
    .slice(1)
    .map((b, k) => `tl.fromTo("#f${k + 1}", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power1.out" }, ${r2(b.inicio - 0.15)});`)
    .join("\n  ");

  const musicHtml = music
    ? `<audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${TOTAL}" data-track-index="8" data-volume="0.07"></audio>`
    : "";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: "CGotica"; src: url("assets/fonts-correio/UnifrakturMaguntia-Book.ttf"); }
  @font-face { font-family: "CManchete"; src: url("assets/fonts-correio/PlayfairDisplay[wght].ttf"); font-weight: 400 900; }
  @font-face { font-family: "CTexto"; src: url("assets/fonts-correio/LibreCaslonText[wght].ttf"); font-weight: 400 700; }
  @font-face { font-family: "CTexto"; src: url("assets/fonts-correio/LibreCaslonText-Italic[wght].ttf"); font-weight: 400 700; font-style: italic; }
  @font-face { font-family: "CRotulo"; src: url("assets/fonts-correio/OldStandard-Regular.ttf"); font-weight: 400; }
  @font-face { font-family: "CRotulo"; src: url("assets/fonts-correio/OldStandard-Bold.ttf"); font-weight: 700; }
  html, body { margin: 0; background: ${PAPEL}; }
  #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${PAPEL}; color: ${TINTA}; font-family: "CTexto"; }
  #paper-clip, #head-clip, #frame-clip, #cta { position: absolute; inset: 0; }
  #paper { position: absolute; inset: 0; background-color: ${PAPEL}; }
  #grain { position: absolute; inset: 0; background-image: ${TEXTURA}; opacity: .22; mix-blend-mode: multiply; }
  .rot { font-family: "CRotulo"; text-transform: uppercase; letter-spacing: .14em; font-size: 21px; }
  .dim { color: ${TINTA2}; }
  .dupla { height: 13px; border-top: 6px solid ${TINTA}; border-bottom: 1.5px solid ${TINTA}; transform-origin: 50% 50%; }
  .dupla-inv { height: 13px; border-top: 1.5px solid ${TINTA}; border-bottom: 6px solid ${TINTA}; transform-origin: 50% 50%; }
  #head { position: absolute; left: 80px; right: 80px; top: 304px; }
  #head .linha { display: flex; justify-content: space-between; gap: 20px; white-space: nowrap; }
  #mast { font-family: "CGotica"; font-size: 112px; line-height: 1; text-align: center; margin: 14px 0 10px; white-space: nowrap; }
  #track { position: relative; height: 4px; margin-top: 12px; background: ${PAPEL2}; }
  #fill { position: absolute; inset: 0; background: ${TINTA}; transform-origin: 0 50%; }
  #frame { position: absolute; left: 80px; top: 590px; width: 920px; height: 640px; box-sizing: border-box; border: 2px solid ${TINTA}; padding: 10px; background: ${PAPEL}; }
  .foto { position: absolute; left: 92px; top: 602px; width: 896px; height: 616px; overflow: hidden; background: ${PAPEL2}; }
  .foto img { position: absolute; left: -30px; top: -20px; width: 956px; height: 656px; object-fit: cover; filter: sepia(.18) contrast(1.04) saturate(.9); }
  .foto-video { position: absolute; left: 92px; top: 602px; width: 896px; height: 616px; object-fit: cover; background: ${PAPEL2}; }
  .credito { position: absolute; left: 80px; right: 80px; top: 1240px; display: flex; justify-content: space-between; gap: 20px; font: italic 400 21px "CTexto"; color: ${TINTA2}; }
  .credito span:last-child { text-align: right; }
  #capa { position: absolute; left: 112px; right: 112px; top: 1010px; z-index: 7; background: ${PAPEL}; border: 2px solid ${TINTA}; padding: 18px 22px 20px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
  .editoria { background: ${CARIMBO}; color: ${PAPEL}; font: 700 22px "CRotulo"; letter-spacing: .2em; text-transform: uppercase; padding: 8px 16px 6px; }
  #capa-titulo { font-family: "CManchete"; font-weight: 900; font-size: ${tituloSize}px; line-height: 1.04; letter-spacing: -.01em; }
  .dado-clip { position: absolute; inset: 0; }
  .dado { position: absolute; left: 112px; top: 990px; max-width: 780px; background: ${PAPEL}; border: 2px solid ${TINTA}; padding: 16px 26px 18px; box-shadow: 8px 8px 0 ${TINTA}; }
  .d-valor { font-family: "CManchete"; font-weight: 900; font-size: 120px; line-height: .95; letter-spacing: -.02em; }
  .d-valor.sm { font-size: 76px; }
  .d-valor.red { color: ${CARIMBO}; }
  .d-rotulo { font: 700 24px "CRotulo"; letter-spacing: .12em; text-transform: uppercase; margin-top: 8px; }
  .d-item { font-family: "CManchete"; font-weight: 700; font-size: 50px; line-height: 1.25; }
  .d-item::before { content: "— "; color: ${CARIMBO}; }
  .d-comp { display: flex; align-items: center; gap: 26px; }
  .d-x { font-family: "CManchete"; font-size: 64px; color: ${TINTA2}; }
  .d-de { font-family: "CTexto"; font-size: 40px; text-decoration: line-through; text-decoration-color: ${CARIMBO}; text-decoration-thickness: 4px; }
  .d-para { font-family: "CManchete"; font-weight: 900; font-size: 84px; line-height: 1; margin-top: 8px; }
  .legenda { position: absolute; left: 80px; right: 150px; top: 1270px; height: 260px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 6px; }
  .leg-linha { font-family: "CManchete"; font-weight: 800; font-size: 70px; line-height: 1.12; white-space: nowrap; }
  .w { opacity: .55; }
  #cta-in { position: absolute; left: 80px; right: 80px; top: 340px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 26px; }
  #cta-mast { font-family: "CGotica"; font-size: 150px; line-height: .98; }
  #cta-q { font: italic 700 52px/1.18 "CTexto"; max-width: 860px; }
  #cta-follow { font: 700 42px "CRotulo"; letter-spacing: .1em; text-transform: uppercase; color: ${CARIMBO}; }
  .w100 { align-self: stretch; }
  .ab-midia { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; object-fit: cover; }
  #ab-img { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; object-fit: cover; }
  #ab-txt { position: absolute; inset: 0; }
  #ab-sombra { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12,9,6,.62) 0%, rgba(12,9,6,0) 17%, rgba(12,9,6,0) 40%, rgba(12,9,6,.78) 66%, rgba(12,9,6,.86) 100%); }
  #ab-mast { position: absolute; top: 118px; left: 0; right: 0; text-align: center; font-family: "CGotica"; font-size: 66px; color: ${PAPEL}; text-shadow: 0 2px 10px rgba(0,0,0,.45); }
  #ab-tag { position: absolute; top: 212px; left: 50%; transform: translateX(-50%); background: ${CARIMBO}; color: #fff; font: 700 25px "CRotulo"; letter-spacing: .16em; text-transform: uppercase; padding: 9px 18px 7px; white-space: nowrap; }
  #ab-frase { position: absolute; left: 76px; right: 120px; top: 1000px; font-family: "CManchete"; font-weight: 900; line-height: 1.08; color: #fff; text-shadow: 0 4px 18px rgba(0,0,0,.55); }
  #ab-frase .aw { transition: none; }
  #ab-cred { position: absolute; left: 76px; right: 120px; top: 1560px; font: italic 400 23px "CTexto"; color: rgba(246,240,228,.85); }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="30">
  <div id="paper-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="1" style="z-index:1" data-layout-ignore><div id="paper"></div><div id="grain"></div></div>

  <div id="frame-clip" class="clip" data-start="0" data-duration="${r2(FIM_VOZ + 0.5)}" data-track-index="2" style="z-index:2"><div id="frame"></div></div>
    ${fotos}
  ${creditos}

  <div id="head-clip" class="clip" data-start="0" data-duration="${r2(FIM_VOZ + 0.5)}" data-track-index="3" style="z-index:9">
    <div id="head">
      <div class="linha"><span class="rot dim">Ano I · Nº ${String(edicao(data)).padStart(3, "0")}</span><span class="rot dim">${esc(lugar)}</span></div>
      <div class="dupla" style="margin-top:12px"></div>
      <div id="mast">Correio do Itabira</div>
      <div class="dupla-inv"></div>
      <div class="linha" style="margin-top:12px"><span class="rot">${esc(dataDeHoje(data))}</span><span class="rot">Sul do ES</span></div>
      <div id="track"><div id="fill"></div></div>
    </div>
  </div>

  <div id="capa-clip" class="clip" data-start="${T}" data-duration="${r2(Math.max(2.4, blocos[0].fim - T))}" data-track-index="4" style="position:absolute;inset:0;z-index:7">
    <div id="capa"><div class="editoria">${esc(editoria)}</div><div id="capa-titulo">${esc(titulo)}</div></div>
  </div>

  ${dados}

  ${legendas}

  <div id="cta" class="clip" data-start="${FIM_VOZ}" data-duration="${CTA_DUR}" data-track-index="6" style="z-index:10">
    <div id="cta-in">
      <div class="dupla w100" id="cta-d1"></div>
      <div id="cta-gravura">${gravura(500)}</div>
      <div id="cta-mast">Correio<br>do Itabira</div>
      <div class="dupla-inv w100" id="cta-d2"></div>
      <div id="cta-q">${esc(pergunta)}</div>
      <div id="cta-follow">Siga @correiodoitabira</div>
    </div>
  </div>

  <audio id="voz" class="clip" src="assets/narracao.wav" data-start="0" data-duration="${r2(duracaoVoz)}" data-track-index="7" data-volume="1"></audio>
  ${musicHtml}
  ${aberturaHtml({ ab, T, midia: abertura ?? blocos[0].imagem, editoria, lugar, credito: blocos[0].credito })}
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  // capa completa no frame 0 (vira a capa do reel)
  tl.fromTo("#fill", { scaleX: 0 }, { scaleX: 1, duration: ${TOTAL}, ease: "none" }, 0);
  tl.fromTo("#capa", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, ${T});
  tl.to("#capa", { opacity: 0, y: 20, duration: 0.3, ease: "power1.in" }, ${r2(T + Math.max(2.4, blocos[0].fim - T) - 0.3)});
  ${aberturaTweens(ab, T)}
  ${kenBurns}
  ${trocas}
  ${dadoTweens}
  ${legTweens.join("\n  ")}
  // encerramento
  tl.to("#head", { opacity: 0, duration: 0.35 }, ${r2(FIM_VOZ - 0.1)});
  tl.to("#frame", { opacity: 0, duration: 0.35 }, ${r2(FIM_VOZ - 0.1)});
  tl.fromTo("#cta-d1", { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: "power2.out" }, ${r2(FIM_VOZ + 0.05)});
  tl.fromTo("#cta-gravura", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.35 }, ${r2(FIM_VOZ + 0.1)});
  tl.fromTo("#cta-mast", { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, duration: 0.35 }, ${r2(FIM_VOZ + 0.2)});
  tl.fromTo("#cta-d2", { scaleX: 0 }, { scaleX: 1, duration: 0.3 }, ${r2(FIM_VOZ + 0.3)});
  tl.fromTo("#cta-q", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.35 }, ${r2(FIM_VOZ + 0.4)});
  tl.fromTo("#cta-follow", { opacity: 0 }, { opacity: 1, duration: 0.3 }, ${r2(FIM_VOZ + 0.55)});
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
</body>
</html>`;
  return { html, duration: TOTAL };
}
