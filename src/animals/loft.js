import { clamp, ellipsoid, meshSDF, mix, smin, smoothstep } from '../lib/sdf.js';
import { lighter } from '../lib/lighter.js';

// Sculpts sea animals. A body, a fin or a tail is a row of oval slices along a line, blended smoothly together.
// Sea animals face +X, their middle is at 0, 0, 0, and they are life-size in metres.

// rows: [along, shift, half size in direction b, half size in direction c], from end to end. cap: how round the ends are.
export function loft(rows, { o = [0, 0, 0], a = [1, 0, 0], b = [0, 1, 0], cap = [0.1, 0.1] } = {}) {
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], N = 128;
  const first = rows[0][0], last = rows[rows.length - 1][0], lut = [0, 1, 2].map(() => new Float32Array(N + 1));
  // smooth, but never overshooting
  for (let q = 0; q < 3; q++) {
    const n = rows.length, x = rows.map((r) => r[0]), y = rows.map((r) => r[q + 1]), d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
    for (let k = 0, i = 0; k <= N; k++) {
      const t = mix(first, last, k / N); while (i < n - 2 && t > x[i + 1]) i++;
      const h = x[i + 1] - x[i], u = (t - x[i]) / h, u2 = u * u, u3 = u2 * u;
      lut[q][k] = (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * y[i + 1] + (u3 - u2) * h * m[i + 1];
    }
  }
  const at = (q, t) => { const k = clamp((t - first) / (last - first)) * N, i = Math.min(N - 1, Math.floor(k)); return mix(lut[q][i], lut[q][i + 1], k - i); };
  const round = (t) => { const l = clamp((t - first) / cap[0]), r = clamp((last - t) / cap[1]); return Math.sqrt(Math.max(0.0004, 1 - (1 - l) ** 2)) * Math.sqrt(Math.max(0.0004, 1 - (1 - r) ** 2)); };
  const f = (x, y, z) => {
    x -= o[0]; y -= o[1]; z -= o[2];
    const t = x * a[0] + y * a[1] + z * a[2], T = clamp(t, first, last), k = round(T), over = Math.abs(t - T);
    const B = at(1, T) * k, C = at(2, T) * k, p = x * b[0] + y * b[1] + z * b[2] - at(0, T), q = x * c[0] + y * c[1] + z * c[2];
    const k0 = Math.hypot(p / B, q / C), k1 = Math.hypot(p / (B * B), q / (C * C)), d = k1 < 1e-6 ? -Math.min(B, C) : (k0 * (k0 - 1)) / k1;
    return (over ? Math.hypot(Math.max(d, 0), over) : d) * 0.75;
  };
  f.at = at; f.along = (x, y, z) => (x - o[0]) * a[0] + (y - o[1]) * a[1] + (z - o[2]) * a[2];
  return f;
}
const unit = (v) => { const l = Math.hypot(...v); return v.map((k) => k / l); };
// A fin: `dir` from root to tip; its slices are long towards +X and thin across. rows: [along, shift forward, half length, half thickness]
export function fin(o, dir, rows, cap = [0.02, 0.05]) {
  const a = unit(dir), d = a[0], b = unit([1 - d * a[0], -d * a[1], -d * a[2]]);
  return loft(rows, { o, a, b, cap });
}

// The whole shape of a species: body, fins, tail, and the slit of the mouth.
export function sculptor({ body, lumps = [], fins, slit, blend = 0.05 }) {
  const f = (x, y, z) => {
    const s = Math.abs(z);
    let d = body(x, y, z);
    for (const [c, r, k = blend, side = 0] of lumps) d = smin(d, ellipsoid(x, y, side ? s : z, c, r) * 0.8, k);
    for (const p of fins) d = smin(d, p.f(x, y, p.pair ? s : z), p.blend ?? blend);
    if (slit && x > slit.corner - 0.03) d = Math.max(d, -(Math.max(Math.abs(y - slit.y(x, s)) - slit.half, slit.corner - x) * 0.8));
    return d;
  };
  f.skin = (x, y, z) => { let d = body(x, y, z); for (const [c, r, k = blend, side = 0] of lumps) d = smin(d, ellipsoid(x, y, side ? Math.abs(z) : z, c, r) * 0.8, k); return d; };
  return f;
}

// Bones along the spine, from the head back: [name, joint x, y]. `root` carries everything.
export function sculptSea(spec) {
  const { form: shape, bones, slit, bounds, detail } = spec, { positions, normals, index } = meshSDF(shape.f, bounds[0], bounds[1], detail);
  const names = bones.map((b) => b[0]), at = Object.fromEntries(bones.map((b, i) => [b[0], i])), tails = bones.filter((b) => b[0].startsWith('t')), [, hx] = bones[at.head];
  const si = [], sw = [], dark = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2], s = Math.abs(z), w = new Float32Array(names.length);
    const inHead = smoothstep(hx - spec.soft, hx + spec.soft, x); w[at.head] = inHead;
    let rest = 1 - inHead;
    // each tail joint takes over from the one before it
    let share = rest; w[at.root] = share;
    tails.forEach(([n, jx], k) => { const soft = (k ? tails[k - 1][1] - jx : 0.5 * (hx - jx)) * 0.5, next = share * smoothstep(jx + soft, jx - soft, x); w[k ? at[tails[k - 1][0]] : at.root] -= next; w[at[n]] = next; share = next; });
    for (const p of shape.fins) if (p.bone || p.bones) {
      const d = p.f(x, y, p.pair ? s : z), k = smoothstep(0.03, 0.16, p.f.along(x, y, p.pair ? s : z) / p.len) * smoothstep(detail * 1.6, 0, d) * (shape.f.skin(x, y, z) > -detail ? 1 : 0);
      if (k > 0) {
        for (let j = 0; j < w.length; j++) w[j] *= 1 - k;
        const side = z > 0 ? 'R' : 'L', t = p.f.along(x, y, p.pair ? s : z); let part = k; // a long one has several joints, each taking over from the last
        (p.bones ?? [p.bone]).forEach((b, j) => { const next = p.bones?.[j + 1] ? part * smoothstep(p.joints[j + 1] - 0.09, p.joints[j + 1] + 0.09, t) : 0; w[at[b + side]] += part - next; part = next; });
      }
    }
    let inside = 0;
    if (slit) {
      const under = slit.y(x, s) - y, k = smoothstep(slit.corner, slit.corner + slit.soft, x) * (under > 0 ? 1 : 0) * w[at.head];
      w[at.head] -= k; w[at.jaw] += k;
      if (x > slit.corner - 0.01 && Math.abs(Math.abs(under) - slit.half) < detail * 0.75 && shape.f.skin(x, y, z) < -detail * 0.55) inside = 1; // the walls of the mouth
    }
    dark.push(inside);
    const best = Array.from(w, (v, j) => [v, j]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = best.reduce((t, b) => t + b[0], 0);
    for (const [v, j] of best) { si.push(j); sw.push(v / sum); }
  }
  const g = { position: [new Float32Array(positions), 3], normal: [new Float32Array(normals), 3], aDark: [new Float32Array(dark), 1], skinWeight: [new Float32Array(sw), 4], skinIndex: [new Uint16Array(si), 4] }, ix = new Uint32Array(index);
  return { index: ix, ...lighter(ix, g.position[0]), attributes: g };
}
