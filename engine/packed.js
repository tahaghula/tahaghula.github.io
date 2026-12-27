// Reads the shapes that tools/pack.mjs wrote. Each comes back the way the rest of the engine expects a shape: corners through data(), and its light in ao.
import { FLOATS } from './mesh.js';
export function unpack(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), out = {};
  for (const { name, at, corners, index, lo, hi } of head) {
    const from = 4 + n + at, view = new DataView(buffer, from, corners * 12), ix = new Uint16Array(buffer.slice(from + corners * 12, from + corners * 12 + index * 2)), d = new Float32Array(index * FLOATS), ao = new Uint8Array(index * 2);
    ix.forEach((j, i) => {
      const o = j * 12, q = i * FLOATS; for (let k = 0; k < 3; k++) d[q + k] = lo[k] + view.getUint16(o + k * 2, true) / 65535 * (hi[k] - lo[k]);
      let x = view.getInt8(o + 6) / 127, y = view.getInt8(o + 7) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * Math.sign(x || 1), (1 - Math.abs(x)) * Math.sign(y || 1)]; const l = Math.hypot(x, y, z); d[q + 3] = x / l; d[q + 4] = y / l; d[q + 5] = z / l;
      d[q + 6] = d[q]; d[q + 7] = d[q + 1]; d[q + 8] = d[q + 9] = .3; d[q + 10] = view.getUint8(o + 8); ao[i * 2] = view.getUint8(o + 9); ao[i * 2 + 1] = view.getUint8(o + 10);
    });
    out[name] = { data: () => d, ao };
  }
  return out;
}
