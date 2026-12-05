// Composição HyperFrames do reel NARRADO do moqueca.news.
// Visual da marca (azul-noite, turquesa e rosa, Source Serif + Inter), voz desde o primeiro segundo,
// capa com a manchete no frame 0 (vira a capa do reel), legenda palavra por palavra (a palavra falada fica rosa)
// e quadros de dados sobre a foto. Encerra com o pedido para seguir @moqueca.es.
//
// Zonas cobertas pelo Instagram (px do vídeo 1080×1920): topo até ~300; faixa direita (x > ~920) de y 1200 a 1870;
// base a partir de ~1690. Tudo que precisa ser lido fica entre y 320 e 1650, com margem direita de 150 px embaixo.

const INK = "#0b1f2a";
const TURQ = "#40c3d6";
const ROSA = "#ec3f97";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const r2 = (n) => Math.round(n * 100) / 100;

const monograma = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 96 96">
  <circle cx="48" cy="48" r="48" fill="${TURQ}"/>
  <path d="M34 24c0-4 3-6 5-6M48 21c0-4.5 3-6.5 5-6.5M62 24c0-4 3-6 5-6" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <text x="48" y="68" text-anchor="middle" font-family="MSerif" font-weight="700" font-size="54" fill="${INK}">m</text>
  <circle cx="72" cy="66" r="6" fill="${ROSA}"/>
