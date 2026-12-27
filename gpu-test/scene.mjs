// Shared scene for the GPU-prototype comparison.
// ONE deterministic layout consumed by BOTH renderers (canvas2d.html and
// pixi.html): same sprite counts, same positions, same animation math,
// same viewport (1600x1000) and same per-frame workload shape as the real
// Fernwood renderer (baked ground; per-frame trees, foreground grass with
// wind, moonlight, falling leaves, actors, full-screen light/grade pass).
export const W = 1600, H = 1000, TILE = 64;

// Deterministic PRNG so both pages build the identical scene.
export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function buildScene() {
  const r = rng(2481);
  // Trees: species cycle oak/alder/maple around the clearing edges.
  const trees = [];
  const treeSpots = [
    [120, 210], [420, 150], [760, 120], [1120, 140], [1420, 200],
    [240, 430], [1330, 470], [90, 700], [1520, 720], [520, 90],
    [950, 80], [680, 300], [1250, 330], [350, 640], [1080, 620], [1480, 420],
  ];
  const species = ["oak", "alder", "maple"];
  treeSpots.forEach(([x, y], i) => {
    trees.push({ kind: species[i % 3], x, y, s: 0.34 + r() * 0.1 });
  });
  // Foreground grass: the dense field fills the lower-left quadrant —
  // ~7 clumps per cell over a 9x6 cell area, like the real field.
  const grass = [];
  for (let cy = 0; cy < 6; cy++) {
    for (let cx = 0; cx < 9; cx++) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        grass.push({
          frame: "tall-" + (1 + Math.floor(r() * 8)),
          x: 60 + cx * 64 + r() * 56,
          y: 560 + cy * 64 + r() * 40,
          s: 0.8 + r() * 0.5,
          phase: r() * Math.PI * 2,
        });
      }
    }
  }
  // Falling leaves: six silhouettes from the details atlas.
  const leafKinds = ["maple", "oak", "beech", "willow", "birch", "copper"];
  const leaves = [];
  for (let i = 0; i < 36; i++) {
    leaves.push({
      kind: leafKinds[i % 6],
      x: r() * W, y: r() * H,
      vy: 14 + r() * 22, drift: 10 + r() * 26,
      spin: (r() - 0.5) * 2.4, phase: r() * Math.PI * 2,
      s: 0.55 + r() * 0.5,
    });
  }
  // Moonlight: two shafts (gap A over the clearing, gap B grazing field).
  const shafts = [
    { x: 700, y: -80, dx: -190, drop: 620, w: 250, a: 0.5 },
    { x: 330, y: -60, dx: -120, drop: 560, w: 130, a: 0.34 },
  ];
  const actors = [
    { x: 800, y: 560, bobPhase: 0 },      // player
    { x: 905, y: 600, bobPhase: 1.7 },    // NPC
  ];
  return { trees, grass, leaves, shafts, actors };
}

// Identical animation functions for both renderers. t in seconds.
export const windAngle = (t, phase) => Math.sin(t * 1.3 + phase) * 0.07;
export const leafPos = (leaf, t) => {
  const fall = (leaf.y + leaf.vy * t) % (H + 60);
  return {
    x: leaf.x + Math.sin(t * 0.7 + leaf.phase) * leaf.drift,
    y: fall - 30,
    rot: leaf.phase + t * leaf.spin,
  };
};
export const bobY = (t, phase) => Math.sin(t * 2 + phase) * 2;
