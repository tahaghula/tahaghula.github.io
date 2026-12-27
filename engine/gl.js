// Small helpers: a WebGL2 context, programs, textures, matrices, easing.
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
export const NOISE = `
float h21(vec2 p) { uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15u)) * 2246822519u; n = (n ^ (n >> 13u)) * 3266489917u; n ^= n >> 16u; return float(n >> 8u) / 16777216.; }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
`;
export function program(gl, v, f, name = '') {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  return { p, u: null, use() { if (!this.u) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' ' + gl.getProgramInfoLog(p) + gl.getShaderInfoLog(a) + gl.getShaderInfoLog(b)); this.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(p, i), k = q.name.replace('[0]', ''); this.u[k] = gl.getUniformLocation(p, q.name); } } gl.useProgram(p); return this.u; } };
}
export function texture(gl, { w, h, f, min = gl.LINEAR, mag = min === gl.NEAREST ? gl.NEAREST : gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, wrapT = wrap, levels = 1 }) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (f) gl.texStorage2D(gl.TEXTURE_2D, levels, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrapT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
export const picture = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no picture ' + url)); i.src = url; });
import { unit, cross, sub, dot } from './mesh.js';
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const persp = (fov, asp, n, f, sx = 0, sy = 0) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
export const ortho = (l, r, b, t, n, f) => new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
export const look = (e, at, up = [0, 1, 0]) => { const z = unit(sub(e, at)), x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
export const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); }, step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
