// Vercel serverless functie: haalt waterhoogte live op bij Rijkswaterstaat en geeft
// één compact JSON-bestand terug. Vercel's CDN bewaart het antwoord 10 minuten.
//
// Bronnen:
// - meting en astronomisch getij: openbare Waterwebservices (DD-API 2.0)
// - verwachting: "rws eindverwachting" uit RWsOS (dezelfde reeks als de RWsOS-viewer,
//   ruim 9 dagen vooruit). Lukt dat niet, dan de 48-uurs verwachting van de Waterwebservices.

const URL = 'https://ddapi20-waterwebservices.rijkswaterstaat.nl/ONLINEWAARNEMINGENSERVICES/OphalenWaarnemingen';
const DAYS_BACK = 2, DAYS_AHEAD = 10, STEP = 10;
const PTS = ['meting', 'verwachting', 'astronomisch'];

const RWSOS = 'https://rwsos.rws.nl/wb-api/dd/2.0/timeseries';

// [weergavenaam, Waterwebservices-code of { procestype: code }, RWsOS-locatiecode]
const LOCATIONS = [
  ['West-Terschelling', 'terschelling.west', 'WTER'],
  ['Vlieland', 'vlieland.haven', 'VLIE'],
  ['Harlingen', 'harlingen.waddenzee', 'HARL'],
  ['Nes Ameland', 'ameland.nes', 'NES'],
  ['Kornwerderzand', 'kornwerderzand.waddenzee.buitenhaven', 'KOBU'],
  ['Oudeschild', 'texel.oudeschild', 'OUDE'],
  ['Den Oever', 'denoever.waddenzee.voorhaven', 'OEBU'],
  ['Den Helder', 'denhelder.marsdiep', 'DENH'],
  ['Holwerd', { meting: 'holwerd.vaargeul', verwachting: 'holwerd.veersteiger', astronomisch: 'holwerd.veersteiger' }, 'HOLW'],
  ['Wierumergronden', 'wierumergronden', 'WIER'],
  ['Lauwersoog', 'lauwersoog.waddenzee', 'LAUW'],
  ['Schiermonnikoog', 'schiermonnikoog.waddenzee', 'SCHI'],
  ['Eemshaven', 'eemshaven.haven', 'EMSH'],
  ['Delfzijl', 'delfzijl', 'DLFZ'],
  ['Nieuwe Statenzijl', 'nieuwestatenzijl.dollard', 'NWST'],
  ['Scheveningen', 'scheveningen', 'SCHE'],
];

const codeFor = (c, pt) => (typeof c === 'string' ? c : c[pt]);
const iso = d => d.toISOString().replace('Z', '+00:00');

async function fetchSeries(code, pt, start, end, T0, N) {
  const body = {
    Locatie: { Code: code },
    AquoPlusWaarnemingMetadata: { AquoMetadata: {
      Compartiment: { Code: 'OW' }, Grootheid: { Code: 'WATHTE' }, ProcesType: pt } },
    Periode: { Begindatumtijd: iso(start), Einddatumtijd: iso(end) },
  };
  let d = null;
  for (let attempt = 0; attempt < 3 && !d; attempt++) {
    try {
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(25000) });
      if (r.status === 204) return null; // geen gegevens voor deze combinatie
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      if (!txt) return null;
      d = JSON.parse(txt);
    } catch (e) {
      if (attempt === 2) { console.error(code, pt, e.message); return null; }
    }
  }
  if (!d || !d.Succesvol) return null;
  const vals = new Array(N).fill(null);
  for (const w of d.WaarnemingenLijst || []) {
    if (w.AquoMetadata?.Hoedanigheid?.Code !== 'NAP') continue;
    for (const m of w.MetingenLijst || []) {
      const v = m.Meetwaarde?.Waarde_Numeriek;
      if (v == null || Math.abs(v) > 5000) continue; // 999999999 = ontbrekend
      const t = Math.floor(Date.parse(m.Tijdstip) / 60000);
      const i = Math.round((t - T0) / STEP);
      if (i >= 0 && i < N) vals[i] = Math.round(v);
    }
  }
  while (vals.length && vals[vals.length - 1] === null) vals.pop();
  const first = vals.findIndex(v => v !== null);
  return first < 0 ? null : { i0: first, v: vals.slice(first) };
}

// "rws eindverwachting" (bron h_6) uit RWsOS, op hetzelfde 10-minutenrooster.
async function fetchRwsos(loc, start, end, T0, N) {
  const z = d => d.toISOString().replace(/\.\d+Z$/, 'Z');
  const url = `${RWSOS}?observationTypeId=WT&sourceName=h_6&locationCode=${loc}&startTime=${z(start)}&endTime=${z(end)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      // Bij storing gaf RWsOS eerder een HTML-pagina terug in plaats van JSON
      if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      const vals = new Array(N).fill(null);
      for (const e of d.results?.[0]?.events || []) {
        if (e.value == null || Math.abs(e.value) > 5000) continue;
        const i = Math.round((Math.floor(Date.parse(e.timeStamp) / 60000) - T0) / STEP);
        if (i >= 0 && i < N) vals[i] = Math.round(e.value);
      }
      while (vals.length && vals[vals.length - 1] === null) vals.pop();
      const first = vals.findIndex(v => v !== null);
      return first < 0 ? null : { i0: first, v: vals.slice(first), src: 'rwsos' };
    } catch (e) {
      if (attempt === 1) console.error('RWsOS', loc, e.message);
    }
  }
  return null;
}

// Voert taken uit met een maximum aantal tegelijk, om de RWS-server te sparen.
async function pool(tasks, size) {
  const out = new Array(tasks.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < tasks.length) { const i = next++; out[i] = await tasks[i](); }
  }));
  return out;
}

export async function buildData() {
  const now = new Date();
  const start = new Date(now.getTime() - DAYS_BACK * 864e5);
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(now.getTime() + DAYS_AHEAD * 864e5);
  const T0 = Math.floor(start.getTime() / 60000);
  const N = Math.floor((end - start) / 60000 / STEP) + 1;

  const tasks = [];
  for (const [, code, rwsos] of LOCATIONS) for (const pt of PTS) {
    if (pt === 'verwachting') {
      tasks.push(async () => (rwsos && await fetchRwsos(rwsos, start, end, T0, N))
        || await fetchSeries(codeFor(code, pt), pt, start, end, T0, N).then(s => s && { ...s, src: 'wws' }));
    } else {
      tasks.push(() => fetchSeries(codeFor(code, pt), pt, start, end, T0, N));
    }
  }
  const res = await pool(tasks, 12);

  const locations = LOCATIONS.map(([name, code, rwsos], k) => {
    const series = {};
    PTS.forEach((pt, n) => { if (res[k * 3 + n]) series[pt] = res[k * 3 + n]; });
    // rwsos: code van de RWsOS-verwachting, zodat controles dezelfde bron kunnen gebruiken
    return { name, code: codeFor(code, 'astronomisch'), rwsos, series };
  });
  return { generated: now.toISOString().replace(/\.\d+Z$/, 'Z'), t0: T0, step: STEP,
    source: 'Rijkswaterstaat Waterwebservices', locations };
}

export default async function handler(req, res) {
  try {
    const data = await buildData();
    const filled = data.locations.filter(l => Object.keys(l.series).length).length;
    if (filled < LOCATIONS.length / 2) throw new Error('Te weinig data van Rijkswaterstaat ontvangen');
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    res.status(200).json(data);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: e.message });
  }
}
