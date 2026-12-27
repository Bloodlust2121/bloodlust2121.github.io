/* Benchmark boot (gpu-proto-v5): seeds the synthetic local save, pins
 * the renderer for this page, applies ?freeze= / ?frame= capture pins
 * and stamps the page with the build identity from build.json.
 * Test build only — production connections are disabled by the
 * VITE_TEST_BUILD guard inside the bundle itself. */
/* Benchmark boot (gpu-bench-v2): seeds the synthetic local save.
 * Runs before the game module. Test build only — production connections
 * are disabled by the VITE_TEST_BUILD guard in the bundle itself. */
try { localStorage.setItem("pokemon-world-live-saves-v1", "{\"v\":1,\"slots\":[{\"slot\":1,\"summary\":\"BENCH · Fernwood Forest · 3 badges · Party Lv24\",\"updatedAt\":\"2026-12-27T05:07:48.752Z\",\"state\":\"{\\\"version\\\":1,\\\"playerName\\\":\\\"BENCH\\\",\\\"appearance\\\":\\\"player\\\",\\\"starterDex\\\":25,\\\"mapId\\\":\\\"fernwood\\\",\\\"x\\\":28,\\\"y\\\":12,\\\"dir\\\":\\\"down\\\",\\\"party\\\":[{\\\"dex\\\":25,\\\"level\\\":24,\\\"xp\\\":13824,\\\"hp\\\":58,\\\"status\\\":null,\\\"moves\\\":[{\\\"id\\\":\\\"thunderbolt\\\",\\\"pp\\\":15},{\\\"id\\\":\\\"quick-attack\\\",\\\"pp\\\":30},{\\\"id\\\":\\\"thunder-wave\\\",\\\"pp\\\":20},{\\\"id\\\":\\\"slam\\\",\\\"pp\\\":20}],\\\"knownMoves\\\":[\\\"thunderbolt\\\",\\\"quick-attack\\\",\\\"thunder-wave\\\",\\\"slam\\\"],\\\"uid\\\":\\\"mmy4pm9e112zbuj\\\"},{\\\"dex\\\":133,\\\"level\\\":18,\\\"xp\\\":5832,\\\"hp\\\":53,\\\"status\\\":null,\\\"moves\\\":[{\\\"id\\\":\\\"take-down\\\",\\\"pp\\\":20},{\\\"id\\\":\\\"bite\\\",\\\"pp\\\":25},{\\\"id\\\":\\\"quick-attack\\\",\\\"pp\\\":30},{\\\"id\\\":\\\"sand-attack\\\",\\\"pp\\\":15}],\\\"knownMoves\\\":[\\\"take-down\\\",\\\"bite\\\",\\\"quick-attack\\\",\\\"sand-attack\\\"],\\\"uid\\\":\\\"mmy4pm9e12iye6a\\\"},{\\\"dex\\\":43,\\\"level\\\":16,\\\"xp\\\":4096,\\\"hp\\\":45,\\\"status\\\":null,\\\"moves\\\":[{\\\"id\\\":\\\"solar-beam\\\",\\\"pp\\\":10},{\\\"id\\\":\\\"acid\\\",\\\"pp\\\":30},{\\\"id\\\":\\\"petal-dance\\\",\\\"pp\\\":10},{\\\"id\\\":\\\"sleep-powder\\\",\\\"pp\\\":15}],\\\"knownMoves\\\":[\\\"solar-beam\\\",\\\"acid\\\",\\\"petal-dance\\\",\\\"sleep-powder\\\"],\\\"uid\\\":\\\"mmy4pm9e23osfdw\\\"}],\\\"box\\\":[],\\\"bag\\\":{\\\"potion\\\":5,\\\"super-potion\\\":3,\\\"antidote\\\":2},\\\"money\\\":5000,\\\"badges\\\":[\\\"quarry\\\",\\\"tide\\\",\\\"dynamo\\\"],\\\"flags\\\":{\\\"prologueV2\\\":true,\\\"starter\\\":true,\\\"moonMoved\\\":true,\\\"forestAmbush\\\":true,\\\"badgeKeyIntro\\\":true},\\\"defeatedTrainers\\\":{},\\\"seen\\\":{\\\"25\\\":true,\\\"43\\\":true,\\\"133\\\":true},\\\"caught\\\":{\\\"25\\\":true,\\\"43\\\":true,\\\"133\\\":true},\\\"visitedTowns\\\":[\\\"petalshade\\\",\\\"granite\\\",\\\"mistral\\\",\\\"voltspur\\\",\\\"fernwick\\\"],\\\"visitedMaps\\\":[\\\"petalshade\\\",\\\"route1\\\",\\\"granite\\\",\\\"route2\\\",\\\"mistral\\\",\\\"route3\\\",\\\"voltspur\\\",\\\"fernwood\\\",\\\"fernwick\\\"],\\\"partnerIndex\\\":0,\\\"gear\\\":{\\\"owned\\\":[],\\\"sets\\\":{\\\"tank\\\":{},\\\"healer\\\":{},\\\"dps\\\":{}},\\\"nextUid\\\":1,\\\"pity\\\":0},\\\"talents\\\":{\\\"spec\\\":null,\\\"spent\\\":{}},\\\"lastCenter\\\":{\\\"mapId\\\":\\\"fernwick\\\",\\\"x\\\":9,\\\"y\\\":15},\\\"playSeconds\\\":0,\\\"champion\\\":false,\\\"repelSteps\\\":100000}\"}]}"); } catch (e) {}

try { localStorage.setItem("auralis-dev-renderer", "pixi"); } catch (e) {}
(function () {
  var q = new URLSearchParams(location.search);
  var fz = {};
  if (q.get("freeze") !== null) fz.minutesAbs = parseFloat(q.get("freeze"));
  if (q.get("frame") !== null) fz.frame = parseFloat(q.get("frame"));
  if (Object.keys(fz).length) window.__benchFreeze = fz;
  fetch("./build.json").then(function (r) { return r.json(); }).then(function (b) {
    window.__buildInfo = b;
    document.title = "Pokémon World — GPU · Pixi bench · " + b.buildId;
    var d = document.createElement("div");
    d.id = "bench-build-stamp";
    d.style.cssText = "position:fixed;top:6px;left:6px;z-index:99998;background:rgba(8,10,14,.78);color:#9fd0a8;font:10px/1.4 ui-monospace,Menlo,monospace;padding:3px 7px;border-radius:6px;pointer-events:none";
    d.textContent = b.buildId + " · GPU · Pixi";
    (document.body ? document.body.appendChild(d) : document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(d); }));
  }).catch(function () {});
})();
window.__benchBootT = performance.now();
