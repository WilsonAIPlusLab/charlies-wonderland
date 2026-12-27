// A light version of a finished shape, for animals seen from afar and for their shadows: the same points, but far
// fewer triangles between them. Points that share a small cube are drawn as one; each tuft of hair becomes a spike.
export function lighter(index, position) {
  const n = position.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) { lo[i % 3] = Math.min(lo[i % 3], position[i]); hi[i % 3] = Math.max(hi[i % 3], position[i]); }
  const cell = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 85;
  // which points hang together
  const up = Uint32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const join = (a, b) => { a = top(a); b = top(b); if (a < b) up[b] = a; else up[a] = b; };
  for (let i = 0; i < index.length; i += 3) { join(index[i], index[i + 1]); join(index[i], index[i + 2]); }
  const size = new Uint32Array(n);
  for (let i = 0; i < index.length; i += 3) size[top(index[i])]++;
  // one point stands in for all those in the same cube (smaller cubes for thin things such as locks of a mane)
  const chosen = new Map(), stand = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const t = top(i), thin = size[t] < 130, c = thin ? cell / 1.4 : cell;
    const key = `${thin ? t : ''}|${Math.floor((position[i * 3] - lo[0]) / c)},${Math.floor((position[i * 3 + 1] - lo[1]) / c)},${Math.floor((position[i * 3 + 2] - lo[2]) / c)}`;
    if (!chosen.has(key)) chosen.set(key, i);
    stand[i] = chosen.get(key);
  }
  const out = [], done = new Set(), seen = new Set();
  for (let i = 0; i < index.length; i += 3) {
    const t = top(index[i]);
    if (size[t] === 20) { // a tuft: three rings of five points
      if (!done.has(t)) { done.add(t); out.push(t, t + 2, t + 10, t + 2, t + 3, t + 10, t + 3, t, t + 10); }
      continue;
    }
    const a = stand[index[i]], b = stand[index[i + 1]], c = stand[index[i + 2]];
    if (a === b || b === c || a === c) continue;
    const key = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (!seen.has(key)) { seen.add(key); out.push(a, b, c); }
  }
  return { far: Uint32Array.from(out), cell };
}
