// Monta o index.html (composição HyperFrames) do reel a partir do roteiro
const INK = "#0b1f2a";
const TURQ = "#40c3d6";
const ROSA = "#ec3f97";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const byLen = (text, steps) => {
  for (const [max, size] of steps) if (text.length <= max) return size;
  return steps[steps.length - 1][1];
};

/** Tempo de leitura de uma cena (s) */
const readTime = (text) => Math.min(6.2, Math.max(3.6, 1.1 + text.split(/\s+/).length * 0.3));

const r2 = (n) => Math.round(n * 100) / 100;

// Zonas cobertas pelo Instagram (medidas em prints reais, em px do vídeo 1080×1920):
// - topo até ~300: título "Reels/Amigos" na aba Reels e nome do perfil + áudio no feed
// - faixa direita (x > ~920) de y 1200 a 1870: curtir, comentar, compartilhar
// - base a partir de ~1690: nome do perfil e legenda
// Tudo que precisa ser lido fica entre y 320 e 1650, com margem direita de 150px na metade de baixo.

const monogram = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 96 96">
  <circle cx="48" cy="48" r="48" fill="${TURQ}"/>
  <path d="M34 24c0-4 3-6 5-6M48 21c0-4.5 3-6.5 5-6.5M62 24c0-4 3-6 5-6" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <text x="48" y="68" text-anchor="middle" font-family="MSerif" font-weight="700" font-size="54" fill="${INK}">m</text>
  <circle cx="72" cy="66" r="6" fill="${ROSA}"/>
