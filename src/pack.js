// Packs a finished animal shape small enough to send with the page, and unpacks it again.
// Numbers are rounded far finer than the eye can see, stored as steps from one point to the next, and split
// into bytes, which is what makes them squeeze well.

const FINE = { position: 32767, normal: 1023, skinWeight: 1023, aDark: 255, aPale: 1023 }; // steps from 0 to the largest value

export function pack(shapes) {
  const parts = [], head = shapes.map(([name, { index, far, cell, attributes }]) => [name, [['index', index, 3], ['far', far, 3], ...Object.entries(attributes).map(([n, [a, k]]) => [n, a, k])].map(([n, a, k]) => {
    const float = a instanceof Float32Array, wide = n === 'index' || n === 'far' ? 4 : 2, fine = FINE[n] ?? 32767;
    let top = 0;
    if (float) for (const x of a) top = Math.max(top, Math.abs(x));
    const q = float ? Int32Array.from(a, (x) => Math.round((x / (top || 1)) * fine)) : a, bytes = new Uint8Array(a.length * wide);
    for (let i = 0; i < q.length; i++) { const d = q[i] - (i < k ? 0 : q[i - k]); for (let b = 0; b < wide; b++) bytes[b * q.length + i] = d >> (8 * b); }
    parts.push(bytes);
    return [n, k, a.length, wide, float ? (top || 1) / fine : 0];
  }), cell]);
  const text = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(4 + text.length + parts.reduce((n, p) => n + p.length, 0));
  new DataView(out.buffer).setUint32(0, text.length); out.set(text, 4);
  let at = 4 + text.length;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export function unpack(bytes) {
  let at = 4 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(4, at))).map(([name, list, cell]) => {
    const shape = { cell, attributes: {} };
    for (const [n, k, count, wide, step] of list) {
      const q = wide === 4 ? new Uint32Array(count) : step ? new Int16Array(count) : new Uint16Array(count);
      const b1 = at + count, b2 = b1 + count, b3 = b2 + count;
      if (wide === 4) for (let i = 0; i < count; i++) q[i] = (bytes[at + i] | bytes[b1 + i] << 8 | bytes[b2 + i] << 16 | bytes[b3 + i] << 24) + (i < k ? 0 : q[i - k]);
      else for (let i = 0; i < count; i++) q[i] = (bytes[at + i] | bytes[b1 + i] << 8) + (i < k ? 0 : q[i - k]);
      at += count * wide;
      const a = step ? new Float32Array(count) : q;
      if (step) for (let i = 0; i < count; i++) a[i] = q[i] * step;
      // the pull of the bones on each point must add up to exactly one
      if (n === 'skinWeight') for (let i = 0; i < count; i += 4) { const s = a[i] + a[i + 1] + a[i + 2] + a[i + 3] || 1; for (let j = 0; j < 4; j++) a[i + j] /= s; }
      if (n === 'index' || n === 'far') shape[n] = a; else shape.attributes[n] = [a, k];
    }
    return [name, shape];
  });
}
