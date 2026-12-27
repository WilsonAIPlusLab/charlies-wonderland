import { sculptSea } from './animals/loft.js';
import { sculptShape } from './animals/quadruped.js';

// The sculptures an animal and its baby need: [[name, shape], ...]
export function shapesOf(info) {
  const found = new Map(), sculpt = (spec) => { const name = spec.from ?? spec.shape ?? spec.id; if (!found.has(name)) found.set(name, spec.form ? sculptSea(spec) : sculptShape(spec)); };
  info.create({ sculpt }); info.createBaby({ sculpt });
  return [...found];
}