</svg>`;

/**
 * @param {object} p
 * @param {{hook:string, stat:{value:string,label:string}|null, points:{kicker:string,text:string}[], cta:string}} p.script
 * @param {{name:string,color:string}} p.category
 * @param {string} p.credit
 * @param {boolean} [p.music] trilha de fundo em assets/music.wav (já cortada na duração do vídeo)
 */
export function buildComposition({ script, category, credit, music = false }) {
  const color = category.color || ROSA;

  // ---- linha do tempo ----
  const HOOK = 3.8; // capa com a foto grande
  const MORPH = 3.55; // a foto encolhe para o cartão
  const scenes = [];
  let t = 4.0;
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
  const CTA_DUR = 4.2;
  const TOTAL = r2(CTA + CTA_DUR);

  // ---- textos ----
  const hookSize = byLen(script.hook, [[40, 88], [58, 78], [72, 70], [999, 62]]);

  const statHtml = script.stat
    ? (() => {
        const v = script.stat.value;
        const size = byLen(v, [[5, 170], [8, 140], [10, 116], [99, 96]]);
        return `
  <div id="stat" class="clip scene" data-start="${r2(scenes[0].start)}" data-duration="${r2(scenes[0].dur)}" data-track-index="5" style="z-index:8">
    <div id="stat-in" class="scene-in">
      <div class="kicker" id="stat-kicker" style="background:${color}">Em números</div>
      <div id="stat-box"><span id="stat-value" style="font-size:${size}px">${esc(v)}</span></div>
      <div id="stat-label">${esc(script.stat.label)}</div>
    </div>
  </div>`;
      })()
    : "";

  const pointsHtml = scenes
    .filter((s) => s.kind === "point")
    .map((s) => {
      const p = script.points[s.i];
      const size = byLen(p.text, [[55, 66], [80, 58], [100, 52], [999, 48]]);
      return `
  <div id="${s.id}" class="clip scene" data-start="${r2(s.start)}" data-duration="${r2(s.dur)}" data-track-index="5" style="z-index:8">
    <div id="${s.id}-in" class="scene-in">
      <div class="row"><div class="kicker" id="${s.id}-kicker" style="background:${color}">${esc(p.kicker)}</div><div class="count">${s.i + 1}/${script.points.length}</div></div>
      <div class="point-text" id="${s.id}-text" style="font-size:${size}px">${esc(p.text)}</div>
    </div>
  </div>`;
    })
    .join("");

  const ctaSize = byLen(script.cta, [[30, 72], [45, 64], [999, 56]]);

  // ---- sons ----
  const sfx = [];
  const add = (file, at, vol) => sfx.push({ id: `sfx${sfx.length + 1}`, file, at: r2(at), vol });
  add("whoosh", MORPH, 0.55);
  for (const s of scenes) add("whoosh", s.start, 0.45);
  if (script.stat) add("pop", scenes[0].start + 1.3, 0.6);
  add("whoosh", CTA, 0.5);
  add("pop", CTA + 0.9, 0.6);
  const audioHtml = sfx
    .map(
      (a) =>
        `<audio id="${a.id}" class="clip" src="assets/sfx/${a.file}.wav" data-start="${a.at}" data-duration="${a.file === "pop" ? 0.14 : 0.32}" data-track-index="9" data-volume="${a.vol}"></audio>`,
    )
    .join("\n  ");
  // trilha "Plantão" bem baixa, por baixo dos efeitos (entrada e saída suaves já vêm no arquivo)
  const musicHtml = music
    ? `<audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${TOTAL}" data-track-index="8" data-volume="0.2"></audio>\n  `
    : "";

  // ---- animação ----
  const sceneTweens = scenes
    .map((s) => {
      const a = r2(s.start + 0.05);
      const out = r2(s.start + s.dur - 0.32);
      let extra = "";
      if (s.kind === "stat") {
        extra = `
  tl.fromTo("#stat-box", { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power3.out" }, ${r2(s.start + 0.15)});
  tl.fromTo("#stat-value", { opacity: 0 }, { opacity: 1, duration: 0.2 }, ${r2(s.start + 0.4)});
  countUp("#stat-value", ${r2(s.start + 0.4)}, 0.9);
  tl.fromTo("#stat-label", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, ${r2(s.start + 0.7)});`;
      } else {
        extra = `
  tl.fromTo("#${s.id}-text", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, ${r2(s.start + 0.2)});`;
      }
      return `
  tl.fromTo("#${s.id}-in", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, ${a});
  tl.fromTo("#${s.id}-kicker", { scale: 0.7 }, { scale: 1, duration: 0.35, ease: "back.out(2)" }, ${a});${extra}
  tl.to("#${s.id}-in", { opacity: 0, y: -24, duration: 0.28, ease: "power2.in" }, ${out});`;
    })
    .join("\n");

  // pequenos "empurrões" da foto a cada troca de cena (movimento contínuo)
  const nudges = scenes
    .map((s, i) => `  tl.to("#photo", { xPercent: ${i % 2 ? 2 : -2}, duration: ${r2(s.dur)}, ease: "sine.inOut" }, ${r2(s.start)});`)
    .join("\n");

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
  #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${INK}; font-family: "MSans"; color: #fff; }
  #bg { position: absolute; inset: 0; background: radial-gradient(120% 70% at 50% 35%, #12324a 0%, ${INK} 70%); }
  #blur-clip, #card-clip, #header-clip, #progress-clip, #wave-clip { position: absolute; inset: 0; }
  #blur { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; object-fit: cover; }
  #card { position: absolute; left: 0; top: 440px; width: 1080px; height: 720px; overflow: hidden; box-shadow: 0 30px 80px rgba(0,0,0,.45); }
  #photo { position: absolute; left: -60px; top: -40px; width: 1200px; height: 800px; object-fit: cover; }
  #credit { position: absolute; right: 22px; bottom: 20px; font: 700 26px "MSans"; color: #fff; background: rgba(11,31,42,.6); padding: 6px 14px; border-radius: 10px; }
  #header { position: absolute; left: 90px; right: 90px; top: 322px; height: 72px; display: flex; align-items: center; gap: 18px; }
  #header .word { font: 800 40px "MSans"; letter-spacing: -0.5px; }
  #header .cat { margin-left: auto; font: 800 28px "MSans"; letter-spacing: 3px; text-transform: uppercase; color: ${color}; background: #fff; padding: 8px 16px; border-radius: 8px; }
  #track { position: absolute; left: 90px; right: 90px; top: 408px; height: 6px; border-radius: 6px; background: rgba(255,255,255,.18); overflow: hidden; }
  #fill { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: ${TURQ}; border-radius: 6px; transform-origin: 0 50%; }
  #hook { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  #hook-in { position: absolute; left: 90px; right: 150px; top: 1200px; display: flex; flex-direction: column; gap: 22px; }
  #hook-title { font: 800 ${hookSize}px/1.08 "MSerif"; letter-spacing: -1px; text-shadow: 0 4px 24px rgba(0,0,0,.35); }
  #hook-bar { width: 140px; height: 10px; border-radius: 10px; background: ${ROSA}; transform-origin: 0 50%; }
  .scene { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  .scene-in { position: absolute; left: 90px; right: 150px; top: 1040px; display: flex; flex-direction: column; align-items: flex-start; gap: 26px; }
  .row { display: flex; align-items: center; gap: 18px; }
  .kicker { font: 800 28px "MSans"; letter-spacing: 2px; text-transform: uppercase; color: #fff; padding: 10px 18px; border-radius: 10px; transform-origin: 0 50%; }
  .count { font: 800 28px "MSans"; color: rgba(255,255,255,.5); }
  .point-text { font-family: "MSerif"; font-weight: 800; line-height: 1.12; letter-spacing: -0.5px; }
  #stat-box { background: ${TURQ}; padding: 6px 30px 10px; border-radius: 16px; transform-origin: 0 50%; }
  #stat-value { font-family: "MSans"; font-weight: 800; color: ${INK}; letter-spacing: -3px; line-height: 1.05; display: block; }
  #stat-label { font: 800 50px/1.15 "MSerif"; }
  #cta { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  #cta-in { position: absolute; left: 90px; right: 90px; top: 470px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 40px; }
  #cta-q { font: 800 ${ctaSize}px/1.12 "MSerif"; letter-spacing: -0.5px; }
  #cta-pill { font: 800 46px "MSans"; color: ${INK}; background: ${TURQ}; padding: 26px 48px; border-radius: 80px; }
  #cta-sub { font: 800 34px "MSans"; color: ${ROSA}; letter-spacing: 1px; }
  #cta-brand { font: 800 48px "MSans"; }
  #wave { position: absolute; left: 0; bottom: 0; width: 1080px; height: 110px; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="30">
  <div id="bg"></div>

  <div id="blur-clip" class="clip" data-start="0" data-duration="4.6" data-track-index="1" style="z-index:1" data-layout-ignore>
    <img id="blur" src="assets/blur.jpg" alt="">
  </div>

  <div id="card-clip" class="clip" data-start="0" data-duration="${r2(CTA + 0.8)}" data-track-index="2" style="z-index:2" data-layout-allow-overflow>
    <div id="card">
      <img id="photo" src="assets/photo.jpg" alt="">
      ${credit ? `<div id="credit" data-layout-ignore>${esc(credit)}</div>` : ""}
    </div>
  </div>

  <div id="wave-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="3" style="z-index:3" data-layout-ignore>
    <svg id="wave" viewBox="0 0 400 40" preserveAspectRatio="none"><path id="wave-path" d="M0 20 Q50 5 100 20 T200 20 T300 20 T400 20 V40 H0Z" fill="${ROSA}"/></svg>
  </div>

  <div id="header-clip" class="clip" data-start="0" data-duration="${r2(CTA + 0.6)}" data-track-index="4" style="z-index:9">
    <div id="header">${monogram(72)}<div class="word">moqueca.news</div><div class="cat">${esc(category.name)}</div></div>
    <div id="track"><div id="fill"></div></div>
  </div>

  <div id="hook" class="clip" data-start="0" data-duration="${HOOK}" data-track-index="5" style="z-index:8">
    <div id="hook-in">
      <div id="hook-bar"></div>
      <div id="hook-title">${esc(script.hook)}</div>
    </div>
  </div>
${statHtml}${pointsHtml}

  <div id="cta" class="clip" data-start="${r2(CTA)}" data-duration="${CTA_DUR}" data-track-index="6" style="z-index:8">
    <div id="cta-in">
      <div id="cta-logo">${monogram(220)}</div>
      <div id="cta-q">${esc(script.cta)}</div>
      <div id="cta-pill">Siga @moqueca.es</div>
      <div id="cta-sub">O que acontece no ES, antes de todo mundo</div>
    </div>
  </div>

  ${musicHtml}${audioHtml}
</div>
<script>
  const tl = gsap.timeline({ paused: true });

  // contagem do número (formato brasileiro), sempre função do tempo da timeline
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

  // progresso e onda: o vídeo inteiro
  tl.fromTo("#fill", { scaleX: 0 }, { scaleX: 1, duration: ${TOTAL}, ease: "none" }, 0);
  tl.fromTo("#wave", { y: 0 }, { y: 8, duration: ${r2(TOTAL / 2)}, ease: "sine.inOut", yoyo: true, repeat: 1 }, 0);

  // capa: foto grande com zoom lento, título já na tela no frame 0
  tl.fromTo("#photo", { scale: 1.0 }, { scale: 1.12, duration: ${TOTAL}, ease: "none" }, 0);
  tl.fromTo("#hook-bar", { scaleX: 0.15 }, { scaleX: 1, duration: 0.6, ease: "power3.out" }, 0);
  tl.fromTo("#hook-title", { y: 14 }, { y: 0, duration: 0.8, ease: "power2.out" }, 0);
  tl.to("#hook-in", { opacity: 0, y: -30, duration: 0.3, ease: "power2.in" }, ${r2(HOOK - 0.32)});

  // a foto vira cartão no topo e o fundo desfocado sai
  tl.fromTo("#card", { scale: 1, y: 0, borderRadius: 0 }, { scale: 0.78, y: 0, borderRadius: 34, transformOrigin: "50% 0%", duration: 0.7, ease: "power3.inOut" }, ${MORPH});
  tl.fromTo("#blur", { opacity: 1 }, { opacity: 0, duration: 0.7, ease: "power2.inOut" }, ${MORPH});
${nudges}
${sceneTweens}

  // encerramento
  tl.to("#card", { y: -120, opacity: 0, duration: 0.5, ease: "power2.in" }, ${r2(CTA)});
  tl.to("#header", { opacity: 0, duration: 0.4 }, ${r2(CTA)});
  tl.to("#track", { opacity: 0, duration: 0.4 }, ${r2(CTA)});
  tl.fromTo("#cta-logo", { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(1.8)" }, ${r2(CTA + 0.25)});
  tl.fromTo("#cta-q", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${r2(CTA + 0.5)});
  tl.fromTo("#cta-pill", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2)" }, ${r2(CTA + 0.85)});
  tl.fromTo("#cta-sub", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4 }, ${r2(CTA + 1.2)});
  tl.to("#cta-sub", { y: -10, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: 3 }, ${r2(CTA + 1.7)});

  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
</body>
</html>`;

  return { html, duration: TOTAL };
}
