/* Pokémon World — benchmark harness (bench-fps.js)
 * Ships ONLY with the gpu-bench-v2 test pages. Not part of the game.
 *
 * Duties:
 *  1. Auto-load the synthetic save (PRESS START -> CONTINUE · SLOT 1),
 *     exactly the taps a player would make.
 *  2. FPS instrumentation with a hard LOADING vs ACTIVE split:
 *     frames are only counted once the overworld canvas is mounted and
 *     rAF frames are flowing. Loading time (navigation -> active) is
 *     measured and reported separately, never averaged into FPS.
 *  3. A small, collapsible FPS pill (bottom-left). Shows current FPS
 *     (trailing 500 ms), rolling average over the ACTIVE run, and
 *     elapsed active time. Tap to collapse to a dot with the number.
 *  4. An optional gentle walk loop (synthetic keyboard events, the
 *     game's real keyboard controls) so animation systems carry the
 *     same workload as real play. Disable with ?walk=0.
 *  5. Exposes window.__bench { frames[], buckets[], marks, summary() }
 *     for headless verification.
 */
(function () {
  "use strict";
  // Parameters may ride on this script's own URL (pixi page) or the
  // page URL (canvas page, e.g. ?walk=0). Script URL wins.
  var qs = new URLSearchParams(location.search);
  try {
    var sq = new URL(document.currentScript.src).searchParams;
    sq.forEach(function (v, k) { qs.set(k, v); });
  } catch (e) { /* fall back to page query only */ }
  var LABEL = qs.get("renderer") || "CANVAS 2D";
  var SCENE = qs.get("mode") === "scene"; // pixi page: scene flags readiness itself
  var WALK = qs.get("walk") !== "0" && !SCENE;
  var bootT = performance.now();

  var B = {
    phase: "boot",           // boot -> loading -> active
    frames: [],              // frame durations (ms), ACTIVE phase only
    stamps: [],              // frame timestamps (performance.now), ACTIVE only
    buckets: [],             // {t: active seconds at bucket start, fps}
    marks: { boot: bootT, pressStart: 0, continueClick: 0, canvasSeen: 0, activeStart: 0 },
    loadMs: 0,
    walk: WALK,
    walking: false,
  };
  window.__bench = B;

  /* ---------- auto-load ---------- */
  function findBtn(re) {
    var els = document.querySelectorAll("button");
    for (var i = 0; i < els.length; i++) {
      var t = (els[i].textContent || "").toUpperCase();
      if (re.test(t)) return els[i];
    }
    return null;
  }
  var clickedStart = false, clickedContinue = false;
  var clickTimer = SCENE ? null : setInterval(function () {
    try {
      if (!clickedStart) {
        var ps = findBtn(/PRESS START/);
        if (ps) { ps.click(); clickedStart = true; B.marks.pressStart = performance.now(); return; }
      }
      if (!clickedContinue) {
        var c = findBtn(/CONTINUE\s*·\s*SLOT 1/);
        if (c) { c.click(); clickedContinue = true; B.marks.continueClick = performance.now(); }
      }
      if (clickedContinue) clearInterval(clickTimer);
    } catch (e) { /* never break the game */ }
  }, 200);

  /* ---------- FPS engine ---------- */
  var lastT = 0, flowCount = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    if (B.phase === "active") {
      if (lastT > 0) {
        var dt = t - lastT;
        B.frames.push(dt);
        B.stamps.push(t);
      }
      lastT = t;
      return;
    }
    // loading: watch for the overworld canvas + flowing frames
    if (SCENE) {
      if (!B.marks.canvasSeen && window.__sceneReady) B.marks.canvasSeen = t;
    } else if (clickedContinue && !B.marks.canvasSeen) {
      var cv = document.querySelector("canvas");
      if (cv && cv.width >= 300) B.marks.canvasSeen = t;
    }
    if (B.marks.canvasSeen) {
      flowCount++;
      if (flowCount >= 1) {
        // ACTIVE starts at the first frame interval after the
        // overworld canvas mounted. Everything before is LOADING and
        // is reported separately — never averaged into FPS.
        B.phase = "active";
        B.marks.activeStart = t;
        B.loadMs = t; // performance.now() is ms since navigation start
        lastT = t;
        setTimeout(startWalk, 1500);
      }
    }
  }
  requestAnimationFrame(loop);

  function curFps() {
    // Mean of the most recent frame intervals — stable at any rate,
    // unlike a fixed trailing window (which reads 0 below ~2 FPS).
    var n = Math.min(12, B.frames.length);
    if (!n) return 0;
    var sum = 0;
    for (var i = 0; i < n; i++) sum += B.frames[B.frames.length - 1 - i];
    return Math.round(1000 / (sum / n));
  }
  function fmtTime(ms) {
    var s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  B.summary = function () {
    var now = performance.now();
    var activeMs = B.phase === "active" ? now - B.marks.activeStart : 0;
    var sorted = B.frames.slice().sort(function (a, b) { return a - b; });
    function pct(p) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0; }
    var worst = sorted.slice(-Math.max(1, Math.floor(sorted.length * 0.01)));
    var worstAvg = worst.length ? worst.reduce(function (a, b) { return a + b; }, 0) / worst.length : 0;
    return {
      label: LABEL,
      loadMs: Math.round(B.loadMs),
      activeMs: Math.round(activeMs),
      frames: B.frames.length,
      avgFps: activeMs > 0 ? +(B.frames.length / (activeMs / 1000)).toFixed(2) : 0,
      curFps: curFps(),
      bucketsFps: (function () {
        var out = [];
        for (var i = 0; i < B.stamps.length; i++) {
          var b = Math.floor((B.stamps[i] - B.marks.activeStart) / 1000);
          out[b] = (out[b] || 0) + 1;
        }
        return out;
      })(),
      p50ms: +pct(0.5).toFixed(2), p95ms: +pct(0.95).toFixed(2), p99ms: +pct(0.99).toFixed(2),
      onePctLowFps: worstAvg > 0 ? +(1000 / worstAvg).toFixed(2) : 0,
      longFrames50: B.frames.filter(function (d) { return d > 50; }).length,
      longFrames100: B.frames.filter(function (d) { return d > 100; }).length,
    };
  };

  /* ---------- walk loop ---------- */
  function key(type, k) {
    var ev = new KeyboardEvent(type, { key: k, code: k, bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    document.dispatchEvent(ev);
  }
  function hold(k, ms) {
    return new Promise(function (res) {
      key("keydown", k);
      setTimeout(function () { key("keyup", k); res(); }, ms);
    });
  }
  function startWalk() {
    if (!B.walk || B.walking) return;
    B.walking = true;
    (function pace() {
      if (!B.walking) return;
      hold("ArrowRight", 2400)
        .then(function () { return hold("ArrowLeft", 2400); })
        .then(function () { if (B.walking) pace(); })
        .catch(function () { /* ignore */ });
    })();
  }
  B.stopWalk = function () { B.walking = false; key("keyup", "ArrowRight"); key("keyup", "ArrowLeft"); };

  /* ---------- HUD pill ---------- */
  function buildHud() {
    if (document.getElementById("bench-hud")) return;
    var d = document.createElement("div");
    d.id = "bench-hud";
    d.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647;" +
      "font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#d7f0dd;" +
      "background:rgba(6,12,10,.80);border:1px solid rgba(140,220,170,.35);" +
      "border-radius:8px;padding:5px 9px;user-select:none;-webkit-user-select:none;" +
      "touch-action:manipulation;cursor:pointer;max-width:78vw;";
    d.innerHTML = "<b>" + LABEL + "</b> · loading…";
    d.addEventListener("click", function () {
      collapsed = !collapsed;
      render();
    });
    document.body.appendChild(d);
    setInterval(render, 500);
    render();
  }
  var collapsed = false;
  function render() {
    var d = document.getElementById("bench-hud");
    if (!d) return;
    if (B.phase !== "active") {
      d.style.borderRadius = "8px";
      d.innerHTML = "<b>" + LABEL + "</b> · loading…";
      return;
    }
    var s = B.summary();
    if (collapsed) {
      d.style.borderRadius = "999px";
      d.innerHTML = "<b>" + s.curFps + "</b>";
    } else {
      d.style.borderRadius = "8px";
      d.innerHTML = "<b>" + LABEL + "</b> · <b>" + s.curFps + " FPS</b> · avg " + s.avgFps +
        " · " + fmtTime(s.activeMs) +
        "<br><span style='opacity:.65'>load " + (s.loadMs / 1000).toFixed(1) + "s · " +
        s.frames + " frames · 1% low " + s.onePctLowFps + "</span>";
    }
  }
  if (document.body) buildHud();
  else document.addEventListener("DOMContentLoaded", buildHud);
})();
