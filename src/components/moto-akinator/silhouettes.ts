/** Siluetas lineales por categoría (se usan cuando una moto no tiene `imagen_url`). Dibujadas con currentColor. */
interface Spec {
  fw: [number, number, number];
  rw: [number, number, number];
  paths: string[];
  extra?: string;
  knobby?: boolean;
  spokes?: boolean;
}

const SPECS: Record<string, Spec> = {
  Naked: {
    fw: [56, 86, 24], rw: [184, 86, 24],
    paths: ['M56 86 L84 44', 'M84 44 L96 38 L102 38', 'M88 46 Q112 36 134 48 L130 60 L96 60 Z', 'M134 48 L172 50 Q180 51 186 58', 'M144 76 L184 86', 'M104 86 Q140 92 176 80'],
    extra: '<circle cx="74" cy="50" r="5"/><rect x="102" y="62" width="38" height="22" rx="5"/>',
  },
  Deportiva: {
    fw: [56, 86, 24], rw: [184, 86, 24],
    paths: ['M56 86 L82 46', 'M52 74 Q60 56 88 42 L116 42 Q112 62 98 74 Z', 'M92 42 L84 30 Q96 30 106 42', 'M112 44 Q132 36 150 44', 'M150 44 L178 40 Q190 44 188 58 L172 56', 'M140 78 L184 86'],
    extra: '<rect x="106" y="66" width="34" height="18" rx="5"/>',
  },
  'Trail/Adventure': {
    fw: [56, 84, 26], rw: [186, 84, 26],
    paths: ['M56 84 L86 38', 'M48 50 Q66 42 84 46', 'M92 38 L88 16 Q100 14 104 36', 'M88 40 L100 34 L108 36', 'M96 44 Q118 34 142 46 L140 58 L104 58 Z', 'M142 44 L176 44 L190 54', 'M176 44 L194 40', 'M144 74 L186 84', 'M100 88 L148 88'],
    extra: '<rect x="104" y="60" width="40" height="24" rx="5"/>',
  },
  'Custom/Cruiser': {
    fw: [46, 88, 22], rw: [190, 88, 26],
    paths: ['M46 88 L94 48', 'M94 48 L86 28 Q94 26 100 30', 'M104 46 Q122 34 142 48 Q132 60 106 56 Z', 'M142 56 Q160 64 176 58', 'M165 84 Q190 54 215 84', 'M110 86 Q150 94 196 82', 'M110 80 Q150 88 194 78'],
    extra: '<circle cx="84" cy="56" r="6"/><rect x="108" y="62" width="40" height="22" rx="6"/>',
  },
  Scooter: {
    fw: [60, 92, 16], rw: [184, 92, 16],
    paths: ['M72 88 Q64 54 78 32', 'M78 32 L98 28', 'M72 88 L142 88', 'M142 88 L148 60 Q176 46 198 66 Q200 78 192 90', 'M104 54 L158 54', 'M60 92 L74 70', 'M160 90 L184 92'],
    extra: '<circle cx="86" cy="38" r="4"/>',
  },
  'Enduro/Cross': {
    fw: [54, 84, 26], rw: [186, 84, 24], knobby: true,
    paths: ['M54 84 L82 36', 'M42 48 Q58 34 76 44', 'M82 38 L94 30 L102 32', 'M96 42 Q112 36 128 44 L124 54 L98 54 Z', 'M126 44 L170 42 L186 50', 'M176 46 L196 50', 'M110 60 Q150 48 182 38', 'M100 88 L140 88', 'M136 74 L186 84'],
    extra: '<rect x="100" y="58" width="36" height="24" rx="5"/>',
  },
  Touring: {
    fw: [56, 88, 22], rw: [186, 88, 22],
    paths: ['M56 88 L82 50', 'M54 80 Q58 52 92 38 L120 38 Q118 62 104 78 Z', 'M96 38 L90 18 Q106 16 114 38', 'M118 46 Q138 40 152 50 L150 60 L122 60 Z', 'M152 48 L178 48 L186 58 L156 58', 'M144 80 L186 88'],
    extra: '<rect x="168" y="30" width="30" height="20" rx="4"/><rect x="150" y="62" width="40" height="18" rx="4"/><rect x="104" y="64" width="40" height="20" rx="5"/>',
  },
  'Café Racer': {
    fw: [56, 86, 24], rw: [184, 86, 24], spokes: true,
    paths: ['M56 86 L84 46', 'M84 46 L96 52 L104 52', 'M96 50 Q116 40 136 50 L132 60 L100 60 Z', 'M136 50 Q156 36 184 48 L180 54', 'M142 76 L184 86', 'M106 86 Q150 92 190 78', 'M122 92 L132 88'],
    extra: '<circle cx="74" cy="52" r="6"/><rect x="104" y="62" width="38" height="22" rx="5"/>',
  },
};

SPECS['Neo-retro'] = { ...SPECS['Café Racer']!, spokes: false };
SPECS['Supermotard'] = { ...SPECS['Enduro/Cross']!, knobby: false, fw: [54, 86, 23], rw: [186, 86, 23] };
SPECS['Trial'] = { ...SPECS['Enduro/Cross']!, fw: [54, 86, 22], rw: [186, 86, 22] };

function wheel([cx, cy, r]: [number, number, number], s: Spec): string {
  const rim = `<circle cx="${cx}" cy="${cy}" r="${r}"${s.knobby ? ' stroke-dasharray="3 3.2"' : ''}/><circle cx="${cx}" cy="${cy}" r="${r - 6}" opacity=".45"/><circle cx="${cx}" cy="${cy}" r="3"/>`;
  if (!s.spokes) return rim;
  let lines = '';
  for (let a = 0; a < 180; a += 30) {
    const rad = (a * Math.PI) / 180;
    const dx = Math.cos(rad) * (r - 6);
    const dy = Math.sin(rad) * (r - 6);
    lines += `<path d="M${(cx - dx).toFixed(1)} ${(cy - dy).toFixed(1)} L${(cx + dx).toFixed(1)} ${(cy + dy).toFixed(1)}" opacity=".35"/>`;
  }
  return rim + lines;
}

export function bikeSvg(tipo: string, label = ''): string {
  const s = SPECS[tipo] ?? SPECS['Naked']!;
  const aria = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return (
    `<svg viewBox="0 0 240 120" ${aria} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">` +
    `${wheel(s.fw, s)}${wheel(s.rw, s)}${s.paths.map((d) => `<path d="${d}"/>`).join('')}${s.extra ?? ''}</svg>`
  );
}
