/**
 * data-src/motos.csv → src/data/motos.json (con validación).
 * Uso: npm run build:data
 */
import { readFileSync, writeFileSync } from 'node:fs';

const PAIS: Record<string, string> = {
  Honda: 'Japón', Yamaha: 'Japón', Kawasaki: 'Japón', Suzuki: 'Japón',
  BMW: 'Alemania', KTM: 'Austria', Brixton: 'Austria', Husqvarna: 'Suecia',
  Ducati: 'Italia', Aprilia: 'Italia', Vespa: 'Italia', Piaggio: 'Italia', 'Moto Guzzi': 'Italia', 'MV Agusta': 'Italia', Benelli: 'Italia', Beta: 'Italia', Fantic: 'Italia',
  Triumph: 'Reino Unido', 'Harley-Davidson': 'EE. UU.', Indian: 'EE. UU.', Zero: 'EE. UU.', 'Royal Enfield': 'India',
  CFMoto: 'China', Voge: 'China', Kymco: 'Taiwán', SYM: 'Taiwán',
  Peugeot: 'Francia', Mash: 'Francia', Sherco: 'Francia',
  GasGas: 'España', Rieju: 'España', Derbi: 'España', Montesa: 'España', Silence: 'España',
};
const TIPO: Record<string, string> = {
  N: 'Naked', D: 'Deportiva', T: 'Trail/Adventure', C: 'Custom/Cruiser', S: 'Scooter', E: 'Enduro/Cross',
  R: 'Touring', F: 'Café Racer', V: 'Neo-retro', M: 'Supermotard', X: 'Trial',
};
const REFRI: Record<string, string> = { L: 'líquida', A: 'aire', M: 'mixta', E: 'eléctrica' };
const USO: Record<string, string> = { c: 'ciudad', m: 'mixto', r: 'carretera', v: 'viajes', o: 'offroad', p: 'circuito' };

const slug = (s: string): string =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const errors: string[] = [];
const warnings: string[] = [];
const out: Record<string, unknown>[] = [];
const names = new Set<string>();
const ids = new Set<string>();

const lines = readFileSync(new URL('../data-src/motos.csv', import.meta.url), 'utf8').split('\n');
lines.forEach((raw, i) => {
  const line = raw.trim();
  if (!line || line.startsWith('#')) return;
  const f = line.split('|');
  const where = `línea ${i + 1} (${f[0]} ${f[1]})`;
  if (f.length !== 10) return void errors.push(`${where}: ${f.length} campos en vez de 10`);
  const [marca, modelo, t, cc, a2, cil, r, u, anio, cv] = f as [string, string, string, string, string, string, string, string, string, string];
  const pais = PAIS[marca];
  const tipo = TIPO[t];
  const refrigeracion = REFRI[r];
  const uso = USO[u];
  if (!pais) errors.push(`${where}: marca sin país`);
  if (!tipo) errors.push(`${where}: tipo "${t}" desconocido`);
  if (!refrigeracion) errors.push(`${where}: refrigeración "${r}" desconocida`);
  if (!uso) errors.push(`${where}: uso "${u}" desconocido`);
  if (a2 !== '0' && a2 !== '1') errors.push(`${where}: a2 debe ser 0 o 1`);
  const n = { cc: Number(cc), cil: Number(cil), anio: Number(anio), cv: Number(cv) };
  for (const [k, v] of Object.entries(n)) if (!Number.isInteger(v) || v < 0) errors.push(`${where}: ${k} inválido`);

  const nombre = `${marca} ${modelo}`;
  const id = slug(nombre);
  if (names.has(nombre)) errors.push(`${where}: nombre duplicado`);
  if (ids.has(id)) errors.push(`${where}: id duplicado ${id}`);
  names.add(nombre);
  ids.add(id);

  const electrica = r === 'E';
  if (electrica !== (n.cc === 0 && n.cil === 0)) errors.push(`${where}: eléctrica ⇔ 0 cc y 0 cilindros`);
  if (n.anio < 1960 || n.anio > 2026) errors.push(`${where}: año fuera de rango`);
  if (n.cv < 1 || n.cv > 260) errors.push(`${where}: potencia fuera de rango`);
  if (!electrica && n.cc > 0 && n.cv / (n.cc / 1000) > 260 && t !== 'E') warnings.push(`${where}: ${n.cv} CV con ${n.cc} cc parece mucho`);
  if (a2 === '0' && n.cv <= 40 && t !== 'E' && t !== 'X') warnings.push(`${where}: ${n.cv} CV y marcada como no A2`);
  if (a2 === '1' && n.cc > 130 && n.cv > 110) warnings.push(`${where}: ${n.cv} CV marcada como A2`);

  out.push({
    id, nombre, marca, tipo, cilindrada_cc: n.cc, carnet_a2: a2 === '1', cilindros: n.cil, refrigeracion,
    pais_origen: pais, uso_principal: uso, anio_aprox: n.anio, potencia_cv: n.cv, imagen_url: null,
  });
});

if (errors.length) {
  console.error('ERRORES:\n' + errors.map((e) => ' - ' + e).join('\n'));
  process.exit(1);
}

const json = '[\n' + out.map((o) => JSON.stringify(o)).join(',\n') + '\n]\n';
writeFileSync(new URL('../src/data/motos.json', import.meta.url), json);

const count = (key: string): string =>
  Object.entries(out.reduce<Record<string, number>>((a, o) => ((a[String(o[key])] = (a[String(o[key])] ?? 0) + 1), a), {}))
    .sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
console.log(`${out.length} motos · ${(json.length / 1024).toFixed(0)} KB`);
console.log('por tipo:', count('tipo'));
console.log('por marca:', count('marca'));
if (warnings.length) console.log('\nAVISOS (revisar):\n' + warnings.map((w) => ' - ' + w).join('\n'));
