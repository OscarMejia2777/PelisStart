// Agrega películas navideñas al CATALOG de public/catalog.js usando TMDB.
// Busca por título+año (más fiable que /find por imdb id) y usa imdb_id para el embed.
// Uso: node scripts/fetch-catalog.mjs
import fs from 'node:fs';
import path from 'node:path';

const env = fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8');
const get = (k) => (env.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim();
const TMDB_KEY = get('TMDB_API_KEY');
if (!TMDB_KEY) { console.error('Falta TMDB_API_KEY en .env'); process.exit(1); }

// [query de búsqueda en TMDB, año esperado]
const TITLES = [
  ['Mi pobre angelito 2: Perdido en Nueva York', 1992],
  ['Gremlins', 1984],
  ['El Grinch', 2018],
  ['Cuento de Navidad', 2009],
  ['Santa Clós', 2003],
  ['El joven manos de tijera', 1990],
  ['Pesadilla antes de Navidad', 1993],
  ['Arthur Christmas', 2011],
  ['Klaus', 2019],
  ['Navidad con cuatro hijos', 2008],
  ['Navidad con los Kranks', 2004],
  ['The Holiday', 2006],
  ['Tokyo Godfathers', 2003],
  ['Krampus', 2015],
  ['Los que se quedan', 2023],
  ['Violent Night', 2022],
  ['Jingle Jangle: El Official', 2020],
  ['Los Muppets: Cuento de Navidad', 1992],
  ['Deck the Halls', 2006],
  ['Fred Claus', 2007],
  ['Santa Claus', 1994], // The Santa Clause
];

const TMDB_GENRE_TO_CAT = {
  28: 'Acción', 12: 'Aventura', 16: 'Animación', 35: 'Comedia',
  18: 'Drama', 27: 'Terror', 80: 'Crimen y Suspenso', 878: 'Ciencia Ficción',
};

async function tmdb(pathname) {
  const url = `https://api.themoviedb.org/3${pathname}${pathname.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(TMDB_KEY)}&language=es-MX`;
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`TMDB ${res.status} en ${pathname}`);
  return res.json();
}

const catalogPath = path.join(process.cwd(), 'public', 'catalog.js');
const src = fs.readFileSync(catalogPath, 'utf8');
const existing = new Set([...src.matchAll(/id: '(tt\d+|tmdb:\d+)'/g)].map((m) => m[1]));

const entries = [];
for (const [query, year] of TITLES) {
  try {
    const data = await tmdb(`/search/movie?query=${encodeURIComponent(query)}&year=${year}&include_adult=false`);
    const hit = (data.results || []).find((r) => r.release_date?.startsWith(String(year)) && r.imdb_id);
    if (!hit) { console.log(`no encontrado: ${query} (${year})`); continue; }
    if (existing.has(hit.imdb_id)) { console.log(`skip (ya existe): ${hit.title}`); continue; }
    const d = await tmdb(`/movie/${hit.id}`);
    if (!d.poster_path || !d.release_date) { console.log(`sin poster: ${d.title}`); continue; }
    const cats = ['Navidad'];
    for (const g of d.genres || []) {
      const c = TMDB_GENRE_TO_CAT[g.id];
      if (c && !cats.includes(c)) cats.push(c);
    }
    const runtime = d.runtime ? `${Math.floor(d.runtime / 60)}h ${String(d.runtime % 60).padStart(2, '0')}m` : '';
    entries.push({
      id: hit.imdb_id,
      tmdbId: String(d.id),
      title: d.title,
      type: 'movie',
      year: Number(d.release_date.slice(0, 4)),
      rating: (d.vote_average || 0).toFixed(1),
      duration: runtime,
      categories: cats,
      poster: `https://image.tmdb.org/t/p/w500${d.poster_path}`,
      backdrop: `https://image.tmdb.org/t/p/w1280${(d.backdrop_path || d.poster_path)}`,
      synopsis: (d.overview || '').slice(0, 420),
    });
    console.log(`ok: ${d.title} (${d.release_date.slice(0, 4)}) [${hit.imdb_id}]`);
    existing.add(hit.imdb_id);
    await new Promise((r) => setTimeout(r, 250));
  } catch (err) {
    console.log(`error ${query}: ${err.message}`);
  }
}

if (!entries.length) { console.log('Nada que agregar.'); process.exit(0); }

const js = entries
  .map((e) => `  {
    id: '${e.id}',
    tmdbId: '${e.tmdbId}',
    title: ${JSON.stringify(e.title)},
    type: 'movie',
    year: ${e.year},
    rating: '${e.rating}',
    duration: '${e.duration}',
    categories: ${JSON.stringify(e.categories)},
    poster: '${e.poster}',
    backdrop: '${e.backdrop}',
    synopsis: ${JSON.stringify(e.synopsis)},
  },`)
  .join('\n');

const marker = '];\n\nexport const ADVENT_CALENDAR';
if (!src.includes(marker)) { console.error('No encuentro el cierre de CATALOG'); process.exit(1); }
fs.writeFileSync(catalogPath, src.replace(marker, `${js}\n];\n\nexport const ADVENT_CALENDAR`));
console.log(`\nAgregadas ${entries.length} películas navideñas a CATALOG.`);
