/* bench-fps v4 — the corrected benchmark counter (Dec 27, 2026).
 *
 * Why v4 exists: the v2/v3 counter produced the Fold reading
 * "60 current / 6.17 avg / 159 samples / 0.05 1% low", which an
 * arithmetic investigation (results/counter-findings.md) showed was
 * dominated by ONE ~20 s suspended interval folded into the averages,
 * a "current" that was only the last 12 callbacks (~200 ms), and a
 * "1% low" that was just the single worst interval restated as FPS.
 *
 * v4 rules:
 *  - Time is classified: an interval counts as GAMEPLAY time only if
 *    the page was visible at both ends and no hidden period overlapped
 *    it. Suspended/hidden time is totalled separately and NEVER folded
 *    into averages. Visible stalls are never trimmed — a real 3 s
 *    visible stall stays in the data and in the worst-interval log.
 *  - "current FPS" = animation callbacks in the trailing 1.0 s of
 *    VISIBLE time (a time window, not a callback count).
 *  - "1% low" is computed over visible intervals only, and only
 *    reported as FPS when the 1% slice holds >= 10 samples; at small
 *    n it reports the worst visible interval in milliseconds instead,
 *    labelled as such.
 *  - Game draws are counted separately from browser callbacks: the
 *    engine increments window.__gameDraws once per actual render, and
 *    v4 reports draw FPS alongside callback FPS.
 *  - The longest interval is logged with its wall-clock timestamp and
 *    the page's visibility state across it.
 *  - The pill sits bottom-center, clear of the D-pad (bottom-right)
 *    and the action buttons (bottom-left) on the phone layout.
 *
 * API (unchanged shape, richer summary):
 *   window.__benchFps.reset()          — zero everything
 *   window.__benchFps.start(name)      — begin a named scenario window
 *   window.__benchFps.stop()           — end it, returns + logs summary
 *   window.__benchFps.summary()        — last scenario summary object
 *   window.__benchFps.state()          — live counters snapshot
 */
