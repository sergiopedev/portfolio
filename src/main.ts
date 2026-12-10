import { initIslands, type IslandRegistry } from './lib/lazy-island';
import { initRadar } from './news/radar';

// Cada demo es un chunk aparte: no cuesta nada hasta que se precarga/monta.
const islands: IslandRegistry = {
  'visual-calculator': () => import('./components/visual-calculator'),
  'moto-akinator': () => import('./components/moto-akinator'),
};

const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

void initRadar();
initIslands(islands);
