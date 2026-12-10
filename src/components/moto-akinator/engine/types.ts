export interface Moto {
  readonly id: string;
  readonly nombre: string;
  readonly marca: string;
  readonly tipo: string;
  readonly cilindrada_cc: number;
  /** Existe versión oficial limitada a 35 kW (o ya lo es de serie): se puede llevar con carnet A2. */
  readonly carnet_a2: boolean;
  readonly cilindros: number;
  readonly refrigeracion: string;
  readonly pais_origen: string;
  readonly uso_principal: string;
  readonly anio_aprox: number;
  readonly potencia_cv: number;
  readonly imagen_url: string | null;
}

export type Answer = 'yes' | 'probably-yes' | 'unknown' | 'probably-no' | 'no';

export interface Question {
  readonly id: string;
  readonly text: string;
  readonly test: (m: Moto) => boolean;
}

export type GameEvent =
  | { readonly t: 'answer'; readonly qid: string; readonly answer: Answer }
  | { readonly t: 'reject'; readonly motoId: string };

/** Estado inmutable de una partida. Los pesos se derivan siempre de los eventos. */
export interface Game {
  readonly motos: readonly Moto[];
  readonly questions: readonly Question[];
  readonly events: readonly GameEvent[];
  readonly weights: readonly number[];
}

export interface Candidate {
  readonly moto: Moto;
  readonly p: number;
}
