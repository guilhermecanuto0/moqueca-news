// Composição HyperFrames do reel do Correio do Itabira: jornal impresso clássico.
// Papel envelhecido, tinta preta, cabeçalho gótico entre fios duplos, foto P&B, vermelho só nas editorias.
// Mesma entrada e saída de composicao.mjs ({ script, category, credit, music } -> { html, duration }).
export const PAPEL = "#EFE7D6";
export const PAPEL2 = "#E4D9C2";
export const TINTA = "#1B1713";
export const TINTA2 = "#4A4239";
export const CARIMBO = "#9E2A1F";

// Lançamento do perfil: edição nº 1
const LANCAMENTO = Date.UTC(2026, 10, 29);

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const byLen = (text, steps) => {
  for (const [max, size] of steps) if (text.length <= max) return size;
  return steps[steps.length - 1][1];
};

const readTime = (text) => Math.min(6.2, Math.max(3.6, 1.1 + text.split(/\s+/).length * 0.3));
const r2 = (n) => Math.round(n * 100) / 100;

/** Data de hoje em Brasília, por extenso: "Domingo, 29 de novembro de 2026" */
export function dataDeHoje(now = new Date()) {
  const s = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(now);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function edicao(now = new Date()) {
  const hoje = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now) + "T00:00:00Z");
  return Math.max(1, Math.floor((hoje.getTime() - LANCAMENTO) / 86400e3) + 1);
}

// Gravura do Pico do Itabira (a mesma do manual da marca)
export const gravura = (w) => `
<svg width="${w}" height="${Math.round((w * 400) / 600)}" viewBox="0 0 600 400">
  <defs>
    <pattern id="hach" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="3.2" fill="${TINTA}"/></pattern>
    <pattern id="hachF" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="1.4" fill="${TINTA}"/></pattern>
    <pattern id="hachD" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="9" height="2" fill="${TINTA}"/></pattern>
  </defs>
  <rect width="600" height="400" fill="url(#hachF)" opacity=".28"/>
  <circle cx="455" cy="95" r="44" fill="${PAPEL}" stroke="${TINTA}" stroke-width="3"/>
  <path d="M0 300 C70 250 120 262 170 280 C200 240 240 232 268 250 L268 400 L0 400Z" fill="${PAPEL}"/>
  <path d="M0 300 C70 250 120 262 170 280 C200 240 240 232 268 250 L268 400 L0 400Z" fill="url(#hachD)" opacity=".55"/>
  <path d="M330 270 C400 238 470 236 540 258 C570 266 590 270 600 272 L600 400 L330 400Z" fill="${PAPEL}"/>
  <path d="M330 270 C400 238 470 236 540 258 C570 266 590 270 600 272 L600 400 L330 400Z" fill="url(#hachD)" opacity=".55"/>
  <path d="M196 400 C212 352 232 304 248 258 C262 214 266 166 276 126 C284 94 300 74 320 76 C342 78 352 104 356 140 C360 178 360 214 370 244 C380 272 396 296 410 322 C422 346 432 372 440 400Z" fill="${PAPEL}"/>
  <path d="M196 400 C212 352 232 304 248 258 C262 214 266 166 276 126 C284 94 300 74 320 76 C342 78 352 104 356 140 C360 178 360 214 370 244 C380 272 396 296 410 322 C422 346 432 372 440 400Z" fill="url(#hach)"/>
  <path d="M302 82 C288 102 282 140 274 190 C266 244 250 320 234 400 L262 400 C276 326 288 254 294 200 C300 146 304 106 314 78 C309 77 305 79 302 82Z" fill="${PAPEL}" opacity=".9"/>
  <path d="M196 400 C212 352 232 304 248 258 C262 214 266 166 276 126 C284 94 300 74 320 76 C342 78 352 104 356 140 C360 178 360 214 370 244 C380 272 396 296 410 322 C422 346 432 372 440 400" fill="none" stroke="${TINTA}" stroke-width="4"/>
  <path d="M0 352 C120 338 220 360 320 350 C420 340 520 360 600 348 L600 400 L0 400Z" fill="${PAPEL}"/>
  <g stroke="${TINTA}" stroke-width="2.4" fill="none"><path d="M20 364 h70 M120 372 h90 M240 366 h60 M330 374 h110 M470 366 h80 M60 384 h120 M220 390 h140 M400 386 h150"/></g>
  <path d="M0 352 C120 338 220 360 320 350 C420 340 520 360 600 348" fill="none" stroke="${TINTA}" stroke-width="3"/>
  <g stroke="${TINTA}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M120 120 q10 -10 20 0 q10 -10 20 0"/><path d="M168 96 q7 -7 14 0 q7 -7 14 0"/></g>
</svg>`;

