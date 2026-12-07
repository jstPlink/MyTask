// Scarica il catalogo di «Scopri» in web/public/catalogo.json (non va su GitHub). Si lancia con `npm run catalogo`.
// Chiavi nel file .env.catalogo alla radice del progetto: TMDB_KEY (film, serie, anime) e RAWG_KEY (videogiochi).
import { writeFile } from 'node:fs/promises';

const { TMDB_KEY, RAWG_KEY } = process.env;
if (!TMDB_KEY || !RAWG_KEY) {
  console.error('Mancano le chiavi: scrivi TMDB_KEY=… e RAWG_KEY=… nel file .env.catalogo (vedi docs/DOCUMENTAZIONE.md).');
  process.exit(1);
}
const USCITA = new URL('../../web/public/catalogo.json', import.meta.url);
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function leggi(url, intestazioni = {}) {
  for (let volta = 1; ; volta++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'MyTask-catalogo/1.0', ...intestazioni } });
    if (r.ok) return r.json();
    // l'indirizzo contiene la chiave: nei messaggi va solo il percorso
    if (volta >= 4 || (r.status < 500 && r.status !== 429)) throw new Error(`${r.status} da ${new URL(url).host}${new URL(url).pathname}`);
    await pausa(volta * 3000);
  }
}

// --- TMDB: la chiave breve va nell'indirizzo, il token lungo nell'intestazione
function tmdb(percorso, parametri = {}) {
  const lungo = TMDB_KEY.length > 40;
  const q = new URLSearchParams({ language: 'it-IT', ...parametri, ...(lungo ? {} : { api_key: TMDB_KEY }) });
  return leggi(`https://api.themoviedb.org/3${percorso}?${q}`, lungo ? { Authorization: `Bearer ${TMDB_KEY}` } : {});
}

/** Le `quanti` voci più votate che hanno una descrizione in italiano. */
async function daTmdb(tipo, quanti, filtri, categoria, generi, escludi = () => false) {
  const voci = [];
  for (let page = 1; voci.length < quanti && page <= 500; page++) {
    const r = await tmdb(`/discover/${tipo}`, { sort_by: 'vote_count.desc', include_adult: 'false', ...filtri, page });
    for (const x of r.results) {
      if (voci.length >= quanti || !x.overview?.trim() || escludi(x)) continue;
      const data = x.release_date ?? x.first_air_date;
      voci.push({
        c: categoria, titolo: x.title ?? x.name, anno: data ? Number(data.slice(0, 4)) : undefined,
        genere: x.genre_ids.slice(0, 2).map((id) => generi.get(id)).filter(Boolean).join(', ') || undefined,
        descrizione: x.overview.trim(), immagine: x.poster_path ? `https://image.tmdb.org/t/p/w185${x.poster_path}` : undefined,
      });
    }
    if (page >= r.total_pages) break;
  }
  return voci;
}

const generiDi = async (tipo) => new Map((await tmdb(`/genre/${tipo}/list`)).genres.map((g) => [g.id, g.name]));
const anime = (x) => x.original_language === 'ja' && x.genre_ids.includes(16);

async function filmESerie() {
  const gf = await generiDi('movie');
  const gs = await generiDi('tv');
  const film = [
    ...await daTmdb('movie', 450, { 'primary_release_date.gte': '1996-01-01' }, 'film', gf),
    ...await daTmdb('movie', 50, { 'primary_release_date.lte': '1995-12-31' }, 'film', gf),
  ];
  console.log(`Film: ${film.length}`);
  const noTv = { without_genres: '10763,10764,10767' }; // notiziari, reality, talk show
  const serie = [
    ...await daTmdb('tv', 225, { ...noTv, 'first_air_date.gte': '1996-01-01' }, 'serie', gs, anime),
    ...await daTmdb('tv', 25, { ...noTv, 'first_air_date.lte': '1995-12-31' }, 'serie', gs, anime),
  ];
  console.log(`Serie TV: ${serie.length}`);
  const soloAnime = { with_genres: '16', with_original_language: 'ja' };
  const an = [
    ...await daTmdb('tv', 90, { ...soloAnime, 'first_air_date.gte': '1996-01-01' }, 'serie', gs),
    ...await daTmdb('tv', 10, { ...soloAnime, 'first_air_date.lte': '1995-12-31' }, 'serie', gs),
  ];
  console.log(`Anime: ${an.length}`);
  return [...film, ...serie, ...an];
}

