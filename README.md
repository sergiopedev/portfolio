# Portfolio

Shell estático (HTML/CSS) + demos como Web Components cargados bajo demanda + un endpoint de noticias.

## Estructura

- `src/lib/` islas de carga diferida (`lazy-island.ts`) y clase base de demos con botón Cerrar (`island-element.ts`).
- `src/components/visual-calculator/` calculadora: `engine/` (puro, `Step[]` inmutable), `board.ts`, `player.ts`, `expression.ts`.
- `src/components/moto-akinator/` `engine/` (entropía + pesos), `silhouettes.ts`, UI. Datos en `src/data/motos.json`.
- `server/news-core.ts` lógica de noticias (RSS/Atom + Hacker News, puntuación, og:image). `api/news.ts` = Vercel/Cloudflare;
  `server/news-server.ts` = Node para Oracle.

## Datos del Akinator

El catálogo se edita en `data-src/motos.csv` (una moto por línea, columnas y códigos explicados en la cabecera) y se regenera con
`npm run build:data`, que valida (duplicados, rangos, coherencia eléctrica/cilindros, avisos de A2 dudosos) y escribe `src/data/motos.json`.

`carnet_a2` = existe versión oficial limitada a 35 kW (o ya lo es de serie). `anio_aprox` = año aproximado de lanzamiento del modelo.
Las preguntas se generan a partir del propio JSON: añade motos y el motor las usa sin tocar código.
