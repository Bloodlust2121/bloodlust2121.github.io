/* Pokémon World — benchmark harness v3 (bench-fps.js)
 * Ships ONLY with the gpu-bench-v3 test pages. Not part of the game.
 *
 * v2 core kept: hard LOADING vs ACTIVE split (frames counted only from
 * the first scene frame; loadMs separate), collapsible pill, automated
 * walk loop on the Canvas page, window.__bench { frames[], stamps[],
 * buckets[], marks, summary() }.
 *
 * v3 adds:
 *  (a) frame-time stats in summary(): mean, p50, p95, p99, 1% low FPS,
 *      long-frame counts (>50 ms, >100 ms).
 *  (b) memory sampling: performance.memory (Chromium) 1x/s into
 *      memBuckets[] {t, usedJSHeapSize}; summary() reports
 *      memStart/memEnd/memPeak/memGrowth (nulls where unavailable).
 *  (c) SCENARIO PROTOCOL via ?scenario=<move|grass|rain|crowd>:
 *      a named 60 s measurement window after ACTIVE starts; the frozen
 *      per-scenario result lands in window.__bench.scenarios[name]
 *      and on the pill's status line. ?scenarioSecs=<n> overrides the
 *      window length (verification only; protocol default is 60).
 *  (d) SUSTAINED MODE via ?sustained=1 (600 s) or ?sustained=<seconds>:
 *      walk loop throughout, FPS in 10 s buckets + memory 1x/s; at
 *      completion an end-of-run overlay + window.__bench.sustained.
 *  (e) ?pill=0 hides the pill entirely (clean screenshots).
 *
 * Canvas rain scenario: the game's weather is deterministic
 * (src/weather.ts + src/clock.ts — replicated in tools/spells.mjs).
 * gameMinutesAbsolute starts at 510 at page load, +1 game-min per real
 * second; spells are 150 game-min. For the rain climate the first wet
 * spell offering >=60 s after load is spell 9 (abs 1350-1500, i.e.
 * 840-990 s after load, intensity 0.7053). The harness therefore WAITS
 * (player idle) until that spell, then measures 60 s inside it and
 * records spell index + intensity. The Pixi page must be driven with
 * the SAME intensity (0.7053) via ?weather=rain&intensity=0.7053 or
 * __benchScene.setWeather('rain', 0.7053).
 */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search);
  try {
    var sq = new URL(document.currentScript.src).searchParams;
    sq.forEach(function (v, k) { qs.set(k, v); });
  } catch (e) { /* page query only */ }
  var LABEL = qs.get("renderer") || "CANVAS 2D";
  var SCENE = qs.get("mode") === "scene"; // pixi page: scene flags readiness itself
  var PILL = qs.get("pill") !== "0";
  var SCENARIO = (qs.get("scenario") || "").toLowerCase() || null;
  var SCENARIO_SECS = parseFloat(qs.get("scenarioSecs") || "60") || 60;
  var SUSTAINED = 0;
  if (qs.has("sustained")) { var sv = parseFloat(qs.get("sustained")); SUSTAINED = qs.get("sustained") === "1" || isNaN(sv) ? 600 : sv; }
  var WALK = qs.get("walk") !== "0" && !SCENE;
  var bootT = performance.now();

  /* ---------- weather spell replication (weather.ts, verbatim math) ---------- */
  function hash01(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function spellAt(spell, climate) {
    var seed = spell * 2 + (climate === "snow" ? 1 : 0);
    var roll = hash01(seed * 7919 + 17);
    var chance = climate === "snow" ? 0.42 : 0.34;
    return { wet: roll < chance, intensity: 0.45 + 0.55 * hash01(seed * 104729 + 31) };
  }
  var SPELL_MIN = 150, START_MIN = 510;
  // First wet spell (rain climate) offering >= SCENARIO_SECS after load.
  function firstWetWindow(needSecs) {
    var sp = Math.floor(START_MIN / SPELL_MIN);
    for (var i = 0; i < 64; i++, sp++) {
      var s = spellAt(sp, "rain");
      var t0 = sp * SPELL_MIN - START_MIN, t1 = t0 + SPELL_MIN;
      var from = Math.max(t0, 0);
      if (s.wet && t1 - from >= needSecs) return { spell: sp, intensity: s.intensity, startSec: from, endSec: t1 };
    }
    return null;
  }
  var RAIN_WINDOW = firstWetWindow(SCENARIO_SECS); // {spell:9, intensity:0.7053, startSec:840, endSec:990} at 60 s

  /* ---------- frame stats helper ---------- */
  function statsFor(frames, durationMs) {
    if (!frames.length) return { frames: 0, avgFps: 0, meanMs: 0, p50ms: 0, p95ms: 0, p99ms: 0, onePctLowFps: 0, longFrames50: 0, longFrames100: 0 };
    var sorted = frames.slice().sort(function (a, b) { return a - b; });
    function pct(p) { return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]; }
    var sum = frames.reduce(function (a, b) { return a + b; }, 0);
    var worst = sorted.slice(-Math.max(1, Math.floor(sorted.length * 0.01)));
    var worstAvg = worst.reduce(function (a, b) { return a + b; }, 0) / worst.length;
    return {
      frames: frames.length,
      avgFps: durationMs > 0 ? +(frames.length / (durationMs / 1000)).toFixed(2) : 0,
      meanMs: +(sum / frames.length).toFixed(2),
      p50ms: +pct(0.5).toFixed(2), p95ms: +pct(0.95).toFixed(2), p99ms: +pct(0.99).toFixed(2),
      onePctLowFps: worstAvg > 0 ? +(1000 / worstAvg).toFixed(2) : 0,
      longFrames50: frames.filter(function (d) { return d > 50; }).length,
      longFrames100: frames.filter(function (d) { return d > 100; }).length,
    };
  }

  var B = {
    version: 3,
    phase: "boot",
    frames: [], stamps: [], buckets: [], memBuckets: [],
    marks: { boot: bootT, pressStart: 0, continueClick: 0, canvasSeen: 0, activeStart: 0 },
    loadMs: 0, walk: WALK, walking: false,
    scenarios: {}, scenarioState: null, sustained: null,
    params: { renderer: LABEL, scene: SCENE, scenario: SCENARIO, scenarioSecs: SCENARIO_SECS, sustainedSecs: SUSTAINED },
  };
  window.__bench = B;

  /* ---------- auto-load (canvas page only) ---------- */
  function findBtn(re) {
    var els = document.querySelectorAll("button");
    for (var i = 0; i < els.length; i++) { if (re.test((els[i].textContent || "").toUpperCase())) return els[i]; }
    return null;
  }
  var clickedStart = false, clickedContinue = false;
  var clickTimer = SCENE ? null : setInterval(function () {
    try {
      if (!clickedStart) { var ps = findBtn(/PRESS START/); if (ps) { ps.click(); clickedStart = true; B.marks.pressStart = performance.now(); return; } }
      if (!clickedContinue) { var c = findBtn(/CONTINUE\s*·\s*SLOT 1/); if (c) { c.click(); clickedContinue = true; B.marks.continueClick = performance.now(); } }
      if (clickedContinue) clearInterval(clickTimer);
    } catch (e) { /* never break the game */ }
  }, 200);

  /* ---------- FPS engine ---------- */
  var lastT = 0, flowCount = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    if (B.phase === "active") {
      if (lastT > 0) { B.frames.push(t - lastT); B.stamps.push(t); }
      lastT = t; return;
    }
    if (SCENE) { if (!B.marks.canvasSeen && window.__sceneReady) B.marks.canvasSeen = t; }
    else if (clickedContinue && !B.marks.canvasSeen) {
      var cv = document.querySelector("canvas");
      if (cv && cv.width >= 300) B.marks.canvasSeen = t;
    }
    if (B.marks.canvasSeen && ++flowCount >= 1) {
      B.phase = "active"; B.marks.activeStart = t; B.loadMs = t; lastT = t;
      setTimeout(onActive, 100);
    }
  }
  requestAnimationFrame(loop);

  /* ---------- memory sampling (1x/s, ACTIVE only) ---------- */
  function sampleMem() {
    var used = (performance.memory && typeof performance.memory.usedJSHeapSize === "number") ? performance.memory.usedJSHeapSize : null;
    B.memBuckets.push({ t: +((performance.now() - B.marks.activeStart) / 1000).toFixed(1), usedJSHeapSize: used });
  }
  function memSummary() {
    var vals = B.memBuckets.map(function (m) { return m.usedJSHeapSize; }).filter(function (v) { return v != null; });
    if (!vals.length) return { memStart: null, memEnd: null, memPeak: null, memGrowth: null };
    return { memStart: vals[0], memEnd: vals[vals.length - 1], memPeak: Math.max.apply(null, vals), memGrowth: vals[vals.length - 1] - vals[0] };
  }

  function curFps() {
    var n = Math.min(12, B.frames.length); if (!n) return 0;
    var sum = 0; for (var i = 0; i < n; i++) sum += B.frames[B.frames.length - 1 - i];
    return Math.round(1000 / (sum / n));
  }
  function fmtTime(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  B.summary = function () {
    var now = performance.now();
    var activeMs = B.phase === "active" ? now - B.marks.activeStart : 0;
    var st = statsFor(B.frames, activeMs);
    var bucketsFps = [];
    for (var i = 0; i < B.stamps.length; i++) { var b = Math.floor((B.stamps[i] - B.marks.activeStart) / 1000); bucketsFps[b] = (bucketsFps[b] || 0) + 1; }
    var mem = memSummary();
    return {
      label: LABEL, loadMs: Math.round(B.loadMs), activeMs: Math.round(activeMs),
      frames: st.frames, avgFps: st.avgFps, curFps: curFps(),
      meanMs: st.meanMs, p50ms: st.p50ms, p95ms: st.p95ms, p99ms: st.p99ms,
      onePctLowFps: st.onePctLowFps, longFrames50: st.longFrames50, longFrames100: st.longFrames100,
      bucketsFps: bucketsFps,
      memStart: mem.memStart, memEnd: mem.memEnd, memPeak: mem.memPeak, memGrowth: mem.memGrowth,
    };
  };

  /* ---------- synthetic keys + walk loop ---------- */
  function key(type, k) {
    var ev = new KeyboardEvent(type, { key: k, code: k, bubbles: true, cancelable: true });
    window.dispatchEvent(ev); document.dispatchEvent(ev);
  }
  function hold(k, ms) { return new Promise(function (res) { key("keydown", k); setTimeout(function () { key("keyup", k); res(); }, ms); }); }
  function startWalk() {
    if (!B.walk || B.walking) return;
    B.walking = true;
    (function pace() {
      if (!B.walking) return;
      hold("ArrowRight", 2400).then(function () { return hold("ArrowLeft", 2400); })
        .then(function () { if (B.walking) pace(); }).catch(function () {});
    })();
  }
  B.stopWalk = function () { B.walking = false; ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].forEach(function (k) { key("keyup", k); }); };
  // On the Pixi page the walk is the page's own autopilot; the harness only measures.

  /* ---------- scenario protocol ---------- */
  function activeSec() { return (performance.now() - B.marks.activeStart) / 1000; }
  function runScenario() {
    if (!SCENARIO) { if (B.walk) setTimeout(startWalk, 1400); return; }
    var name = SCENARIO;
    var state = { name: name, phase: "setup", windowSecs: SCENARIO_SECS, notes: "" };
    B.scenarioState = state;
    var frameStart = 0, t0 = 0, extra = {};

    function beginWindow() {
      state.phase = "measuring"; frameStart = B.frames.length; t0 = performance.now();
      state.windowStartActiveSec = +activeSec().toFixed(1);
      setTimeout(finishWindow, SCENARIO_SECS * 1000);
    }
    function finishWindow() {
      var slice = B.frames.slice(frameStart);
      var st = statsFor(slice, performance.now() - t0);
      var mem = memSummary();
      var result = Object.assign({
        scenario: name, label: LABEL, loadMs: Math.round(B.loadMs),
        windowSecs: SCENARIO_SECS, windowStartActiveSec: state.windowStartActiveSec,
        sceneInfo: (typeof window.__benchSceneInfo !== "undefined") ? window.__benchSceneInfo : null,
      }, st, mem, extra, { notes: state.notes });
      B.scenarios[name] = result; state.phase = "done"; state.result = result;
      B.stopWalk();
    }

    if (name === "move") {
      state.notes = "Standard autopilot walk loop (right 2.4 s / left 2.4 s along the pond path from (28,12)); Canvas via harness synthetic keys, Pixi via the page's own autopilot.";
      if (!SCENE && B.walk) startWalk();
      beginWindow();
    } else if (name === "crowd") {
      state.notes = "Default bench frame at (28,12): player + partner orb + Lass Fern + Birder Skye on/near screen (known cast). Player held still; window labelled only.";
      extra.charactersOnScreen = (window.__benchSceneInfo && window.__benchSceneInfo.characters) || null;
      extra.knownCast = ["player (BENCH)", "partner orb (Pikachu)", "Lass Fern", "Birder Skye"];
      B.stopWalk(); beginWindow();
    } else if (name === "grass") {
      if (SCENE) {
        var tries = 0;
        var iv = setInterval(function () {
          tries++;
          if (window.__benchScene && typeof window.__benchScene.gotoScenario === "function") {
            try { window.__benchScene.gotoScenario("grass"); } catch (e) {}
            clearInterval(iv); state.notes = "Pixi: page __benchScene.gotoScenario('grass') invoked (encounter-grass field west of the path, 'g' columns ~x=24 and field west of x=20).";
            beginWindow();
          } else if (tries > 25) { clearInterval(iv); state.notes = "Pixi: __benchScene.gotoScenario NOT exposed by this page build — window measured at the default bench frame; treat as move-equivalent, gap documented in README."; beginWindow(); }
        }, 400);
      } else {
        // Canvas: BEST-EFFORT synthetic-key navigation from (28,12):
        // hold Left to reach the grass column (~x=24), then alternate
        // Up/Down through the column for the whole window. Headless
        // reliability is limited (tile-step movement, NPC/water blocks);
        // see README gap note.
        state.notes = "Canvas: best-effort key script — ArrowLeft 4.8 s toward x≈24 grass column, then ArrowUp/ArrowDown 3 s alternating through the column for the window.";
        state.phase = "navigating";
        hold("ArrowLeft", 4800).then(function () {
          beginWindow();
          (function ud() {
            if (state.phase !== "measuring") return;
            hold("ArrowUp", 3000).then(function () { return hold("ArrowDown", 3000); })
              .then(function () { if (state.phase === "measuring") ud(); }).catch(function () {});
          })();
        });
      }
    } else if (name === "rain") {
      if (SCENE) {
        var inten = parseFloat(qs.get("intensity") || (RAIN_WINDOW ? RAIN_WINDOW.intensity : 0.7053));
        if (window.__benchScene && typeof window.__benchScene.setWeather === "function") {
          try { window.__benchScene.setWeather("rain", inten); } catch (e) {}
          state.notes = "Pixi: __benchScene.setWeather('rain', " + inten + ") — same intensity as the Canvas spell-9 schedule.";
        } else {
          state.notes = "Pixi: setWeather NOT exposed — page must carry ?weather=rain&intensity=" + inten + " on its own URL (the protocol runner does this). Window measured regardless; verify rain visually on the still.";
        }
        extra.weather = { kind: "rain", intensity: inten, matchedSpell: RAIN_WINDOW ? RAIN_WINDOW.spell : null };
        beginWindow();
      } else {
        // Canvas: wait for the game's own deterministic wet spell.
        // Clock runs from page load: absMin = 510 + secondsSinceLoad.
        var w = RAIN_WINDOW;
        extra.weather = { kind: "rain", spell: w.spell, intensity: +w.intensity.toFixed(4), spellWindowSecAfterLoad: [w.startSec, w.endSec] };
        state.notes = "Canvas: waiting for deterministic wet spell " + w.spell + " (abs " + (w.spell * 150) + "-" + (w.spell * 150 + 150) + ", " + w.startSec + "-" + w.endSec + " s after load, intensity " + w.intensity.toFixed(4) + ") per weather.ts/clock.ts replication (tools/spells.mjs). Player idle during the wait; frames before the window are NOT part of the scenario result.";
        state.phase = "waiting-for-rain"; state.rainWindow = extra.weather;
        B.stopWalk();
        var waitMs = Math.max(0, (w.startSec - performance.now() / 1000) * 1000);
        state.waitSecPlanned = +(waitMs / 1000).toFixed(1);
        setTimeout(function () { state.waitedSec = +((performance.now() / 1000) - 0).toFixed(1); beginWindow(); }, waitMs);
      }
    } else {
      state.notes = "Unknown scenario name — measuring a plain window.";
      beginWindow();
    }
  }

  /* ---------- sustained mode ---------- */
  function runSustained() {
    var total = SUSTAINED, frameStart = B.frames.length, t0 = performance.now();
    var sust = { buckets: [], mem: B.memBuckets, summary: null, totalSecs: total };
    B.sustained = sust;
    if (!SCENE && B.walk) startWalk();
    var iv = setInterval(function () {
      var el = (performance.now() - t0) / 1000;
      // close out 10 s buckets
      while (sust.buckets.length < Math.floor(el / 10)) {
        var bIdx = sust.buckets.length, bStart = B.marks.activeStart + (performance.now() - t0 - el * 1000) / 1; // unused guard
        var fromStamp = t0 + bIdx * 10000, toStamp = fromStamp + 10000;
        var cnt = B.stamps.filter(function (s) { return s >= fromStamp && s < toStamp; }).length;
        sust.buckets.push({ t: bIdx * 10, fps: +(cnt / 10).toFixed(2), frames: cnt });
      }
      if (el >= total) {
        clearInterval(iv); B.stopWalk();
        var slice = B.frames.slice(frameStart);
        var st = statsFor(slice, performance.now() - t0);
        var mem = memSummary();
        var first = sust.buckets[0], last = sust.buckets[sust.buckets.length - 1];
        var degr = first && last && first.fps > 0 ? +(((first.fps - last.fps) / first.fps) * 100).toFixed(1) : null;
        sust.summary = Object.assign({ label: LABEL, loadMs: Math.round(B.loadMs), totalSecs: total, startBucketFps: first ? first.fps : null, endBucketFps: last ? last.fps : null, degradationPct: degr }, st, mem);
        showSustainedOverlay(sust.summary);
      }
    }, 1000);
  }
  function showSustainedOverlay(s) {
    if (!PILL || !document.body) return;
    var d = document.createElement("div");
    d.id = "bench-sustained-overlay";
    d.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;font:13px/1.6 ui-monospace,Menlo,Consolas,monospace;color:#e6f5ea;background:rgba(6,12,10,.92);border:1px solid rgba(140,220,170,.5);border-radius:10px;padding:16px 20px;max-width:88vw;";
    d.innerHTML = "<b>SUSTAINED RUN COMPLETE — " + s.label + "</b><br>" +
      "duration " + s.totalSecs + "s · frames " + s.frames + " · avg " + s.avgFps + " FPS · 1% low " + s.onePctLowFps + "<br>" +
      "start bucket " + s.startBucketFps + " FPS → end bucket " + s.endBucketFps + " FPS · degradation " + (s.degradationPct == null ? "n/a" : s.degradationPct + "%") + "<br>" +
      "memory start " + (s.memStart == null ? "n/a" : (s.memStart / 1048576).toFixed(1) + " MB") + " → end " + (s.memEnd == null ? "n/a" : (s.memEnd / 1048576).toFixed(1) + " MB") + " · growth " + (s.memGrowth == null ? "n/a" : (s.memGrowth / 1048576).toFixed(1) + " MB") + " · peak " + (s.memPeak == null ? "n/a" : (s.memPeak / 1048576).toFixed(1) + " MB");
    document.body.appendChild(d);
  }

  function onActive() {
    sampleMem(); setInterval(sampleMem, 1000);
    if (SUSTAINED > 0) runSustained();
    else if (SCENARIO) runScenario();
    else if (B.walk) setTimeout(startWalk, 1400);
  }

  /* ---------- HUD pill ---------- */
  var collapsed = false;
  function buildHud() {
    if (!PILL || document.getElementById("bench-hud")) return;
    var d = document.createElement("div");
    d.id = "bench-hud";
    d.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647;font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#d7f0dd;background:rgba(6,12,10,.80);border:1px solid rgba(140,220,170,.35);border-radius:8px;padding:5px 9px;user-select:none;-webkit-user-select:none;touch-action:manipulation;cursor:pointer;max-width:78vw;";
    d.innerHTML = "<b>" + LABEL + "</b> · loading…";
    d.addEventListener("click", function () { collapsed = !collapsed; render(); });
    document.body.appendChild(d);
    setInterval(render, 500); render();
  }
  function statusLine() {
    if (B.sustained && !B.sustained.summary) return "sustained " + Math.floor((performance.now() - B.marks.activeStart) / 1000) + "/" + SUSTAINED + "s";
    if (B.sustained && B.sustained.summary) return "sustained done · degr " + B.sustained.summary.degradationPct + "%";
    var st = B.scenarioState;
    if (!st) return "";
    if (st.phase === "done" && st.result) return "scenario " + st.name + ": avg " + st.result.avgFps + " · 1% low " + st.result.onePctLowFps;
    if (st.phase === "waiting-for-rain") return "scenario rain: waiting for spell " + (st.rainWindow ? st.rainWindow.spell : "?") + " (" + Math.max(0, Math.round((st.rainWindow ? st.rainWindow.spellWindowSecAfterLoad[0] : 0) - performance.now() / 1000)) + "s)";
    return "scenario " + st.name + ": " + st.phase + (st.phase === "measuring" ? " " + Math.floor(activeSec() - (st.result ? 0 : (st.windowStartActiveSec || 0))) + "/" + SCENARIO_SECS + "s" : "");
  }
  function render() {
    var d = document.getElementById("bench-hud"); if (!d) return;
    if (B.phase !== "active") { d.innerHTML = "<b>" + LABEL + "</b> · loading…"; return; }
    var s = B.summary();
    if (collapsed) { d.style.borderRadius = "999px"; d.innerHTML = "<b>" + s.curFps + "</b>"; return; }
    d.style.borderRadius = "8px";
    var sl = statusLine();
    d.innerHTML = "<b>" + LABEL + "</b> · <b>" + s.curFps + " FPS</b> · avg " + s.avgFps + " · " + fmtTime(s.activeMs) +
      "<br><span style='opacity:.65'>load " + (s.loadMs / 1000).toFixed(1) + "s · " + s.frames + " frames · 1% low " + s.onePctLowFps + "</span>" +
      (sl ? "<br><span style='opacity:.85'>" + sl + "</span>" : "");
  }
  if (PILL) { if (document.body) buildHud(); else document.addEventListener("DOMContentLoaded", buildHud); }
})();
