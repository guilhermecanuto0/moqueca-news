// Composição HyperFrames do reel NARRADO do Vargem Alta Agora (@vargemaltaagora).
// Mesmo formato de retenção do moqueca (foto em tela cheia, cortes, gancho no topo, legenda palavra por palavra),
// com a identidade do Vargem Alta Agora: verde-serra, manchete em serifa, ponto vermelho do "agora".
// Manual da marca: vargem-alta-agora/manual.html (fora do repositório).
// Medição: com a foto numa faixa de 720 px e nada se mexendo, o tempo médio era 3 s. Agora:
// - foto em TELA CHEIA, com um corte a cada ~2,2 s (3 recortes de cada foto) e zoom de entrada em cada corte;
// - GANCHO curto em caixa alta, fundo amarelo, no topo, desde o frame 0 (vira a capa na grade do perfil);
// - legenda de uma linha por vez, grande, com contorno; a palavra falada fica amarela;
// - fim curto (1,6 s) com a pergunta e "Siga @moqueca.es" sobre a última foto (sem tela de logo).
//
// Zonas cobertas pelo Instagram (px do vídeo 1080×1920): topo até ~300; faixa direita (x > ~920) de y 1200 a 1870;
// base a partir de ~1690. Texto entre y 320 e 1670, com margem direita de 150 px na metade de baixo.

const INK = "#0F3B33"; // verde-serra
const TURQ = "#CFE3D6"; // musgo
const ROSA = "#E8432A"; // vermelho do "agora"
const AMARELO = "#8FE3B4"; // palavra falada e números (verde-claro)
const PAPEL = "#F6F4EF";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const r2 = (n) => Math.round(n * 100) / 100;