(function () {
  if (window.__benchFps && window.__benchFps.v === 4) return;

  var pill = document.createElement("div");
  pill.id = "bench-fps-pill";
  pill.style.cssText =
    "position:fixed;left:50%;transform:translateX(-50%);bottom:10px;z-index:99999;" +
    "background:rgba(8,10,14,.82);color:#cfe8ff;font:11px/1.5 ui-monospace,Menlo,monospace;" +
    "padding:4px 10px;border-radius:8px;border:1px solid rgba(140,190,255,.35);" +
    "pointer-events:none;white-space:nowrap;text-align:center";
  pill.textContent = "bench-fps v4 …";
  function mount() { if (document.body && !pill.isConnected) document.body.appendChild(pill); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);

  var visibleIntervals = [];   // ms, gameplay intervals only
  var suspendedMs = 0;         // total hidden/suspended time
  var suspendedCount = 0;
  var longest = { ms: 0, at: 0, visible: true };      // overall
  var longestVisible = { ms: 0, at: 0 };              // gameplay only
  var visEvents = [];          // {t, state}
  var lastT = performance.now();
  var lastVisible = document.visibilityState;
  var hiddenSinceLast = document.visibilityState !== "visible";
  var visStamps = [];          // timestamps of visible-time callbacks (for trailing window)
  var drawsAtReset = null, drawsNow = null;
  var scenario = null;         // {name, t0, intervalsFrom, suspFrom, drawsFrom}
  var lastSummary = null;
  var totalCallbacks = 0;

  document.addEventListener("visibilitychange", function () {
    visEvents.push({ t: Date.now(), state: document.visibilityState });
    if (document.visibilityState !== "visible") hiddenSinceLast = true;
  });

  function draws() {
    return typeof window.__gameDraws === "number" ? window.__gameDraws : null;
  }

  function loop(now) {
    var dt = now - lastT;
    lastT = now;
    totalCallbacks++;
    var visNow = document.visibilityState;
    var isGameplay = visNow === "visible" && lastVisible === "visible" && !hiddenSinceLast && dt < 60000;
    if (dt > longest.ms) longest = { ms: dt, at: Date.now(), visible: isGameplay };
    if (isGameplay) {
      if (dt > 0) visibleIntervals.push(dt);
      if (dt > longestVisible.ms) longestVisible = { ms: dt, at: Date.now() };
      visStamps.push(now);
    } else if (dt > 0 && visNow !== "visible" || hiddenSinceLast) {
      suspendedMs += dt; suspendedCount++;
    }
    if (visNow === "visible") hiddenSinceLast = false;
    lastVisible = visNow;
    // keep the trailing-window list bounded (2 s of stamps)
    while (visStamps.length && visStamps[0] < now - 2000) visStamps.shift();
    drawsNow = draws();
    updatePill(now);
    requestAnimationFrame(loop);
  }

  function currentFps(now) {
    var cutoff = now - 1000;
    var n = 0;
    for (var i = visStamps.length - 1; i >= 0 && visStamps[i] >= cutoff; i--) n++;
    return n; // callbacks inside the trailing 1.0 s of visible time
  }

  function statsFor(intervals) {
    if (!intervals.length) return null;
    var total = 0, i;
    for (i = 0; i < intervals.length; i++) total += intervals[i];
    var sorted = intervals.slice().sort(function (a, b) { return a - b; });
    var slice = Math.floor(intervals.length * 0.01);
    var low = null;
    if (slice >= 10) {
      var s = 0;
      for (i = intervals.length - slice; i < intervals.length; i++) s += sorted[i];
      low = { fps: 1000 / (s / slice), basis: "1% of intervals (n=" + slice + ")" };
    } else {
      low = { fps: null, worstMs: sorted[sorted.length - 1], basis: "worst interval (1% slice < 10 samples at this n)" };
    }
    return {
      samples: intervals.length,
      activeSeconds: +(total / 1000).toFixed(2),
      avgFps: +(1000 / (total / intervals.length)).toFixed(2),
      low1pct: low,
    };
  }

  function updatePill(now) {
    var s = statsFor(visibleIntervals);
    var txt = "FPS " + currentFps(now) +
      " · avg " + (s ? s.avgFps : "—") +
      " · draws " + (drawsNow === null ? "n/a" : drawsNow) +
      (scenario ? " · " + scenario.name : "");
    if (pill.textContent !== txt) pill.textContent = txt;
  }

  window.__benchFps = {
    v: 4,
    reset: function () {
      visibleIntervals = []; suspendedMs = 0; suspendedCount = 0;
      longest = { ms: 0, at: 0, visible: true }; longestVisible = { ms: 0, at: 0 };
      visEvents = []; visStamps = []; totalCallbacks = 0;
      drawsAtReset = draws(); scenario = null; lastSummary = null;
    },
    start: function (name) {
      scenario = {
        name: name || "scenario", t0: performance.now(),
        intervalsFrom: visibleIntervals.length, suspFrom: suspendedMs,
        suspCountFrom: suspendedCount, drawsFrom: draws(),
        longestFrom: { ms: longestVisible.ms, at: longestVisible.at },
      };
    },
    stop: function () {
      if (!scenario) return lastSummary;
      var iv = visibleIntervals.slice(scenario.intervalsFrom);
      var st = statsFor(iv);
      var d1 = scenario.drawsFrom, d2 = draws();
      lastSummary = {
        scenario: scenario.name,
        wallSeconds: +((performance.now() - scenario.t0) / 1000).toFixed(2),
        callbacks: st ? st.samples : 0,
        activeSeconds: st ? st.activeSeconds : 0,
        avgCallbackFps: st ? st.avgFps : null,
        low1pct: st ? st.low1pct : null,
        draws: (d1 !== null && d2 !== null) ? (d2 - d1) : null,
        drawFps: (d1 !== null && d2 !== null && st && st.activeSeconds > 0)
          ? +(((d2 - d1) / st.activeSeconds)).toFixed(2) : null,
        suspendedSeconds: +(((suspendedMs - scenario.suspFrom) / 1000)).toFixed(2),
        suspendedEvents: suspendedCount - scenario.suspCountFrom,
        longestVisibleIntervalMs: longestVisible.ms,
        longestVisibleAt: longestVisible.at ? new Date(longestVisible.at).toISOString() : null,
      };
      console.log("[bench-fps v4]", JSON.stringify(lastSummary));
      scenario = null;
      return lastSummary;
    },
    summary: function () { return lastSummary; },
    state: function () {
      return {
        totalCallbacks: totalCallbacks,
        visibleIntervals: visibleIntervals.length,
        suspendedSeconds: +(suspendedMs / 1000).toFixed(2),
        longestInterval: { ms: longest.ms, at: longest.at ? new Date(longest.at).toISOString() : null, visible: longest.visible },
        longestVisibleInterval: { ms: longestVisible.ms, at: longestVisible.at ? new Date(longestVisible.at).toISOString() : null },
        visibilityEvents: visEvents.slice(-20),
        draws: drawsNow,
      };
    },
  };

  requestAnimationFrame(loop);
})();
