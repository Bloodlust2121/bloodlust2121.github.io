/* Pokémon World — GPU (PixiJS/WebGL) benchmark scene. gpu-bench-v2.
 *
 * WHAT THIS IS: the GPU compositing counterpart to the Canvas 2D
 * benchmark (the real game). The base layer is a frame rendered by
 * the ACTUAL game (party55 code, Fernwood Forest V4, player at tile
 * 28,12) and captured from its own canvas — so terrain, atlas trees,
 * moonlight pools and shafts, water, lighting, grade and vignette
 * are the game's own pixels, not a recreation. On top of that base,
 * this page re-runs the scene's DYNAMIC systems on the GPU:
 *   · falling leaves — the game's six leaf-cluster sprites from its
 *     own fernwood-details atlas, scattered with the game's party55
 *     phash() (copied verbatim below), counts/sizes matched to the
 *     live scene;
 *   · drifting motes/fireflies — soft glow sprites, sin-field drift;
 *   · water glints — twinkling streaks over the pond's real rect;
 *   · lantern flicker — a warm additive glow at the player's real
 *     position, oscillating like the game's light pass.
 * Baked into the base (by the game itself): grass sway, figure idle
 * animation, orb canopy fade, light sheet, post chain. Those are
 * the documented gaps — see REPORT.md.
 */
import { Application, Assets, Texture, Rectangle, Sprite, Container } from "pixi.js";

/* party55 phash — copied verbatim from the game's Overworld.tsx.
 * Exact 32-bit integer arithmetic (Math.imul), uniform over [0, 1). */
function phash(i, seed) {
  let h = Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(seed + 1, 0x85EBCA6B);
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const frameEl = document.getElementById("frame");
const NW = 2560, NH = 1363; // native size of the captured game frame

function glowTexture(size, inner, outer) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, outer);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return Texture.from(c);
}