/** Legenda: uma linha por tela, até ~16 caracteres (troca rápido, lê de relance) */
function trechos(palavras) {
  const linhas = [];
  let cur = [];
  let len = 0;
  for (const p of palavras) {
    const l = p.w.length + 1;
    if (cur.length && (len + l > 17 || (/[.,;:?!]$/.test(cur[cur.length - 1].w) && len > 8))) {
      linhas.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(p);
    len += l;
  }
  if (cur.length) linhas.push(cur);
  return linhas;
}

function dadoHtml(d, id) {
  if (!d) return "";
  if (d.tipo === "numero")
    return `<div class="dado" id="${id}"><div class="d-valor">${esc(d.valor)}</div><div class="d-rotulo">${esc(d.rotulo)}</div></div>`;
  if (d.tipo === "lista")
    return `<div class="dado" id="${id}">${d.itens.map((x, i) => `<div class="d-item" id="${id}-i${i}">${esc(x)}</div>`).join("")}</div>`;
  if (d.tipo === "comparacao")
    return `<div class="dado d-comp" id="${id}"><div><div class="d-valor sm">${esc(d.a.valor)}</div><div class="d-rotulo">${esc(d.a.rotulo)}</div></div><div class="d-x">→</div><div><div class="d-valor sm">${esc(d.b.valor)}</div><div class="d-rotulo">${esc(d.b.rotulo)}</div></div></div>`;
  if (d.tipo === "troca")
    return `<div class="dado" id="${id}"><div class="d-de" id="${id}-de">${esc(d.de)}</div><div class="d-para" id="${id}-para">${esc(d.para)}</div></div>`;
  return "";
}

/**
 * @param {object} p
 * @param {string} p.gancho 3 a 6 palavras (topo, desde o frame 0)
 * @param {string} p.editoria
 * @param {string} p.lugar
 * @param {{inicio:number, fim:number, palavras:{w:string,s:number,e:number}[], imagens:string[], credito:string, dado?:object}[]} p.blocos
 * @param {string} p.pergunta
 * @param {string} p.fontes
 * @param {number} p.duracaoVoz
 * @param {boolean} [p.music]
 */
export function buildNarradaVargem({ gancho, editoria, lugar, blocos, pergunta, fontes, duracaoVoz, music = false }) {
  const FIM_VOZ = r2(duracaoVoz + 0.25);
  const CTA_DUR = 1.6;
  const TOTAL = r2(FIM_VOZ + CTA_DUR);
  const G = String(gancho);
  const ganchoSize = G.length <= 22 ? 108 : G.length <= 34 ? 92 : G.length <= 48 ? 78 : 66;

  // ---- cortes: o 1º em 1,2 s, depois a cada 2,2 s, até o fim; cada corte usa o próximo recorte da foto do bloco ----
  const inicios = [0];
  for (let t = 1.2; t < TOTAL - 0.6; t += 2.2) inicios.push(r2(t));
  const blocoEm = (t) => {
    let b = 0;
    for (let i = 0; i < blocos.length; i++) if (blocos[i].inicio - 0.15 <= t) b = i;
    return b;
  };
  const usados = new Map();
  const cortes = inicios.map((t, k) => {
    const b = blocoEm(t);
    const n = usados.get(b) ?? 0;
    usados.set(b, n + 1);
    const imgs = blocos[b].imagens;
    const fim = inicios[k + 1] ?? TOTAL;
    return { k, t, dur: r2(fim - t + 0.04), img: imgs[n % imgs.length], b };
  });
  const fotos = cortes
    .map((c) => `<div id="c${c.k}" class="clip foto" data-start="${c.t}" data-duration="${c.dur}" data-track-index="${10 + (c.k % 2)}" style="z-index:${2 + (c.k % 2)}"><img id="ci${c.k}" src="${esc(c.img)}" alt=""></div>`)
    .join("\n  ");
  const fotoTweens = cortes
    .map((c) => {
      const zoom = c.k === 0 ? 1.0 : 1.14;
      const soco = c.k === 0 ? "" : `tl.fromTo("#ci${c.k}", { scale: ${zoom} }, { scale: 1, duration: 0.35, ease: "power3.out" }, ${c.t});`;
      return `${soco} tl.to("#ci${c.k}", { scale: 1.07, duration: ${r2(Math.max(0.3, c.dur - 0.35))}, ease: "none" }, ${r2(c.t + (c.k === 0 ? 0 : 0.35))});`;
    })
    .join("\n  ");

  // crédito da foto do bloco em cena
  const creditos = blocos
    .map((b, i) => {
      const ini = i === 0 ? 0 : b.inicio - 0.15;
      const fim = i === blocos.length - 1 ? TOTAL : blocos[i + 1].inicio - 0.15;
      const txt = [b.credito, fontes && !b.credito?.includes(fontes) ? `${/ e |,/.test(fontes) ? "Fontes" : "Fonte"}: ${fontes}` : ""].filter(Boolean).join(" · ");
      return txt ? `<div class="clip cred-clip" data-start="${r2(ini)}" data-duration="${r2(fim - ini)}" data-track-index="12" style="z-index:6"><div class="credito">${esc(txt)}</div></div>` : "";
    })
    .join("\n  ");

  const dados = blocos
    .map((b, i) =>
      b.dado
        ? `<div class="clip dado-clip" data-start="${r2(b.inicio)}" data-duration="${r2(Math.min(b.fim, FIM_VOZ) - b.inicio + 0.2)}" data-track-index="13" style="z-index:8">${dadoHtml(b.dado, `d${i}`)}</div>`
        : "",
    )
    .join("\n  ");
  const dadoTweens = blocos
    .map((b, i) => {
      if (!b.dado) return "";
      const a = r2(b.inicio + (i === 0 ? 0.6 : 0.1));
      const base = `tl.fromTo("#d${i}", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.8)" }, ${a});`;
      if (b.dado.tipo === "lista") {
        const passo = Math.max(0.3, (b.fim - b.inicio - 0.8) / b.dado.itens.length);
        return base + b.dado.itens.map((_, k) => `tl.fromTo("#d${i}-i${k}", { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.25 }, ${r2(a + 0.15 + k * passo)});`).join("");
      }
      if (b.dado.tipo === "troca")
        return base + `tl.fromTo("#d${i}-para", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, ${r2(a + (b.fim - b.inicio) * 0.5)}); tl.to("#d${i}-de", { opacity: 0.45, duration: 0.3 }, ${r2(a + (b.fim - b.inicio) * 0.5)});`;
      return base;
    })
    .join("\n  ");

  // ---- legenda: uma linha por vez ----
  let wid = 0;
  const legTweens = [];
  const todas = blocos.flatMap((b) => b.palavras);
  const linhas = blocos.flatMap((b) => trechos(b.palavras));
  const legendas = linhas
    .map((linha, li) => {
      const ini = Math.max(0, linha[0].s - 0.08);
      const prox = linhas[li + 1]?.[0]?.s ?? FIM_VOZ;
      const fim = Math.min(prox - 0.06, linha[linha.length - 1].e + 0.9);
      const spans = linha
        .map((p) => {
          const id = `w${wid++}`;
          legTweens.push(`tl.set("#${id}", { color: "${AMARELO}" }, ${r2(p.s)}); tl.set("#${id}", { color: "#ffffff" }, ${r2(Math.max(p.e, p.s + 0.1))});`);
          return `<span id="${id}">${esc(p.w)}</span>`;
        })
        .join(" ");
      return `<div class="clip legenda" data-start="${r2(ini)}" data-duration="${r2(Math.max(0.25, fim - ini))}" data-track-index="14" style="z-index:9"><div class="leg-linha">${spans}</div></div>`;
    })
    .join("\n  ");
  void todas;

  const musicHtml = music
    ? `<audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${TOTAL}" data-track-index="8" data-volume="0.07"></audio>`
    : "";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: "MSerif"; src: url("assets/fonts/SourceSerif4-Bold.ttf"); font-weight: 700; }
  @font-face { font-family: "MSerif"; src: url("assets/fonts/SourceSerif4-ExtraBold.ttf"); font-weight: 800; }
  @font-face { font-family: "MSans"; src: url("assets/fonts/Inter-Bold.ttf"); font-weight: 700; }
  @font-face { font-family: "MSans"; src: url("assets/fonts/Inter-ExtraBold.ttf"); font-weight: 800; }
  html, body { margin: 0; background: ${INK}; }
  #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${INK}; color: #fff; font-family: "MSans"; }
  .foto { position: absolute; inset: 0; overflow: hidden; background: ${INK}; }
  .foto img { position: absolute; inset: 0; width: 1080px; height: 1920px; object-fit: cover; transform-origin: 50% 45%; }
  #shade-clip, #topo-clip, #marca-clip, #fim { position: absolute; inset: 0; }
  #shade { position: absolute; inset: 0; background:
    linear-gradient(180deg, rgba(0,0,0,.62) 0%, rgba(0,0,0,.35) 30%, rgba(0,0,0,0) 42%, rgba(0,0,0,0) 56%, rgba(0,0,0,.55) 66%, rgba(0,0,0,.8) 100%); }
  #topo { position: absolute; left: 60px; right: 70px; top: 330px; display: flex; flex-direction: column; align-items: flex-start; gap: 18px; }
  #gancho { font: 800 ${ganchoSize}px/1.12 "MSerif"; letter-spacing: -.5px; color: #fff; }
  #gancho span { background: ${INK}; padding: 4px 18px 8px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  #lugar { font: 800 26px "MSans"; letter-spacing: 3px; text-transform: uppercase; color: ${INK}; background: ${TURQ}; border-radius: 6px; padding: 10px 18px 8px; }
  .cred-clip { position: absolute; inset: 0; }
  .credito { position: absolute; left: 60px; right: 160px; top: 1655px; font: 700 20px "MSans"; color: rgba(255,255,255,.82); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 4px rgba(0,0,0,.8); }
  #marca { position: absolute; left: 60px; top: 1585px; display: flex; align-items: center; gap: 14px; font: 800 30px "MSans"; letter-spacing: 2px; text-shadow: 0 2px 8px rgba(0,0,0,.6); }
  #marca .ponto { width: 20px; height: 20px; border-radius: 50%; background: ${ROSA}; }
  #marca .ag { color: ${TURQ}; font-weight: 700; }
  .dado-clip { position: absolute; inset: 0; }
  .dado { position: absolute; left: 60px; top: 800px; max-width: 820px; background: ${INK}; border-left: 12px solid ${TURQ}; border-radius: 12px; padding: 14px 28px 18px; box-shadow: 0 20px 50px rgba(0,0,0,.5); transform-origin: 0 50%; }
  .d-valor { font: 800 124px/1 "MSans"; letter-spacing: -3px; color: ${AMARELO}; }
  .d-valor.sm { font-size: 76px; }
  .d-rotulo { font: 800 28px "MSans"; letter-spacing: 1px; text-transform: uppercase; margin-top: 6px; }
  .d-item { font: 800 50px/1.3 "MSans"; }
  .d-item::before { content: "■ "; color: ${AMARELO}; font-size: 34px; vertical-align: 6px; }
  .d-comp { display: flex; align-items: center; gap: 26px; }
  .d-x { font: 800 60px "MSans"; color: rgba(255,255,255,.6); }
  .d-de { font: 700 42px "MSans"; text-decoration: line-through; text-decoration-color: ${ROSA}; text-decoration-thickness: 5px; }
  .d-para { font: 800 82px/1 "MSans"; margin-top: 8px; color: ${AMARELO}; }
  .legenda { position: absolute; left: 50px; right: 150px; top: 1200px; height: 320px; display: flex; align-items: center; justify-content: center; text-align: center; }
  .leg-linha { font: 800 80px/1.1 "MSans"; letter-spacing: -1px; white-space: nowrap; color: #fff; -webkit-text-stroke: 4px #000; paint-order: stroke fill; text-shadow: 0 6px 18px rgba(0,0,0,.55); }
  #fim-bg { position: absolute; inset: 0; background: rgba(15,59,51,.9); }
  #fim-in { position: absolute; left: 80px; right: 80px; top: 620px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 40px; }
  #fim-q { font: 800 68px/1.15 "MSerif"; }
  #fim-marca { font: 800 40px "MSans"; letter-spacing: 4px; display: flex; align-items: center; gap: 14px; }
  #fim-marca .ponto { width: 24px; height: 24px; border-radius: 50%; background: ${ROSA}; }
  #fim-marca .ag { color: ${TURQ}; font-weight: 700; }
  #fim-pill { font: 800 50px "MSans"; color: ${INK}; background: ${PAPEL}; padding: 24px 50px; border-radius: 80px; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="30">
  ${fotos}

  <div id="shade-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="2" style="z-index:4" data-layout-ignore><div id="shade"></div></div>
  ${creditos}

  <div id="topo-clip" class="clip" data-start="0" data-duration="${FIM_VOZ}" data-track-index="3" style="z-index:9">
    <div id="topo"><div id="gancho"><span>${esc(G)}</span></div><div id="lugar">${esc(lugar)}${editoria ? ` · ${esc(editoria)}` : ""}</div></div>
  </div>

  <div id="marca-clip" class="clip" data-start="0" data-duration="${FIM_VOZ}" data-track-index="4" style="z-index:7">
    <div id="marca"><span class="ponto"></span><span>VARGEM ALTA</span><span class="ag">AGORA</span></div>
  </div>

  ${dados}

  ${legendas}

  <div id="fim" class="clip" data-start="${FIM_VOZ}" data-duration="${CTA_DUR}" data-track-index="6" style="z-index:10">
    <div id="fim-bg"></div>
    <div id="fim-in">
      <div id="fim-marca"><span class="ponto"></span><span>VARGEM ALTA</span><span class="ag">AGORA</span></div>
      <div id="fim-q">${esc(pergunta)}</div>
      <div id="fim-pill">Siga @vargemaltaagora</div>
    </div>
  </div>

  <audio id="voz" class="clip" src="assets/narracao.wav" data-start="0" data-duration="${r2(duracaoVoz)}" data-track-index="7" data-volume="1"></audio>
  ${musicHtml}
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  // frame 0 já é a capa completa: gancho no topo sobre a foto
  ${fotoTweens}
  tl.fromTo("#gancho", { scale: 1.05 }, { scale: 1, duration: 0.4, ease: "power2.out", transformOrigin: "0 0" }, 0);
  ${dadoTweens}
  ${legTweens.join("\n  ")}
  tl.fromTo("#fim-bg", { opacity: 0 }, { opacity: 1, duration: 0.2 }, ${FIM_VOZ});
  tl.fromTo("#fim-q", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.25 }, ${r2(FIM_VOZ + 0.05)});
  tl.fromTo("#fim-pill", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.6)" }, ${r2(FIM_VOZ + 0.2)});
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
</body>
</html>`;
  return { html, duration: TOTAL };
}
