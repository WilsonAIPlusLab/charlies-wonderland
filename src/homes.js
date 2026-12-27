import { smoothstep } from './lib/sdf.js';

// The plan of the zoo, in metres: who lives where, and the visitors' path between the homes.
// x runs to the right and z towards the entrance gate.

export const HOMES = {
  savanna: {
    name: 'Savanna', x: 0, z: 0, r: 14.4, face: 'elephant',
    pond: { x: 0, z: 0, r: 3.9, wide: 1.15, deep: 0.74, reeds: [4.12, 5.35], pads: [[3.75, 0.3], [3.98, 0.22], [3.88, 0.17], [5.6, 0.28], [5.78, 0.2]] },
    hello: 'This is the savanna! Elephants, giraffes, zebras, rhinos, gazelles and ostriches live on the big grassy plain.',
  },
  wetland: {
    name: 'Wetland', x: 16.5, z: 25, r: 11.5, face: 'hippo',
    pond: { x: 16.5, z: 24.6, r: 5.6, wide: 1.2, deep: 0.74, reeds: [3.5, 4.1, 4.75, 5.4, 5.95], pads: [[3.3, 0.3], [3.45, 0.22], [3.38, 0.36], [4.4, 0.3], [4.52, 0.2], [5.7, 0.34], [5.86, 0.24], [5.78, 0.4], [0.35, 0.26], [0.5, 0.34]] },
    beach: { x: 11.3, z: 31.6, flat: 1.3, near: 2, r: 2.1 }, // where the crocodile suns itself
    hello: 'This is the wetland! Hippos, flamingos and crocodiles love the water.',
  },
  rocks: {
    name: 'Lion Rocks', x: -15.5, z: 24, r: 10, face: 'lion',
    pond: { x: -11.2, z: 28.2, r: 1.5, wide: 1.25, deep: 0.45, reeds: [], pads: [] },
    rock: { x: -16, z: 20.4, top: 1.05, flat: 2.1, foot: 4.9 }, // the sunny rock lions lie on
    lookout: { x: -21.6, z: 25.2, top: 0.5, flat: 0.55, foot: 1.35, near: 2.2 }, // the small rock where a meerkat keeps watch
    sand: { x: -20.8, z: 27.1, r: 1.25 }, // and where it digs for beetles
    burrow: { x: -20.6, z: 29.2, r: 1.5 }, // the meerkats' front doors
    mud: { x: -9.2, z: 23.6, r: 1.35, near: 3 }, // the warthogs' wallow
    hello: 'This is Lion Rocks! Lions rest in the sun, meerkats keep watch, and warthogs roll in the mud.',
  },
  aquarium: {
    name: 'Aquarium', x: 27.2, z: -15.6, r: 13, face: 'dolphin',
    // one huge tank. reef: [direction, metres from the glass, size, height]; kelp: [direction, metres from the glass]
    tank: { floor: 0.5, level: 8.6, station: 3.5, reef: [[3.35, 1.9, 1.7, 0.95], [3.75, 1.7, 1.35, 0.8], [2.95, 1.5, 1.1, 0.8], [4.55, 1.5, 1.25, 0.75], [5.35, 1.7, 1.5, 0.85], [5.7, 1.4, 1.0, 0.7], [0.35, 1.3, 1.0, 0.7], [1.95, 1.1, 0.75, 0.6], [1.1, 1.1, 0.8, 0.6]], kelp: [[4.15, 1.3], [4.9, 1.4], [6.1, 1.2], [2.5, 1.2], [0.75, 1.0]] },
    hello: 'This is the aquarium! Whales, sharks, dolphins, a sea lion, a turtle, a manta ray and an octopus all share one huge tank.',
  },
};
export const homeList = Object.entries(HOMES).map(([id, h]) => Object.assign(h, { id }));

const far = (x, z) => Math.sqrt(x * x + z * z); // much quicker than Math.hypot, and the scenery asks a million times
export const homeDist = (h, x, z) => far(x - h.x, z - h.z) - h.r; // negative inside the fence
export const homeAt = (x, z, slack = 0) => homeList.find((h) => homeDist(h, x, z) < slack);

// Metres outside the shore; negative in the water.
export const shoreDist = (p, x, z) => far((x - p.x) / p.wide, z - p.z) - p.r;
export const bedOf = (p, x, z) => -p.deep * smoothstep(0.55, -Math.min(1.7, p.r * 0.8), shoreDist(p, x, z));
export const rockHeight = (x, z) => {
  let h = 0;
  for (const { x: X, z: Z, top, flat, foot } of [HOMES.rocks.rock, HOMES.rocks.lookout]) h = Math.max(h, top * smoothstep(foot, flat, far(x - X, z - Z)));
  return h;
};
// Bare ground, where no grass grows: the mud, the burrow, the digging patch and the beach.
// The paved ring round the aquarium.
const plazaDist = (x, z) => far(x - HOMES.aquarium.x, z - HOMES.aquarium.z) - HOMES.aquarium.r - 2.6;
export const bareAt = (x, z) => plazaDist(x, z) < 0.2 || [HOMES.rocks.mud, HOMES.rocks.burrow, HOMES.rocks.sand, HOMES.wetland.beach].some((b) => far(x - b.x, z - b.z) < b.r);

/* the path: once round the savanna, and down to the gate */
export const GATE = { x: 0.5, z: 39 }, LOOP = 16.45, HALF = 1.35;
const laneX = (z) => GATE.x + (z > GATE.z ? 3 * Math.sin((z - GATE.z) * 0.09) : 0);
export const pathDist = (x, z) => Math.min(Math.abs(far(x, z) - LOOP), z > LOOP - 1 ? Math.abs(x - laneX(z)) : 99, plazaDist(x, z) + HALF) - HALF;
// How far outside the zoo grounds a point is; the hills begin there.
export const outside = (x, z) => {
  let d = Math.min(far(x, z) - LOOP - HALF, far(x - GATE.x, Math.max(0, z - GATE.z, LOOP - z)) - 6);
  for (const h of homeList) d = Math.min(d, homeDist(h, x, z) - (h.tank ? 3.4 : 0));
  return Math.max(0, d);
};