</svg>`;

/** Divide as palavras em telas de legenda: linhas de até ~22 caracteres, 2 linhas por tela */
function trechos(palavras) {
  const linhas = [];
  let cur = [];
  let len = 0;
  for (const p of palavras) {
    const l = p.w.length + 1;
    if (cur.length && (len + l > 20 || (/[.,;:?!]$/.test(cur[cur.length - 1].w) && len > 10))) {
      linhas.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(p);
    len += l;
  }
  if (cur.length) linhas.push(cur);
  const telas = [];
  for (let i = 0; i < linhas.length; i += 2) telas.push(linhas.slice(i, i + 2));
  return telas;
}

function dadoHtml(d, id) {
  if (!d) return "";
  if (d.tipo === "numero")
    return `<div class="dado" id="${id}"><div class="d-valor">${esc(d.valor)}</div><div class="d-rotulo">${esc(d.rotulo)}</div></div>`;
  if (d.tipo === "lista")
    return `<div class="dado d-lista" id="${id}">${d.itens.map((x, i) => `<div class="d-item" id="${id}-i${i}">${esc(x)}</div>`).join("")}</div>`;
  if (d.tipo === "comparacao")
    return `<div class="dado d-comp" id="${id}"><div><div class="d-valor sm">${esc(d.a.valor)}</div><div class="d-rotulo">${esc(d.a.rotulo)}</div></div><div class="d-x">→</div><div><div class="d-valor sm rosa">${esc(d.b.valor)}</div><div class="d-rotulo">${esc(d.b.rotulo)}</div></div></div>`;
  if (d.tipo === "troca")
    return `<div class="dado" id="${id}"><div class="d-de" id="${id}-de">${esc(d.de)}</div><div class="d-para" id="${id}-para">${esc(d.para)}</div></div>`;
  return "";
}

/**
 * @param {object} p
 * @param {string} p.titulo manchete (capa, frame 0)
 * @param {string} p.editoria
 * @param {string} p.lugar ex.: "Vila Velha"
 * @param {{inicio:number, fim:number, palavras:{w:string,s:number,e:number}[], imagem:string, credito:string, dado?:object}[]} p.blocos
 * @param {string} p.pergunta pergunta da tela final
 * @param {string} p.fontes
 * @param {number} p.duracaoVoz
 * @param {boolean} [p.music]
 */
export function buildNarradaMoqueca({ titulo, editoria, lugar, blocos, pergunta, fontes, duracaoVoz, music = false }) {
  const FIM_VOZ = r2(duracaoVoz + 0.35);
  const CTA_DUR = 3.4;
  const TOTAL = r2(FIM_VOZ + CTA_DUR);
  const tituloSize = titulo.length <= 30 ? 96 : titulo.length <= 46 ? 80 : 68;

  // capa (gancho): fica até o fim da 1ª frase falada (entre 1,6 s e o fim do 1º bloco)
  const b0 = blocos[0];
  const fimFrase = b0.palavras.find((p) => /[.!?]$/.test(p.w))?.e ?? b0.fim;
  const CAPA_FIM = r2(Math.min(b0.fim + 0.1, Math.max(1.6, fimFrase + 0.15)));

  const fotos = blocos
    .map((b, i) => {
      const ini = i === 0 ? 0 : b.inicio - 0.15;
      const fim = i === blocos.length - 1 ? FIM_VOZ + 0.5 : blocos[i + 1].inicio - 0.15;
      return `<div id="f${i}" class="clip foto" data-start="${r2(ini)}" data-duration="${r2(fim - ini + 0.35)}" data-track-index="${10 + (i % 2)}" style="z-index:${3 + (i % 2)}"><img id="fi${i}" src="${esc(b.imagem)}" alt=""></div>`;
    })
    .join("\n  ");

  const creditos = blocos
    .map((b, i) => {
      const ini = i === 0 ? 0 : b.inicio - 0.15;
      const fim = i === blocos.length - 1 ? FIM_VOZ : blocos[i + 1].inicio - 0.15;
      const txt = [b.credito, fontes && !b.credito?.includes(fontes) ? `${/ e |,/.test(fontes) ? "Fontes" : "Fonte"}: ${fontes}` : ""].filter(Boolean).join(" · ");
      return txt ? `<div class="clip credito-clip" data-start="${r2(ini)}" data-duration="${r2(fim - ini)}" data-track-index="12" style="z-index:6"><div class="credito">${esc(txt)}</div></div>` : "";
    })
    .join("\n  ");

  const dados = blocos
    .map((b, i) =>
      b.dado
        ? `<div class="clip dado-clip" data-start="${r2(b.inicio)}" data-duration="${r2(b.fim - b.inicio + 0.25)}" data-track-index="13" style="z-index:8">${dadoHtml(b.dado, `d${i}`)}</div>`
        : "",
    )
    .join("\n  ");

  // ---- legenda (a 1ª frase já está na capa) ----
  let wid = 0;
  const legTweens = [];
  const legendas = blocos
    .map((b, bi) => {
      const palavras = bi === 0 ? b.palavras.filter((p) => p.s >= CAPA_FIM - 0.05) : b.palavras;
      if (!palavras.length) return "";
      const telas = trechos(palavras);
      return telas
        .map((tela, ti) => {
          const ini = Math.max(bi === 0 ? CAPA_FIM : 0, tela[0][0].s - 0.12);
          const prox = telas[ti + 1]?.[0]?.[0]?.s ?? blocos[bi + 1]?.palavras[0]?.s ?? FIM_VOZ + 0.1;
          const fim = prox - 0.14;
          const linhas = tela
            .map(
              (linha) =>
                `<div class="leg-linha">${linha
                  .map((p) => {
                    const id = `w${wid++}`;
                    legTweens.push(`tl.set("#${id}", { opacity: 1, color: "${ROSA}" }, ${r2(p.s)}); tl.set("#${id}", { color: "#ffffff" }, ${r2(Math.max(p.e, p.s + 0.12))});`);
                    return `<span id="${id}" class="w">${esc(p.w)}</span>`;
                  })
                  .join(" ")}</div>`,
            )
            .join("");
          return `<div class="clip legenda" data-start="${r2(ini)}" data-duration="${r2(Math.max(0.3, fim - ini))}" data-track-index="14" style="z-index:9">${linhas}</div>`;
        })
        .join("\n  ");
    })
    .join("\n  ");

  const dadoTweens = blocos
    .map((b, i) => {
      if (!b.dado) return "";
      const a = r2(b.inicio + 0.1);
      const base = `tl.fromTo("#d${i}", { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.7)" }, ${a});`;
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
    .map((b, i) => `tl.fromTo("#fi${i}", { scale: 1.03, xPercent: ${i % 2 ? 1.5 : -1.5} }, { scale: 1.14, xPercent: ${i % 2 ? -1.5 : 1.5}, duration: ${r2(b.fim - b.inicio + 1.2)}, ease: "none" }, ${r2(Math.max(0, b.inicio - 0.15))});`)
    .join("\n  ");
  const trocas = blocos
    .slice(1)
    .map((b, k) => `tl.fromTo("#f${k + 1}", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power1.out" }, ${r2(b.inicio - 0.15)});`)
    .join("\n  ");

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
  #bg-clip, #head-clip, #wave-clip, #cta { position: absolute; inset: 0; }
  #blur { position: absolute; inset: 0; width: 1080px; height: 1920px; object-fit: cover; }
  #shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(11,31,42,.55) 0%, rgba(11,31,42,.25) 35%, rgba(11,31,42,.82) 62%, ${INK} 100%); }
  #head { position: absolute; left: 70px; right: 70px; top: 318px; display: flex; align-items: center; gap: 16px; }
  #head .word { font: 800 38px "MSans"; letter-spacing: -0.5px; }
  #head .lugar { margin-left: auto; font: 800 24px "MSans"; letter-spacing: 2px; text-transform: uppercase; color: ${INK}; background: ${TURQ}; padding: 8px 16px; border-radius: 8px; white-space: nowrap; max-width: 520px; overflow: hidden; text-overflow: ellipsis; }
  #track { position: absolute; left: 70px; right: 70px; top: 400px; height: 6px; border-radius: 6px; background: rgba(255,255,255,.18); overflow: hidden; }
  #fill { position: absolute; inset: 0; background: ${ROSA}; transform-origin: 0 50%; }
  .foto { position: absolute; left: 0; top: 432px; width: 1080px; height: 720px; overflow: hidden; background: #12324a; box-shadow: 0 30px 80px rgba(0,0,0,.45); }
  .foto img { position: absolute; left: -60px; top: -40px; width: 1200px; height: 800px; object-fit: cover; }
  .credito-clip { position: absolute; inset: 0; }
  .credito { position: absolute; right: 24px; top: 1108px; max-width: 880px; font: 700 21px "MSans"; color: #fff; background: rgba(11,31,42,.66); padding: 6px 12px; border-radius: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #capa { position: absolute; left: 70px; right: 150px; top: 1190px; display: flex; flex-direction: column; align-items: flex-start; gap: 20px; }
  .editoria { font: 800 26px "MSans"; letter-spacing: 3px; text-transform: uppercase; color: #fff; background: ${ROSA}; padding: 10px 18px; border-radius: 10px; }
  #capa-titulo { font: 800 ${tituloSize}px/1.06 "MSerif"; letter-spacing: -1px; text-shadow: 0 4px 24px rgba(0,0,0,.35); }
  .dado-clip { position: absolute; inset: 0; }
  .dado { position: absolute; left: 60px; top: 860px; max-width: 800px; background: ${INK}; border-left: 12px solid ${TURQ}; border-radius: 14px; padding: 16px 28px 20px; box-shadow: 0 20px 50px rgba(0,0,0,.45); transform-origin: 0 100%; }
  .d-valor { font: 800 118px/1 "MSans"; letter-spacing: -3px; color: ${TURQ}; }
  .d-valor.sm { font-size: 74px; }
  .d-valor.rosa { color: ${ROSA}; }
  .d-rotulo { font: 800 28px "MSans"; letter-spacing: 1px; text-transform: uppercase; margin-top: 6px; }
  .d-lista { top: 800px; }
  .d-item { font: 800 48px/1.3 "MSerif"; }
  .d-item::before { content: "● "; color: ${ROSA}; font-size: 30px; vertical-align: 8px; }
  .d-comp { display: flex; align-items: center; gap: 26px; }
  .d-x { font: 800 60px "MSans"; color: rgba(255,255,255,.6); }
  .d-de { font: 700 40px "MSerif"; text-decoration: line-through; text-decoration-color: ${ROSA}; text-decoration-thickness: 4px; }
  .d-para { font: 800 80px/1 "MSerif"; margin-top: 8px; color: ${TURQ}; }
  .legenda { position: absolute; left: 60px; right: 150px; top: 1200px; height: 430px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 4px; }
  .leg-linha { font: 800 80px/1.12 "MSans"; letter-spacing: -1px; white-space: nowrap; text-shadow: 0 4px 18px rgba(0,0,0,.4); }
  .w { opacity: .32; }
  #wave { position: absolute; left: 0; bottom: 0; width: 1080px; height: 110px; }
  #cta-bg { position: absolute; inset: 0; background: radial-gradient(120% 70% at 50% 35%, #12324a 0%, ${INK} 70%); }
  #cta-in { position: absolute; left: 90px; right: 90px; top: 440px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 38px; }
  #cta-q { font: 800 64px/1.12 "MSerif"; letter-spacing: -0.5px; }
  #cta-pill { font: 800 50px "MSans"; color: ${INK}; background: ${TURQ}; padding: 26px 52px; border-radius: 80px; }
  #cta-sub { font: 800 34px/1.3 "MSans"; color: ${ROSA}; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="30">
  <div id="bg-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="1" style="z-index:1" data-layout-ignore><img id="blur" src="assets/blur.jpg" alt=""><div id="shade"></div></div>

  ${fotos}
  ${creditos}

  <div id="head-clip" class="clip" data-start="0" data-duration="${r2(FIM_VOZ + 0.4)}" data-track-index="3" style="z-index:9">
    <div id="head">${monograma(64)}<div class="word">moqueca.news</div><div class="lugar">${esc(lugar)}</div></div>
    <div id="track"><div id="fill"></div></div>
  </div>

  <div id="capa-clip" class="clip" data-start="0" data-duration="${CAPA_FIM}" data-track-index="4" style="position:absolute;inset:0;z-index:7">
    <div id="capa"><div class="editoria" id="capa-ed">${esc(editoria)}</div><div id="capa-titulo">${esc(titulo)}</div></div>
  </div>

  ${dados}

  ${legendas}

  <div id="wave-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="5" style="z-index:5" data-layout-ignore>
    <svg id="wave" viewBox="0 0 400 40" preserveAspectRatio="none"><path d="M0 20 Q50 5 100 20 T200 20 T300 20 T400 20 V40 H0Z" fill="${ROSA}"/></svg>
  </div>

  <div id="cta" class="clip" data-start="${FIM_VOZ}" data-duration="${CTA_DUR}" data-track-index="6" style="z-index:10">
    <div id="cta-bg"></div>
    <div id="cta-in">
      <div id="cta-logo">${monograma(200)}</div>
      <div id="cta-q">${esc(pergunta)}</div>
      <div id="cta-pill">Siga @moqueca.es</div>
      <div id="cta-sub">O que acontece no ES,<br>antes de todo mundo</div>
    </div>
  </div>

  <audio id="voz" class="clip" src="assets/narracao.wav" data-start="0" data-duration="${r2(duracaoVoz)}" data-track-index="7" data-volume="1"></audio>
  ${musicHtml}
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  // frame 0 já é a capa completa (manchete legível na grade do perfil)
  tl.fromTo("#fill", { scaleX: 0 }, { scaleX: 1, duration: ${TOTAL}, ease: "none" }, 0);
  tl.fromTo("#capa-titulo", { scale: 1.04 }, { scale: 1, duration: 0.6, ease: "power2.out", transformOrigin: "0 50%" }, 0);
  tl.to("#capa", { opacity: 0, y: -16, duration: 0.2, ease: "power1.in" }, ${r2(CAPA_FIM - 0.2)});
  ${kenBurns}
  ${trocas}
  ${dadoTweens}
  ${legTweens.join("\n  ")}
  tl.fromTo("#cta-bg", { opacity: 0 }, { opacity: 1, duration: 0.3 }, ${FIM_VOZ});
  tl.fromTo("#cta-logo", { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.8)" }, ${r2(FIM_VOZ + 0.15)});
  tl.fromTo("#cta-q", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.4 }, ${r2(FIM_VOZ + 0.35)});
  tl.fromTo("#cta-pill", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.6)" }, ${r2(FIM_VOZ + 0.6)});
  tl.fromTo("#cta-sub", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${r2(FIM_VOZ + 0.85)});
  tl.to("#cta-pill", { scale: 1.06, duration: 0.35, yoyo: true, repeat: 3, ease: "sine.inOut" }, ${r2(FIM_VOZ + 1.2)});
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
</body>
</html>`;
  return { html, duration: TOTAL };
}
