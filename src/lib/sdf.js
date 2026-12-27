// Sculpt soft organic shapes from blended primitives, then turn them into a mesh.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function ellipsoid(x, y, z, c, r) {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2);
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}

// Capsule whose radius changes from ra to rb. zs > 1 flattens it sideways.
export function limb(x, y, z, a, b, ra, rb, zs = 1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = (b[2] - a[2]) * zs;
  const px = x - a[0], py = y - a[1], pz = (z - a[2]) * zs;
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - mix(ra, rb, h);
}

// Naive surface nets. Far-away blocks are skipped, so fine grids stay fast.
export function meshSDF(sdf, min, max, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / h) + 1);
  const [nx, ny, nz] = n;
  const id = (i, j, k) => i + nx * (j + ny * k);
  const val = new Float32Array(nx * ny * nz).fill(1);
  const B = 6;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const c = (B * h) / 2;
        const d = sdf(min[0] + i0 * h + c, min[1] + j0 * h + c, min[2] + k0 * h + c);
        const far = Math.abs(d) > c * 1.732 * 1.7 + 0.02;
        for (let k = k0; k < Math.min(k0 + B, nz); k++)
          for (let j = j0; j < Math.min(j0 + B, ny); j++)
            for (let i = i0; i < Math.min(i0 + B, nx); i++)
              val[id(i, j, k)] = far ? d : sdf(min[0] + i * h, min[1] + j * h, min[2] + k * h);
      }

  const positions = [], index = [];
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const corners = [];
  for (let c = 0; c < 8; c++) corners.push([c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const edges = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);

  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = val[id(i + corners[c][0], j + corners[c][1], k + corners[c][2])];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let x = 0, y = 0, z = 0, m = 0;
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          x += mix(corners[a][0], corners[b][0], t);
          y += mix(corners[a][1], corners[b][1], t);
          z += mix(corners[a][2], corners[b][2], t);
          m++;
        }
        cell[id(i, j, k)] = positions.length / 3;
        positions.push(min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h);
      }

  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = val[id(i, j, k)] < 0;
        if (s !== val[id(i + 1, j, k)] < 0)
          quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !s);
        if (s !== val[id(i, j + 1, k)] < 0)
          quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !s);
        if (s !== val[id(i, j, k + 1)] < 0)
          quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !s);
      }

  const normals = new Float32Array(positions.length);
  const e = h * 0.6;
  for (let p = 0; p < positions.length; p += 3) {
    const x = positions[p], y = positions[p + 1], z = positions[p + 2];
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
    const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
    const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    normals[p] = gx / l; normals[p + 1] = gy / l; normals[p + 2] = gz / l;
  }
  return { positions, normals: Array.from(normals), index };
}