// --- RAWG per l'elenco dei giochi; la descrizione si prende da Wikipedia italiana, se c'è, altrimenti da RAWG (in inglese)
const rawg = (percorso, parametri = {}) => leggi(`https://api.rawg.io/api${percorso}?${new URLSearchParams({ ...parametri, key: RAWG_KEY })}`);
const semplice = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

async function daWikipedia(titolo) {
  const q = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${titolo} videogioco`, gsrlimit: '3', prop: 'extracts', exintro: '1', explaintext: '1', exlimit: '3' });
  const r = await leggi(`https://it.wikipedia.org/w/api.php?${q}`).catch(() => undefined);
  const pagina = Object.values(r?.query?.pages ?? {}).find((p) => semplice(p.title.replace(/\(.*\)/, '')) === semplice(titolo) && /videogioco/i.test(p.extract ?? ''));
  return pagina?.extract.replace(/\s+/g, ' ').trim().slice(0, 700);
}

// nome mostrato → nome della piattaforma su RAWG; le altre console stanno tutte nell'ultimo 10%
const ALTRE = ['PlayStation 5', 'PlayStation 4', 'PlayStation 3', 'PlayStation', 'Xbox Series S/X', 'Xbox One', 'Xbox 360', 'Wii', 'Wii U', 'Nintendo DS', 'PSP', 'PS Vita', 'SNES', 'Nintendo 64', 'GameCube'];
const GRUPPI = [['PS2', ['PlayStation 2'], 50], ['3DS', ['Nintendo 3DS'], 50], ['Switch', ['Nintendo Switch'], 100], [undefined, ALTRE, 50], ['PC', ['PC'], 250]];

async function giochi() {
  const piattaforme = new Map((await rawg('/platforms', { page_size: '60' })).results.map((p) => [p.name, p.id]));
  const presi = new Set();
  const voci = [];
  for (const [nome, nomiRawg, quanti] of GRUPPI) {
    const ids = nomiRawg.map((n) => piattaforme.get(n)).filter(Boolean);
    if (!ids.length) throw new Error(`Piattaforma non trovata su RAWG: ${nomiRawg.join(', ')}`);
    const elenco = [];
    for (let page = 1; elenco.length < quanti && page <= 40; page++) {
      const r = await rawg('/games', { platforms: ids.join(','), ordering: '-added', page_size: '40', page: String(page) });
      for (const g of r.results) if (elenco.length < quanti && !presi.has(g.id)) { presi.add(g.id); elenco.push(g); }
      if (!r.next) break;
    }
    for (let k = 0; k < elenco.length; k += 4) {
      voci.push(...(await Promise.all(elenco.slice(k, k + 4).map(async (g) => {
        const descrizione = await daWikipedia(g.name) ?? (await rawg(`/games/${g.id}`)).description_raw?.replace(/\s+/g, ' ').trim().slice(0, 700);
        return descrizione && {
          c: 'gioco', titolo: g.name, anno: g.released ? Number(g.released.slice(0, 4)) : undefined,
          genere: g.genres?.slice(0, 2).map((x) => x.name).join(', ') || undefined, descrizione,
          immagine: g.background_image?.replace('/media/', '/media/resize/420/-/') ?? undefined,
          piattaforma: nome ?? g.platforms?.map((p) => p.platform.name).find((n) => ALTRE.includes(n)),
        };
      }))).filter(Boolean));
      await pausa(250);
    }
    console.log(`Giochi ${nome ?? 'altre console'}: ${voci.length} in tutto`);
  }
  return voci;
}

const voci = [...await filmESerie(), ...await giochi()];
await writeFile(USCITA, JSON.stringify({ scaricato: new Date().toISOString().slice(0, 10), voci }));
console.log(`Scritto web/public/catalogo.json con ${voci.length} titoli.`);