// textura de papel: ruído fixo (não muda entre frames)
export const TEXTURA = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .28 0 0 0 0 .18 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`;

// Zonas cobertas pelo Instagram: as mesmas de composicao.mjs.
// Tudo que precisa ser lido fica entre y 300 e 1650, com margem direita de 150px na metade de baixo.

/**
 * @param {object} p
 * @param {{hook:string, stat:{value:string,label:string}|null, points:{kicker:string,text:string}[], cta:string}} p.script
 * @param {{name:string}} p.category editoria (Cidade, Política, Sul do ES...)
 * @param {string} p.credit crédito da foto
 * @param {boolean} [p.music] trilha em assets/music.wav
 * @param {number} [p.musicVolume]
 * @param {string|null} [p.city] cidade da notícia
 * @param {string|null} [p.sourceName] veículo de origem
 */
export function buildComposition({ script, category, credit, music = false, musicVolume = 0.12, city = null, sourceName = null }) {
  // o Correio não manda o público para o site de outro veículo
  if (!script.cta || /mat[ée]ria completa|leia|site/i.test(script.cta)) script = { ...script, cta: "O que você acha disso? Comenta aqui." };
  // ---- linha do tempo ----
  const HOOK = 4.2;
  const scenes = [];
  let t = HOOK;
  if (script.stat) {
    const d = Math.max(3.6, readTime(script.stat.label) - 0.4);
    scenes.push({ id: "stat", kind: "stat", start: t, dur: d });
    t += d;
  }
  script.points.forEach((p, i) => {
    const d = readTime(p.text);
    scenes.push({ id: `p${i + 1}`, kind: "point", i, start: t, dur: d });
    t += d;
  });
  const CTA = t;
  const CTA_DUR = 4.6;
  const TOTAL = r2(CTA + CTA_DUR);

  const lugar = city && !/cachoeiro/i.test(city) ? `${city} · Sul do ES` : "Cachoeiro de Itapemirim";
  let fonte = sourceName ? `Fonte: ${sourceName}` : "";
  // foto e fonte do mesmo veículo: um crédito só
  if (sourceName && credit && credit.includes(sourceName)) [credit, fonte] = [`Foto e fonte: ${sourceName}`, ""];

  // ---- textos ----
  const hookSize = byLen(script.hook, [[40, 84], [58, 74], [72, 66], [999, 60]]);

  const statHtml = script.stat
    ? (() => {
        const v = script.stat.value;
        const size = byLen(v, [[5, 190], [8, 150], [10, 124], [99, 104]]);
        return `
  <div id="stat" class="clip scene" data-start="${r2(scenes[0].start)}" data-duration="${r2(scenes[0].dur)}" data-track-index="5" style="z-index:8">
    <div id="stat-in" class="scene-in">
      <div class="rot red" id="stat-kicker">— Em números —</div>
      <div id="stat-value" style="font-size:${size}px">${esc(v)}</div>
      <div id="stat-rule"></div>
      <div id="stat-label">${esc(script.stat.label)}</div>
    </div>
  </div>`;
      })()
    : "";

  const pointsHtml = scenes
    .filter((s) => s.kind === "point")
    .map((s) => {
      const p = script.points[s.i];
      const size = byLen(p.text, [[55, 62], [80, 56], [100, 52], [999, 48]]);
      return `
  <div id="${s.id}" class="clip scene" data-start="${r2(s.start)}" data-duration="${r2(s.dur)}" data-track-index="5" style="z-index:8">
    <div id="${s.id}-in" class="scene-in">
      <div class="kick-row" id="${s.id}-kicker"><span class="rot b">${esc(p.kicker)}</span><span class="rot dim">${s.i + 1} / ${script.points.length}</span></div>
      <div class="kick-rule" id="${s.id}-rule"></div>
      <div class="point-text" id="${s.id}-text" style="font-size:${size}px">${esc(p.text)}</div>
    </div>
  </div>`;
    })
    .join("");

  const ctaSize = byLen(script.cta, [[30, 60], [45, 54], [999, 48]]);

  // ---- sons (mais discretos que no Moqueca) ----
  const sfx = [];
  const add = (file, at, vol) => sfx.push({ id: `sfx${sfx.length + 1}`, file, at: r2(at), vol });
  for (const s of scenes) add("whoosh", s.start, 0.3);
  if (script.stat) add("pop", scenes[0].start + 0.5, 0.45);
  add("whoosh", CTA, 0.35);
  const audioHtml = sfx
    .map(
      (a) =>
        `<audio id="${a.id}" class="clip" src="assets/sfx/${a.file}.wav" data-start="${a.at}" data-duration="${a.file === "pop" ? 0.14 : 0.32}" data-track-index="9" data-volume="${a.vol}"></audio>`,
    )
    .join("\n  ");
  const musicHtml = music
    ? `<audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${TOTAL}" data-track-index="8" data-volume="${musicVolume}"></audio>\n  `
    : "";

  // ---- animação ----
  const sceneTweens = scenes
    .map((s) => {
      const a = r2(s.start + 0.05);
      const out = r2(s.start + s.dur - 0.3);
      let extra = "";
      if (s.kind === "stat") {
        extra = `
  tl.fromTo("#stat-value", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }, ${r2(s.start + 0.2)});
  countUp("#stat-value", ${r2(s.start + 0.25)}, 0.9);
  tl.fromTo("#stat-rule", { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: "power2.out" }, ${r2(s.start + 0.6)});
  tl.fromTo("#stat-label", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, ${r2(s.start + 0.75)});`;
      } else {
        extra = `
  tl.fromTo("#${s.id}-rule", { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power2.out" }, ${r2(s.start + 0.1)});
  tl.fromTo("#${s.id}-text", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, ${r2(s.start + 0.25)});`;
      }
      return `
  tl.fromTo("#${s.id}-in", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power1.out" }, ${a});${extra}
  tl.to("#${s.id}-in", { opacity: 0, duration: 0.26, ease: "power1.in" }, ${out});`;
    })
    .join("\n");

  const nudges = scenes
    .map((s, i) => `  tl.to("#photo", { xPercent: ${i % 2 ? 1.5 : -1.5}, duration: ${r2(s.dur)}, ease: "sine.inOut" }, ${r2(s.start)});`)
    .join("\n");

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
  #paper { position: absolute; inset: 0; background-color: ${PAPEL}; }
  #grain { position: absolute; inset: 0; background-image: ${TEXTURA}; opacity: .22; mix-blend-mode: multiply; }
  .rot { font-family: "CRotulo"; text-transform: uppercase; letter-spacing: .16em; font-size: 24px; }
  .rot.b { font-weight: 700; font-size: 28px; }
  .rot.dim { color: ${TINTA2}; }
  .rot.red { color: ${CARIMBO}; font-weight: 700; font-size: 30px; }
  .dupla { height: 13px; border-top: 6px solid ${TINTA}; border-bottom: 1.5px solid ${TINTA}; transform-origin: 50% 50%; }
  .dupla-inv { height: 13px; border-top: 1.5px solid ${TINTA}; border-bottom: 6px solid ${TINTA}; transform-origin: 50% 50%; }
  #head-clip, #photo-clip, #paper-clip { position: absolute; inset: 0; }
  #head { position: absolute; left: 80px; right: 80px; top: 304px; }
  #head .linha { display: flex; justify-content: space-between; gap: 20px; white-space: nowrap; }
  #head .linha .rot { font-size: 21px; letter-spacing: .14em; }
  #mast { font-family: "CGotica"; font-size: 112px; line-height: 1; text-align: center; margin: 14px 0 10px; white-space: nowrap; }
  #track { position: relative; height: 4px; margin-top: 12px; background: ${PAPEL2}; }
  #fill { position: absolute; inset: 0; background: ${TINTA}; transform-origin: 0 50%; }
  #frame { position: absolute; left: 80px; top: 590px; width: 920px; height: 560px; box-sizing: border-box; border: 2px solid ${TINTA}; padding: 10px; background: ${PAPEL}; }
  #photo-box { position: relative; width: 100%; height: 100%; overflow: hidden; }
  #photo { position: absolute; left: -40px; top: -30px; width: 980px; height: 600px; object-fit: cover; }
  #credit { position: absolute; left: 80px; right: 80px; top: 1160px; display: flex; justify-content: space-between; font: italic 400 24px "CTexto"; color: ${TINTA2}; }
  #hook { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  #hook-in { position: absolute; left: 80px; right: 150px; top: 1210px; display: flex; flex-direction: column; align-items: flex-start; gap: 22px; }
  .editoria { background: ${CARIMBO}; color: ${PAPEL}; font: 700 26px "CRotulo"; letter-spacing: .2em; text-transform: uppercase; padding: 10px 20px 8px; transform-origin: 0 50%; }
  #hook-title { font-family: "CManchete"; font-weight: 900; font-size: ${hookSize}px; line-height: 1.04; letter-spacing: -.01em; }
  .scene { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  .scene-in { position: absolute; left: 80px; right: 150px; top: 1210px; display: flex; flex-direction: column; align-items: stretch; gap: 18px; }
  .kick-row { display: flex; justify-content: space-between; align-items: baseline; }
  .kick-rule { border-top: 1.5px solid ${TINTA}; transform-origin: 0 50%; }
  .point-text { font-family: "CTexto"; font-weight: 400; line-height: 1.28; margin-top: 8px; }
  .point-text::first-letter { font-family: "CManchete"; font-weight: 900; float: left; font-size: 3.1em; line-height: .82; margin: 8px 16px 0 0; }
  #stat-value { font-family: "CManchete"; font-weight: 900; line-height: .95; letter-spacing: -.03em; }
  #stat-rule { width: 220px; border-top: 5px solid ${TINTA}; transform-origin: 0 50%; margin-top: 14px; }
  #stat-label { font: 400 46px/1.28 "CTexto"; }
  #cta { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  #cta-in { position: absolute; left: 80px; right: 80px; top: 340px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 26px; }
  #cta-mast { font-family: "CGotica"; font-size: 150px; line-height: .98; }
  #cta-q { font: italic 700 ${ctaSize}px/1.18 "CTexto"; max-width: 860px; }
  #cta-box { border: 3px solid ${TINTA}; padding: 16px 34px 12px; font: 700 30px "CRotulo"; letter-spacing: .12em; text-transform: uppercase; }
  #cta-follow { font: 700 28px "CRotulo"; letter-spacing: .16em; text-transform: uppercase; color: ${CARIMBO}; }
  .w100 { align-self: stretch; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="30">
  <div id="paper-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="1" style="z-index:1" data-layout-ignore>
    <div id="paper"></div><div id="grain"></div>
  </div>

  <div id="photo-clip" class="clip" data-start="0" data-duration="${r2(CTA + 0.6)}" data-track-index="2" style="z-index:2">
    <div id="frame"><div id="photo-box"><img id="photo" src="assets/photo.jpg" alt=""></div></div>
    <div id="credit"><span>${esc(credit || "")}</span><span>${esc(fonte)}</span></div>
  </div>

  <div id="head-clip" class="clip" data-start="0" data-duration="${r2(CTA + 0.6)}" data-track-index="3" style="z-index:9">
    <div id="head">
      <div class="linha"><span class="rot dim">Ano I · Nº ${String(edicao()).padStart(3, "0")}</span><span class="rot dim">${esc(lugar)}</span></div>
      <div class="dupla" id="d1" style="margin-top:12px"></div>
      <div id="mast">Correio do Itabira</div>
      <div class="dupla-inv" id="d2"></div>
      <div class="linha" style="margin-top:12px"><span class="rot">${esc(dataDeHoje())}</span><span class="rot">Sul do ES</span></div>
      <div id="track"><div id="fill"></div></div>
    </div>
  </div>

  <div id="hook" class="clip" data-start="0" data-duration="${HOOK}" data-track-index="5" style="z-index:8">
    <div id="hook-in">
      <div class="editoria" id="hook-ed">${esc(category.name)}</div>
      <div id="hook-title">${esc(script.hook)}</div>
    </div>
  </div>
${statHtml}${pointsHtml}

  <div id="cta" class="clip" data-start="${r2(CTA)}" data-duration="${CTA_DUR}" data-track-index="6" style="z-index:8">
    <div id="cta-in">
      <div class="dupla w100" id="cta-d1"></div>
      <div id="cta-gravura">${gravura(520)}</div>
      <div id="cta-mast">Correio<br>do Itabira</div>
      <div class="rot" id="cta-sub">Cachoeiro de Itapemirim &amp; Sul do Espírito Santo</div>
      <div class="dupla-inv w100" id="cta-d2"></div>
      <div id="cta-q">${esc(script.cta)}</div>
      <div id="cta-follow">Siga @correiodoitabira</div>
    </div>
  </div>

  ${musicHtml}${audioHtml}
</div>
<script>
  const tl = gsap.timeline({ paused: true });

  function countUp(sel, at, dur) {
    const el = document.querySelector(sel);
    const full = el.textContent;
    const m = full.match(/(\\d{1,3}(?:\\.\\d{3})+|\\d+)(,(\\d+))?/);
    if (!m) return;
    const dec = m[3] ? m[3].length : 0;
    const target = parseFloat(m[1].replace(/\\./g, "") + (dec ? "." + m[3] : ""));
    const pre = full.slice(0, m.index), post = full.slice(m.index + m[0].length);
    const o = { v: 0 };
    tl.fromTo(o, { v: 0 }, {
      v: target, duration: dur, ease: "power2.out",
      onUpdate: () => { el.textContent = pre + o.v.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + post; },
    }, at);
  }

  // frame 0 já é a capa completa (vira a capa do reel): só movimentos leves, nada começa invisível
  tl.fromTo("#fill", { scaleX: 0 }, { scaleX: 1, duration: ${TOTAL}, ease: "none" }, 0);
  tl.fromTo("#photo", { scale: 1.0 }, { scale: 1.1, duration: ${TOTAL}, ease: "none" }, 0);
  tl.fromTo("#hook-title", { y: 12 }, { y: 0, duration: 0.8, ease: "power2.out" }, 0);
  tl.fromTo("#hook-ed", { scaleX: 0.85 }, { scaleX: 1, duration: 0.5, ease: "power3.out" }, 0);
  tl.to("#hook-in", { opacity: 0, duration: 0.28, ease: "power1.in" }, ${r2(HOOK - 0.3)});
${nudges}
${sceneTweens}

  // última página: sai a foto e o cabeçalho, entra a assinatura do jornal
  tl.to("#frame", { opacity: 0, y: -40, duration: 0.45, ease: "power2.in" }, ${r2(CTA)});
  tl.to("#credit", { opacity: 0, duration: 0.3 }, ${r2(CTA)});
  tl.to("#head", { opacity: 0, duration: 0.4 }, ${r2(CTA)});
  tl.fromTo("#cta-d1", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "power2.out" }, ${r2(CTA + 0.3)});
  tl.fromTo("#cta-gravura", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, ${r2(CTA + 0.4)});
  tl.fromTo("#cta-mast", { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.6, ease: "power2.out" }, ${r2(CTA + 0.6)});
  tl.fromTo("#cta-sub", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${r2(CTA + 0.9)});
  tl.fromTo("#cta-d2", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "power2.out" }, ${r2(CTA + 0.95)});
  tl.fromTo("#cta-q", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${r2(CTA + 1.2)});
  tl.fromTo("#cta-follow", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${r2(CTA + 1.8)});

  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
</body>
</html>`;

  return { html, duration: TOTAL };
}
