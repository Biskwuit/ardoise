// Ardoise bus relay: holds the PRIM (IDF Mobilités) API key and shares one cached
// request per stop between every phone, so the quota depends on stops watched, not users.
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 8790);
const KEY = process.env.PRIM_API_KEY ?? '';
const TOKEN = process.env.RELAY_TOKEN ?? '';                 // optional shared secret (header x-ardoise-token)
const TTL = Number(process.env.CACHE_SECONDS ?? 45) * 1000;   // one PRIM call per stop per TTL at most
const DAILY_CAP = Number(process.env.DAILY_CAP ?? 20000);     // hard stop well under the PRIM quota
const PER_SECOND = Number(process.env.PER_SECOND ?? 4);
const PRIM = 'https://prim.iledefrance-mobilites.fr/marketplace/stop-monitoring';
const OPEN = 'https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets';

// ---- quota guards ----
let day = new Date().toISOString().slice(0, 10);
let usedToday = 0;
let windowStart = 0;
let inWindow = 0;
function takeQuota() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; usedToday = 0; }
  const now = Date.now();
  if (now - windowStart >= 1000) { windowStart = now; inWindow = 0; }
  if (usedToday >= DAILY_CAP || inWindow >= PER_SECOND) return false;
  usedToday++; inWindow++;
  return true;
}

// ---- small TTL cache with in-flight sharing ----
const cache = new Map(); // key -> { at, ttl, value?, pending? }
async function cached(key, ttl, load) {
  const hit = cache.get(key);
  if (hit?.pending) return hit.pending;
  if (hit && Date.now() - hit.at < hit.ttl) return hit.value;
  const pending = load().then(
    (value) => { cache.set(key, { at: Date.now(), ttl, value }); return value; },
    (err) => { if (hit?.value) { cache.set(key, hit); return { ...hit.value, stale: true }; } cache.delete(key); throw err; },
  );
  cache.set(key, { ...(hit ?? { at: 0, ttl }), pending });
  return pending;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of cache) if (!v.pending && now - v.at > Math.max(v.ttl, 3600e3)) cache.delete(k); }, 600e3).unref();

async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Object.assign(new Error(`upstream ${r.status}`), { status: r.status });
  return r.json();
}

// ---- line names and colours (open data, no key, cached a day) ----
const lines = () => cached('lines', 24 * 3600e3, async () => {
  const m = new Map();
  for (let offset = 0; ; offset += 100) {
    const j = await getJson(`${OPEN}/referentiel-des-lignes/records?select=id_line,shortname_line,transportmode,colourweb_hexa,textcolourweb_hexa&limit=100&offset=${offset}`);
    for (const l of j.results) m.set(l.id_line, { name: l.shortname_line, mode: l.transportmode, color: l.colourweb_hexa ? `#${l.colourweb_hexa}` : undefined, text: l.textcolourweb_hexa ? `#${l.textcolourweb_hexa}` : undefined });
    if (j.results.length < 100 || offset + 100 >= j.total_count) break;
  }
  return m;
});

const val = (x) => (Array.isArray(x) ? x[0]?.value : x?.value) ?? undefined;

async function departures(stop) {
  return cached(`dep:${stop}`, TTL, async () => {
    if (!KEY) throw Object.assign(new Error('PRIM_API_KEY missing'), { status: 503 });
    if (!takeQuota()) throw Object.assign(new Error('relay quota reached'), { status: 429 });
    const ref = `STIF:StopPoint:Q:${stop}:`;
    const j = await getJson(`${PRIM}?MonitoringRef=${encodeURIComponent(ref)}`, { apikey: KEY });
    const visits = j?.Siri?.ServiceDelivery?.StopMonitoringDelivery?.[0]?.MonitoredStopVisit ?? [];
    const ref2line = await lines().catch(() => new Map());
    const out = visits.map((v) => {
      const mvj = v.MonitoredVehicleJourney ?? {};
      const call = mvj.MonitoredCall ?? {};
      const lineRef = val(mvj.LineRef) ?? '';
      const id = lineRef.match(/C\d+/)?.[0];
      const info = (id && ref2line.get(id)) || {};
      return {
        line: info.name ?? val(mvj.PublishedLineName) ?? id ?? '?',
        mode: info.mode,
        color: info.color,
        textColor: info.text,
        destination: val(call.DestinationDisplay) ?? val(mvj.DestinationName) ?? '',
        direction: val(mvj.DirectionName),
        expected: call.ExpectedDepartureTime ?? call.ExpectedArrivalTime,
        aimed: call.AimedDepartureTime ?? call.AimedArrivalTime,
        status: call.DepartureStatus ?? call.ArrivalStatus,
        atStop: call.VehicleAtStop === true,
      };
    }).filter((d) => d.expected || d.aimed)
      .sort((a, b) => Date.parse(a.expected ?? a.aimed) - Date.parse(b.expected ?? b.aimed));
    return { stop, fetchedAt: new Date().toISOString(), departures: out };
  });
}

async function stops(q, lat, lon) {
  const where = lat && lon
    ? `within_distance(arrgeopoint, geom'POINT(${Number(lon)} ${Number(lat)})', 600m)`
    : `search(arrname, "${q.replace(/["\\]/g, '')}")`;
  const key = `stops:${where}`;
  return cached(key, 24 * 3600e3, async () => {
    const u = `${OPEN}/arrets/records?select=arrid,arrname,arrtown,arrtype,arrgeopoint&limit=40&where=${encodeURIComponent(where)}`;
    const j = await getJson(u);
    return { stops: j.results.map((s) => ({ id: s.arrid, name: s.arrname, town: s.arrtown, type: s.arrtype, lat: s.arrgeopoint?.lat, lon: s.arrgeopoint?.lon })) };
  });
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/health') return send(res, 200, { ok: true, keySet: !!KEY, usedToday, dailyCap: DAILY_CAP, cachedEntries: cache.size });
    if (TOKEN && req.headers['x-ardoise-token'] !== TOKEN) return send(res, 401, { error: 'unauthorized' });
    if (url.pathname === '/v1/departures') {
      const stop = url.searchParams.get('stop') ?? '';
      if (!/^\d{1,9}$/.test(stop)) return send(res, 400, { error: 'stop must be a numeric IDFM stop id (arrid)' });
      return send(res, 200, await departures(stop));
    }
    if (url.pathname === '/v1/stops') {
      const q = (url.searchParams.get('q') ?? '').slice(0, 60);
      const lat = url.searchParams.get('lat');
      const lon = url.searchParams.get('lon');
      if (!q && !(lat && lon)) return send(res, 400, { error: 'q or lat/lon required' });
      return send(res, 200, await stops(q, lat, lon));
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(new Date().toISOString(), url.pathname, e.message);
    send(res, e.status === 429 || e.status === 503 ? e.status : 502, { error: e.message });
  }
}).listen(PORT, () => console.log(`ardoise-bus relay on :${PORT} (key ${KEY ? 'set' : 'MISSING'}, ttl ${TTL / 1000}s, cap ${DAILY_CAP}/day)`));
