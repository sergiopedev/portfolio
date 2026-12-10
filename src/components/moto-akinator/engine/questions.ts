import type { Moto, Question } from './types.ts';

const TIPO: Record<string, string> = {
  Naked: '¿Es una naked, sin carenado que tape el motor?',
  Deportiva: '¿Es una deportiva con carenado integral?',
  'Trail/Adventure': '¿Es una trail / adventure, para viajar y salir del asfalto?',
  'Custom/Cruiser': '¿Es una custom o cruiser, de postura relajada y estética clásica?',
  Scooter: '¿Es un scooter?',
  'Enduro/Cross': '¿Es una moto de enduro o cross, pensada para el campo?',
  Touring: '¿Es una moto de turismo, hecha para largos viajes con comodidad?',
  'Café Racer': '¿Es una café racer, de línea clásica y postura deportiva?',
  'Neo-retro': '¿Es una moto neo-retro, de estética clásica con base moderna?',
  Supermotard: '¿Es una supermotard (aspecto de enduro con ruedas de asfalto)?',
  Trial: '¿Es una moto de trial, sin asiento para sortear obstáculos?',
};
const USO: Record<string, string> = {
  ciudad: '¿Su uso principal es moverse por la ciudad?',
  mixto: '¿Es una moto polivalente, para el día a día y escapadas?',
  carretera: '¿Está pensada para disfrutar de la carretera con una conducción deportiva?',
  viajes: '¿Está pensada sobre todo para hacer viajes largos?',
  offroad: '¿Está pensada sobre todo para ir fuera del asfalto?',
  circuito: '¿Es de prestaciones extremas, más pensada para circuito que para la calle?',
};
const REFRI: Record<string, string> = {
  líquida: '¿Tiene refrigeración líquida?',
  aire: '¿Se refrigera por aire (aletas en el motor, sin radiador)?',
  mixta: '¿Tiene refrigeración mixta de aire y líquido?',
  eléctrica: '¿Es eléctrica?',
};
const PAIS: Record<string, string> = { 'Reino Unido': 'del Reino Unido' };

const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

/** Genera el banco de preguntas a partir del propio dataset: si cambia el JSON, cambian las preguntas. */
export function buildQuestions(motos: readonly Moto[]): Question[] {
  const qs: Question[] = [];
  const add = (id: string, text: string, test: (m: Moto) => boolean): void => {
    const hits = motos.filter(test).length;
    if (hits > 0 && hits < motos.length) qs.push({ id, text, test }); // una pregunta que no separa nada no sirve
  };

  for (const t of unique(motos.map((m) => m.tipo))) add(`tipo:${t}`, TIPO[t] ?? `¿Es del tipo ${t}?`, (m) => m.tipo === t);
  for (const x of unique(motos.map((m) => m.marca))) add(`marca:${x}`, `¿Es de la marca ${x}?`, (m) => m.marca === x);
  for (const p of unique(motos.map((m) => m.pais_origen))) add(`pais:${p}`, `¿Es de una marca ${PAIS[p] ?? `de ${p}`}?`, (m) => m.pais_origen === p);
  for (const n of unique(motos.map((m) => m.cilindros)).filter((c) => c > 0)) {
    add(`cil:${n}`, n === 1 ? '¿Tiene un solo cilindro?' : `¿Tiene ${n} cilindros?`, (m) => m.cilindros === n);
  }
  add('cil:>2', '¿Tiene más de dos cilindros?', (m) => m.cilindros > 2);
  add('cc:=125', '¿Es de 125 cc (se puede llevar con carnet A1)?', (m) => m.cilindrada_cc === 125);
  for (const cc of [200, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1500]) add(`cc:>${cc}`, `¿Tiene más de ${cc} cc de cilindrada?`, (m) => m.cilindrada_cc > cc);
  for (const cv of [15, 30, 50, 70, 90, 110, 130, 150, 180]) add(`cv:>${cv}`, `¿Tiene más de ${cv} CV de potencia?`, (m) => m.potencia_cv > cv);
  add('a2', '¿Se puede conducir con carnet A2?', (m) => m.carnet_a2);
  for (const r of unique(motos.map((m) => m.refrigeracion))) add(`refri:${r}`, REFRI[r] ?? `¿Su refrigeración es ${r}?`, (m) => m.refrigeracion === r);
  for (const u of unique(motos.map((m) => m.uso_principal))) add(`uso:${u}`, USO[u] ?? `¿Su uso principal es ${u}?`, (m) => m.uso_principal === u);
  add('anio:<2000', '¿Se lanzó antes del año 2000?', (m) => m.anio_aprox < 2000);
  add('anio:<2010', '¿Se lanzó antes de 2010?', (m) => m.anio_aprox < 2010);
  add('anio:<2015', '¿Se lanzó antes de 2015?', (m) => m.anio_aprox < 2015);
  add('anio:>=2018', '¿Se lanzó en 2018 o después?', (m) => m.anio_aprox >= 2018);
  add('anio:>=2022', '¿Se lanzó en 2022 o después?', (m) => m.anio_aprox >= 2022);
  return qs;
}