async function main() {
  const app = new Application();
  await app.init({ resizeTo: frameEl, background: 0x0a1410, antialias: true, autoDensity: true });
  frameEl.appendChild(app.canvas);
  window.__pixiBackend = app.renderer.type === 1 ? "webgl" : String(app.renderer.type);
  try {
    const gl = app.renderer.gl;
    window.__pixiBackend = gl ? ("webgl" + (gl.getParameter(gl.VERSION).includes("2.0") ? "2" : "1")) : window.__pixiBackend;
  } catch { /* keep fallback label */ }

  const world = new Container();
  app.stage.addChild(world);

  const baseTex = await Assets.load("./scene-base.png");
  const base = new Sprite(baseTex);
  world.addChild(base);

  // Leaf sprites from the game's own details atlas (frame rects from
  // the game's fernwood-details.json).
  const detailsTex = await Assets.load("./assets/fernwood-details.png");
  const LEAF_FRAMES = {
    maple: [50, 760, 210, 215], oak: [314, 760, 191, 218], beech: [554, 761, 191, 214],
    willow: [785, 758, 210, 220], birch: [1039, 758, 172, 220], copper: [1286, 760, 205, 211],
  };
  const leafTex = Object.entries(LEAF_FRAMES).map(([name, [x, y, w, h]]) => {
    const t = new Texture({ source: detailsTex.source, frame: new Rectangle(x, y, w, h) });
    return t;
  });

  const leaves = [];
  const LEAF_N = 30;
  for (let i = 0; i < LEAF_N; i++) {
    const s = new Sprite(leafTex[i % leafTex.length]);
    s.anchor.set(0.5);
    const size = 17 + phash(i, 21) * 13; // native px — the game's leaf particles are small
    s.width = size; s.height = size * 0.96;
    s.alpha = 0.92;
    world.addChild(s);
    leaves.push({
      s,
      x0: phash(i, 31),                       // scatter across the full width (party55 fix)
      off: phash(i, 47),                      // fall-cycle offset
      vy: (0.075 + phash(i, 59) * 0.05),      // fraction of scene height / s (~9–13 s crossing)
      swayAmp: 0.006 + phash(i, 67) * 0.010,  // fraction of scene width
      swayPh: phash(i, 71) * Math.PI * 2,
      spin: (phash(i, 83) - 0.5) * 1.6,
      rotPh: phash(i, 97) * Math.PI * 2,
    });
  }

  // Motes / fireflies.
  const moteTex = glowTexture(64, "rgba(220,255,230,0.9)", "rgba(140,255,190,0.25)");
  const motes = [];
  for (let i = 0; i < 12; i++) {
    const s = new Sprite(moteTex);
    s.anchor.set(0.5);
    s.blendMode = "add";
    const size = 7 + phash(i, 113) * 9;
    s.width = size * 3.2; s.height = size * 3.2;
    world.addChild(s);
    motes.push({
      s,
      ax: 0.06 + phash(i, 127) * 0.88, ay: 0.12 + phash(i, 131) * 0.72,
      ph1: phash(i, 137) * Math.PI * 2, ph2: phash(i, 139) * Math.PI * 2,
      baseA: 0.25 + phash(i, 149) * 0.4,
    });
  }

  // Water glints over the pond's real rect (fractions of the frame,
  // read off the captured scene: pond x .70–.985, y .11–.86).
  const glintTex = (() => {
    const c = document.createElement("canvas");
    c.width = 52; c.height = 6;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 52, 0);
    grad.addColorStop(0, "rgba(190,225,240,0)");
    grad.addColorStop(0.5, "rgba(190,225,240,0.85)");
    grad.addColorStop(1, "rgba(190,225,240,0)");
    g.fillStyle = grad; g.fillRect(0, 2, 52, 2);
    return Texture.from(c);
  })();
  const glints = [];
  for (let i = 0; i < 16; i++) {
    const s = new Sprite(glintTex);
    s.anchor.set(0.5);
    s.width = 34 + phash(i, 157) * 40; s.height = 7;
    world.addChild(s);
    glints.push({
      s,
      fx: 0.705 + phash(i, 163) * 0.27, fy: 0.13 + phash(i, 167) * 0.68,
      ph: phash(i, 173) * Math.PI * 2, sp: 0.5 + phash(i, 179) * 0.9,
    });
  }

  // Lantern flicker at the player's position (fractions read off the
  // captured frame: the player stands at ~.497, .465).
  const lampTex = glowTexture(256, "rgba(255,196,110,0.55)", "rgba(255,150,60,0.18)");
  const lamp = new Sprite(lampTex);
  lamp.anchor.set(0.5);
  lamp.blendMode = "add";
  lamp.x = 0.497 * NW; lamp.y = 0.465 * NH;
  lamp.width = 380; lamp.height = 380;
  world.addChild(lamp);

  function layout() {
    const W = app.screen.width, H = app.screen.height;
    const scale = Math.min(W / NW, H / NH);
    world.scale.set(scale);
    world.x = (W - NW * scale) / 2;
    world.y = (H - NH * scale) / 2;
  }
  layout();
  app.renderer.on("resize", layout);

  let firstFrame = true;
  app.ticker.add(() => {
    const t = app.ticker.lastTime / 1000;
    for (const L of leaves) {
      const cyc = (L.off + t * L.vy) % 1.12 - 0.06;
      L.s.y = cyc * NH;
      L.s.x = (L.x0 + Math.sin(t * 0.7 + L.swayPh) * L.swayAmp - cyc * 0.018) * NW;
      L.s.rotation = L.rotPh + t * L.spin;
    }
    for (const m of motes) {
      m.s.x = (m.ax + Math.sin(t * 0.31 + m.ph1) * 0.012) * NW;
      m.s.y = (m.ay + Math.cos(t * 0.23 + m.ph2) * 0.014) * NH;
      m.s.alpha = m.baseA * (0.6 + 0.4 * Math.sin(t * 1.7 + m.ph1));
    }
    for (const g of glints) {
      g.s.x = g.fx * NW; g.s.y = g.fy * NH;
      const tw = Math.sin(t * g.sp + g.ph);
      g.s.alpha = tw > 0.55 ? (tw - 0.55) * 1.1 : 0;
    }
    lamp.alpha = 0.16 + 0.035 * (Math.sin(t * 7.3) * 0.6 + Math.sin(t * 13.7 + 1.3) * 0.4);
    if (firstFrame) {
      firstFrame = false;
      window.__sceneReady = true;
      window.__benchSceneInfo = { backend: window.__pixiBackend, leaves: LEAF_N, motes: motes.length, glints: glints.length };
    }
  });
}

main().catch((e) => {
  console.error(e);
  document.getElementById("nogl").style.display = "grid";
});
