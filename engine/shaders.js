import { HEAD, NOISE } from './gl.js'; import { TOWERS } from './structure.js';
// Light that every surface shares: a photographed sky (or two, while one fades into the other), its sun, its soft light, haze, and the film.
const SKY = `
uniform sampler2D uSkyA, uSkyB; uniform vec3 uToneA, uToneB; uniform vec4 uSkyR; // turn of A, turn of B, mix, brightest value the pictures hold
uniform vec3 uCam, uSun, uSunE, uHazeC; uniform vec3 uSH[9]; uniform vec4 uHaze; // density, height falloff, sun glow, hills
uniform vec4 uFilm; // exposure, contrast, saturation, grain
uniform vec2 uRes; uniform float uTime; uniform vec4 uBank; // where words stand: right edge, top edge, softness, strength
vec3 tap(sampler2D t, vec3 d, float turn, float lod) { float v = pow(clamp(asin(clamp(d.y, -1., 1.)) * .63662, .0012, 1.), .66667); vec3 c = textureLod(t, vec2((atan(d.z, d.x) - turn) * .159155, 1. - v), lod).rgb; return c * c * uSkyR.w; }
vec3 sky(vec3 d, float lod) { vec3 a = tap(uSkyA, d, uSkyR.x, lod) * uToneA; if (uSkyR.z > .001) a = mix(a, tap(uSkyB, d, uSkyR.y, lod) * uToneB, uSkyR.z); return a; }
vec3 soft(vec3 n) { return max(uSH[0] + uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x + uSH[4] * n.x * n.y + uSH[5] * n.y * n.z + uSH[6] * (3. * n.y * n.y - 1.) + uSH[7] * n.x * n.z + uSH[8] * (n.x * n.x - n.z * n.z), 0.); }
vec3 far(vec3 d) { return sky(normalize(vec3(d.x, .055 + max(d.y, 0.) * .5, d.z)), 5.5) * uHazeC; }
vec3 hazed(vec3 c, vec3 p) { vec3 v = p - uCam; float l = length(v); v /= l; float h = max(p.y + 44., 0.) * .5 + max(uCam.y + 44., 0.) * .5, f = 1. - exp(-l * uHaze.x * exp(-h * uHaze.y)); vec3 a = far(v); a += uSunE * uHaze.z * pow(max(dot(v, uSun), 0.), 9.); return mix(c, a, f); }
// Film: AgX by Troy Sobotka, in the short polynomial form. MIT licence, Copyright (c) 2024 Missing Deadlines (Benjamin Wrensch). Full text in LICENCES.txt
vec3 film(vec3 c) {
  c *= uFilm.x; vec2 q = gl_FragCoord.xy / uRes; 
  { vec2 k = q - .5; c *= 1. - .42 * dot(k, k); }
  c = mat3(.842479, .0423283, .0423757, .0784336, .878469, .0784336, .0792237, .0791661, .879143) * max(c, 1e-6); c = clamp((log2(c) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(uFilm.y)); l = dot(c, vec3(.2126, .7152, .0722)); c = l + (c - l) * uFilm.z;
  c = mat3(1.196879, -.0528969, -.0529716, -.0980209, 1.151903, -.0980435, -.0990297, -.0989612, 1.151074) * c;
  c += (h21(gl_FragCoord.xy + floor(fract(uTime) * 24.) * 37.) - .5) * uFilm.w; return clamp(c, 0., 1.);
}`;
const SAG = `uniform sampler2D uSag; float sag(float x) { return x < -90. || x > 450. ? 0. : textureLod(uSag, vec2((x + 90.) / 540., .5), 0.).r; }`;

export const SOLID_V = HEAD + SAG + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aUV; layout(location=3) in vec2 aM; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; layout(location=6) in vec2 aO; layout(location=7) in vec2 aT; // aT: how far it pitches, how bright its brake lights are
uniform mat4 uVP; uniform float uBuild, uFlip, uTime; out vec3 vP, vL, vN; out vec4 vUV; out vec3 vO; flat out vec3 vM;
void main() {
  vec3 p = aP, n = aN; if (aM.x > 23.5) { float k = 1.9, a = p.x * k - uTime * 7.5 + aI.x, w = .17 * p.x / 2.9; p.z += sin(a) * w * 1.6 + sin(a * 2.3 + p.y) * w * .3; p.y -= p.x * p.x * .035; n = normalize(vec3(-cos(a) * w * 1.6 * k, 0., 1.)); }
  float s = aJ.w; if (s != 0.) { float c = cos(s), q = sin(s); p.yz = vec2(c * p.y - q * p.z, q * p.y + c * p.z); n.yz = vec2(c * n.y - q * n.z, q * n.y + c * n.z); }
  if (aT.x != 0.) { float c = cos(aT.x), q = sin(aT.x); p.xy = vec2(c * p.x - q * p.y, q * p.x + c * p.y); n.xy = vec2(c * n.x - q * n.y, q * n.x + c * n.y); }
  float c = cos(aI.w), q = sin(aI.w); vL = p; p = vec3(p.x * c + p.z * q, p.y, p.z * c - p.x * q) + aI.xyz; n = vec3(n.x * c + n.z * q, n.y, n.z * c - n.x * q);
  float dip = aJ.z > .5 ? sag(aJ.z > 1.5 ? aI.x : p.x) : 0.; p.y += dip;
  vP = p; vN = n; vUV = aUV; vO = vec3(aO, dip); vM = vec3(aM.x, aJ.y, aT.y);
  float t = aJ.x + aM.y * .12, k = clamp((t + .05 - uBuild) / .05, 0., 1.); if (k > 0.) { p.y += k * k * (aJ.z == 1. ? -46. : 70.); vP = p; }
  if (uFlip > .5) { p.y = -88. - p.y; } gl_Position = k >= 1. ? vec4(2, 2, 2, 1) : uVP * vec4(p, 1);
}`;

// vO: light from above, light from below, how far the road has dipped here
export const SOLID_F = (lite) => HEAD + (lite ? '#define LITE\n' : '') + NOISE + SKY + `
in vec3 vP, vL, vN; in vec4 vUV; in vec3 vO; flat in vec3 vM; uniform sampler2D uGrime, uSigns; uniform sampler2DShadow uShade; uniform mat4 uShadeVP; uniform float uFlip, uLamps; uniform vec3 uBounce, uTints[16], uLampC; uniform vec4 uSpots[6]; layout(location=0) out vec4 o;
float hump(float u) { u = max(1. - u * u, 0.); return u * u * u; } // how the lanes swing round what stands in the road, as traffic.js drives them
#ifndef LITE
#endif
float shade(vec3 p, vec3 n) { vec4 q = uShadeVP * vec4(p + n * .35, 1); vec3 s = q.xyz * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.; s.z -= .0009;
#ifdef LITE
  return texture(uShade, s);
#else
  vec2 t = 1. / vec2(textureSize(uShade, 0)); float r = 0.; r += texture(uShade, s + vec3(-.7, -.35, 0) * t.xyx * vec3(1, 1, 0)); r += texture(uShade, s + vec3(.7 * t.x, .35 * t.y, 0)); r += texture(uShade, s + vec3(-.35 * t.x, .7 * t.y, 0)); r += texture(uShade, s + vec3(.35 * t.x, -.7 * t.y, 0)); return r * .25;
#endif
}
#ifndef LITE
uniform sampler2DShadow uCars; uniform mat4 uCarsVP; float cars(vec3 p) { vec3 s = (uCarsVP * vec4(p, 1)).xyz * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) return 1.; vec2 t = .6 / vec2(textureSize(uCars, 0)); s.z -= .0012; return (texture(uCars, s + vec3(t.x, t.y, 0)) + texture(uCars, s + vec3(-t.x, t.y, 0)) + texture(uCars, s + vec3(t.x, -t.y, 0)) + texture(uCars, s - vec3(t.x, t.y, 0))) * .25; }
#endif
void main() {
#ifdef LITE
  if (uFlip > .5 && vP.y < -44.) discard;
#endif
#ifndef LITE
#endif
  vec3 n = normalize(vN), v = uCam - vP; if (uFlip > .5) v.y = -88. - uCam.y - vP.y; float dist = length(v); v /= dist; if (dot(n, v) < 0.) n = -n; vec3 g = n; int m = int(vM.x + .5);
  vec3 base = vec3(.5), emit = vec3(0); float rough = .6, f0 = .04; vec2 wide = vec2(length(dFdx(vUV.xy)), length(dFdy(vUV.xy))); float px = max(wide.x, wide.y);
  vec4 big = texture(uGrime, vP.zy * vec2(.041, .043) + vP.x * .043), run = texture(uGrime, vec2((vP.x + vP.z) * .13, vP.y * .011 + .3));
  if (m == 0) { // bridge paint after some winters by the sea: faded in the sun, dark runs below ledges, rust at the joints
    float dirt = 1. - vO.x, wide = step(2.4, min(vUV.z, vUV.w)), mid = texture(uGrime, vP.zy * .21 + vP.x * .17).r; base = mix(vec3(.300, .048, .024), vec3(.375, .078, .042), smoothstep(.35, .68, big.r)); base = mix(base, vec3(.27, .045, .024), wide * .16 * h21(floor(vUV.xy / 3.) + floor(vUV.z * 7.3))); base = mix(base, vec3(.50, .150, .095), smoothstep(.5, .8, mid) * .25);
    base = mix(base, vec3(.13, .038, .026), smoothstep(.48, .74, run.r) * .62); base = mix(base, vec3(.085, .034, .024), dirt * .55); float worn = smoothstep(.62, .80, texture(uGrime, vec2(vUV.x, vUV.y * .3) * .11 + vP.xz * .02).g * .8 + dirt * .28); base = mix(base, vec3(.115, .040, .016), worn * .8); rough = mix(.36, .58, mid) + worn * .3;
#ifndef LITE
    if (min(vUV.z, vUV.w) > 1.1) { vec2 e = min(vUV.xy, vUV.zw - vUV.xy); vec2 bend = vec2(0); float near = smoothstep(.13, .04, px);
      if (near > 0.) { float along = e.x < e.y ? vUV.y : vUV.x, d = min(e.x, e.y), row = d < .34 ? .20 : .48, r1 = d - row, r2 = mod(along, .34) - .17, r = length(vec2(r1, r2)); if (r < .052 && min(e.x, e.y) < .6) { vec2 b = vec2(r1, r2) / .052; bend = e.x < e.y ? vec2(b.x * (vUV.x < vUV.z * .5 ? 1. : -1.), b.y) : vec2(b.y, b.x * (vUV.y < vUV.w * .5 ? 1. : -1.)); base *= 1.06; } else if (r < .08 && min(e.x, e.y) < .6) base *= .86; }
      vec2 sm = min(mod(vUV.xy, 3.), 3. - mod(vUV.xy, 3.)); float seam = min(sm.x, sm.y); if (min(vUV.z, vUV.w) > 2.4) base = mix(base, vec3(.11, .030, .018), smoothstep(.055 + px, .0, seam) * clamp(.06 / max(px, .06), 0., 1.) * .55);
      { float rim = min(e.x, e.y), r = .09; if (rim < r + px) { vec2 w = vec2(e.x < e.y ? (vUV.x < vUV.z * .5 ? -1. : 1.) : 0., e.x < e.y ? 0. : (vUV.y < vUV.w * .5 ? -1. : 1.)) * clamp(1. - rim / r, 0., 1.); bend += w * .9 * clamp(r / max(px, r), 0., 1.); near = max(near, .7); base = mix(base, vec3(.46, .15, .10), clamp(1. - rim / r, 0., 1.) * .25); } }
      if (dot(bend, bend) > 0.) { vec3 X = dFdx(vP), Y = dFdy(vP); vec2 a = dFdx(vUV.xy), b = dFdy(vUV.xy); vec3 T = normalize(X * b.y - Y * a.y), B = normalize(Y * a.x - X * b.x); n = normalize(n + (T * bend.x + B * bend.y) * .62 * near); } }
#endif
  } else if (m == 1 || m == 14 || m == 15) { vec4 t = texture(uGrime, vUV.xy * .16 + vP.x * .01); base = (m == 14 ? vec3(.17, .15, .13) : m == 15 ? vec3(.30, .26, .21) : vec3(.40, .385, .355)) * (.55 + .62 * t.r + .25 * (big.r - .5)); base = mix(base, vec3(.075, .066, .052), smoothstep(.46, .80, run.r) * .55); base = mix(base, vec3(.20, .095, .040), smoothstep(.62, .85, run.g) * .35); base *= mix(.55, 1., vO.x); float edge = vP.y + (texture(uGrime, vP.xz * .07 + vP.y * .05).r - .5) * 1.7, wet = smoothstep(-41.4, -42.9, edge); base = mix(base, vec3(.50, .49, .45), smoothstep(-40., -41.2, edge) * smoothstep(-42.2, -41.4, edge) * .4); base = mix(base, mix(vec3(.034, .044, .020), vec3(.085, .080, .046), t.r), wet); rough = mix(.88, .35, wet); if (m == 15) { base = mix(base, vec3(.17, .10, .06), smoothstep(.55, .95, t.g * .6 + run.b * .6) * .55); base *= .7 + .6 * big.b; }
  } else if (m == 2) { vec4 t = texture(uGrime, vP.xz * .19), w = texture(uGrime, vec2(vP.x * .021, vP.z * .17)); float z = abs(vP.z), fine = texture(uGrime, vP.xz * 1.3).r; base = mix(vec3(.115, .112, .108) * (.72 + .55 * t.r), vec3(.17, .165, .155), smoothstep(.4, .7, w.r) * .45) * (.86 + .28 * fine);
    if (vP.x < 450.) { float e = z - 1.5 * hump(vP.x / 34.) + .8 * hump((vP.x - 62.) / 30.), shut = max(smoothstep(66., 36., abs(vP.x)), smoothstep(66., 36., abs(vP.x - 62.))), mid = mix(.16, 3.5, shut); base = mix(base, vec3(.062, .061, .060), smoothstep(.45, .05, abs(abs(e - 5.6) - .85)) * .28); base = mix(base, vec3(.030), smoothstep(.55, 0., abs(e - 5.6)) * smoothstep(.4, .7, w.g) * .5); float worn = .35 + .65 * smoothstep(.36, .62, t.b * .5 + fine * .5), soft1 = .02 + px * .6; vec3 at = abs(e - vec3(mid, 7.65, 3.5)), ln = smoothstep(.075 + soft1, .075 - soft1, at); float mk = max(max(ln.x, ln.y), ln.z * step(fract(vP.x / 9.), .333)), d = fract((vP.x + vP.z) / 6.); mk = max(mk, step(e, mid - .15) * smoothstep(0., .02 + px * .2, d) * smoothstep(.14 + px * .2, .14, d)); base = mix(base, vec3(.60, .59, .55), mk * worn * .88); base = mix(base, vec3(.21, .195, .17), smoothstep(10.2, 11.2, z) * .6); base = mix(base, vec3(.045), smoothstep(.22, .16, abs(mod(vP.x + 90. + 17.5, 35.) - 17.5)) * .9); } rough = .80;
  } else if (m == 3) { base = vec3(.36, .37, .38) * (.75 + .5 * big.r); rough = .42; f0 = .25;
  } else if (m == 4) { base = vec3(.74, .75, .75) * (.88 + .2 * big.r); rough = .38; } else if (m == 16) { base = vec3(.46, .44, .40) * (.55 + .7 * texture(uGrime, vUV.xy * .23 + vL.yz * .11).r) * (.8 + .3 * big.r); rough = .62; } else if (m == 5) { base = vec3(.022); rough = .5; } else if (m == 13) { base = vec3(.02, .025, .03); rough = .08; f0 = .08;
  } else if (m == 6) { base = vec3(.6); emit = uLampC * (.04 + uLamps * 14.); } else if (m == 7) { base = vec3(.35, .02, .02); emit = vec3(3.2, .10, .05) * (.10 + uLamps * 1.2 + vM.z * 1.6); } else if (m == 8) { base = vec3(.03, .3, .1); emit = vec3(.08, 2.4, .7) * (.45 + uLamps * 1.4);
  } else if (m == 9) { vec4 t = texture(uGrime, vUV.xy * .13 + vP.x * .02); base = mix(vec3(.24, .095, .040), vec3(.10, .045, .025), t.b) * (.6 + .7 * t.r); base = mix(base, vec3(.33, .30, .26), smoothstep(.62, .5, t.g + t.b * .4) * .35); rough = .85;
  } else if (m == 10) { vec2 q = vUV.xy / vUV.zw; float k = floor(vM.y + .5); base = pow(texture(uSigns, vec2((mod(k, 2.) + q.x) * .5, 1. - (floor(k * .5) + 1. - q.y) * .125)).rgb, vec3(2.2)); emit = base * uLamps * .5; rough = .4; } else if (m == 11) { base = vec3(.72, .39, .035) * (.8 + .4 * big.r); rough = .5; } else if (m == 12) { base = uTints[int(vM.y + .5)] * (.85 + .3 * big.r); rough = .42; }
  else if (m == 17) { base = uTints[int(vM.y + .5)] * (.9 + .16 * big.r); base = mix(base, vec3(.10, .09, .08), smoothstep(1.3, .2, vL.y) * .45 * (.5 + big.r)); rough = .20; f0 = .045; } else if (m == 18) { base = vec3(.80, .36, .17); rough = .30; f0 = .5; }
  else if (m == 19) { vec2 q = vUV.xy / vUV.zw; float k = floor(vM.y + .5); vec3 t = pow(texture(uSigns, vec2((mod(k, 2.) + q.x) * .5, 1. - (floor(k * .5) + 1. - q.y) * .125)).rgb, vec3(2.2)); base = vec3(.02); emit = t * mix(1.35, .62, uLamps); rough = .25; }
  else if (m == 24) { base = uTints[int(vM.y + .5)] * (.8 + .3 * big.r); rough = .9; }
  else if (m == 20) { base = vec3(.60) * (.45 + .6 * texture(uGrime, vP.xz * .19).r); rough = .8; } else if (m >= 21) { base = m == 21 ? vec3(.30, .10, .035) : m == 22 ? vec3(.035, .10, .33) : vec3(.33, .33, .31); rough = .35; }
  float nv = max(dot(n, v), .02), nl = max(dot(n, uSun), 0.), lit = nl > 0. ? shade(vP - vec3(0, vO.z, 0), g) : 0.;
#ifndef LITE
  if (lit > 0. && vM.x != 6.) lit *= cars(vP);
#endif
  float up = n.y * .5 + .5;
  vec3 E = soft(n) * vO.x + uBounce * (1. - up) * (1. - up) * vO.y; vec3 r = reflect(-v, n); vec3 dif = base * (E + uSunE * nl * lit * .3183);
#ifndef LITE
  if (uLamps > .01) { // street lamps wash the road and the feet of things; floodlights climb the towers
    vec3 q = vP; float s = mod(q.x + 90. + 14., 28.) - 14.; float a = 0.; for (int k = -1; k <= 1; k += 2) { vec3 l = vec3(s, 9.9 - q.y, float(k) * 9.4 - q.z); float d2 = dot(l, l); a += max(dot(n, l) / sqrt(d2), 0.) * (l.y > 0. ? 1. : 0.) / (d2 + 6.); } if (q.y > -3. && q.x < 450. + uSpots[5].w) dif += base * uLampC * a * 34. * uLamps * step(abs(q.z), 60.);
    for (int k = 0; k < 4; k++) { vec3 l = vec3(uSpots[k].xyz) - q; l.z = (q.z > 0. ? 1. : -1.) * uSpots[k].z - q.z; float d2 = dot(l, l), t = max(dot(n, l) / sqrt(d2), 0.); dif += base * vec3(1.0, .74, .45) * t * uLamps * 620. / (d2 + 260.) * smoothstep(62., 14., abs(l.x)); } }
#endif
  float a2 = rough * rough; a2 *= a2; vec3 h = normalize(v + uSun); float nh = max(dot(n, h), 0.), dd = nh * nh * (a2 - 1.) + 1., D = a2 / (3.14159 * dd * dd), k = rough * rough * .5, V = .25 / ((nv * (1. - k) + k) * (nl * (1. - k) + k)), F = f0 + (1. - f0) * pow(1. - max(dot(v, h), 0.), 5.);
  vec3 spec = uSunE * nl * lit * min(D * V * F, 12.); float Fe = f0 + (max(1. - rough, f0) - f0) * pow(1. - nv, 5.);
  vec3 env = r.y > 0. ? sky(r, 1.5 + rough * 6.5) : uBounce * 1.4; spec += env * Fe * mix(vO.x, vO.y, step(r.y, 0.)) * (m == 0 ? .5 : .85);
  vec3 c = dif + spec + emit;
#ifndef LITE
  
#endif
  o = vec4(uFlip > .5 ? hazed(c, vec3(vP.x, -88. - vP.y, vP.z)) : hazed(c, vP), 1);
  if (uFlip < .5) o.rgb = film(o.rgb); else o.rgb = sqrt(min(o.rgb, 8.) / 8.);
}`;

export const SHADE_V = HEAD + `layout(location=0) in vec3 aP; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; layout(location=7) in vec2 aT; uniform mat4 uVP; void main() { vec3 p = aP; float s = aJ.w; if (s != 0.) { float c = cos(s), q = sin(s); p.yz = vec2(c * p.y - q * p.z, q * p.y + c * p.z); } if (aT.x != 0.) { float c = cos(aT.x), q = sin(aT.x); p.xy = vec2(c * p.x - q * p.y, q * p.x + c * p.y); } float c = cos(aI.w), q = sin(aI.w); p = vec3(p.x * c + p.z * q, p.y, p.z * c - p.x * q) + aI.xyz; gl_Position = uVP * vec4(p, 1); }`;
export const SHADE_F = HEAD + `void main() {}`;

// Stays: ribbons that always face the eye and are lit as round cables. They hang in a slight curve, ring when plucked and swing when unhooked.
export const STAY_V = HEAD + SAG + `
layout(location=0) in vec2 aQ; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB; layout(location=3) in float aK;
uniform sampler2D uStay, uCable; uniform mat4 uVP; uniform vec2 uRes; uniform float uFlip, uBuild, uTime, uThick; uniform vec3 uCam; out vec3 vP, vT; out float vE, vW, vD; flat out vec4 vS;
vec3 knot(int i) { vec3 p = texelFetch(uCable, ivec2(clamp(i, 0, 40), int(aK)), 0).xyz; p.z *= sign(aB.z); return p; }
vec3 at(float t) { float f = clamp(t, 0., 1.) * 40.; int i = min(int(f), 39); f -= float(i); vec3 a = knot(i - 1), b = knot(i), c = knot(i + 1), d = knot(i + 2); return b + .5 * f * (c - a + f * (2. * a - 5. * b + 4. * c - d + f * (3. * (b - c) + d - a))); }
void main() { vec4 s = texelFetch(uStay, ivec2(int(aK), 0), 0); float born = .30 + .62 * clamp((aB.x + 90.) / 540., 0., 1.) + .06, k = clamp((uBuild - born) / .05, 0., 1.), t = aQ.x * k; vec3 p = at(t), n = at(t + .012);  if (t > .985) n = 2. * p - at(t - .012); vT = normalize(n - p); vP = p; if (uFlip > .5) { p.y = -88. - p.y; n.y = -88. - n.y; }
  vec4 P = uVP * vec4(p, 1), N = uVP * vec4(n, 1); vec2 d = normalize((N.xy / N.w - P.xy / P.w) * uRes * sign(P.w * N.w) + 1e-6), w = vec2(-d.y, d.x); float wide = .15 * uThick * (1. + s.w * .9) * uRes.y / P.w * 1.2, draw = max(wide, 1.); vW = min(1., wide / draw * 1.25) * step(.0001, k); vD = length(aB - aA) * t; vE = aQ.y; vS = s; P.xy += w * aQ.y * (draw * .5 + .6) / uRes * 2. * P.w; gl_Position = P; }`;
export const STAY_F = (lite) => HEAD + NOISE + SKY + `in vec3 vP, vT; in float vE, vW; flat in vec4 vS; uniform float uFlip, uLamps, uWarm; uniform vec3 uBounce; out vec4 o;
void main() { if (uFlip > .5 && vP.y < -44.) discard; vec3 v = normalize(uCam - vP), side = normalize(cross(vT, v)), n = normalize(side * vE + cross(side, vT) * sqrt(max(1. - vE * vE, 0.))); if (dot(n, v) < 0.) n = -n; float nl = max(dot(n, uSun), 0.);
  vec3 base = mix(vec3(.30, .055, .030), vec3(.80, .27, .06), clamp(vS.x, 0., 1.) * uWarm); base = mix(base, vec3(1., .55, .12), min(vS.w, 1.) * .7); vec3 c = base * (soft(n) + uBounce * (1. - n.y) * .4 + uSunE * nl * .3183); c += uSunE * pow(max(dot(n, normalize(v + uSun)), 0.), 40.) * .10; c += base * vec3(1., .74, .45) * uLamps * .55 * smoothstep(90., 0., vP.y) + base * clamp(vS.x, 0., 1.) * .8 * uWarm + vec3(1.5, .62, .10) * max(vS.w - .6, 0.) * .9;
  c = hazed(c, uFlip > .5 ? vec3(vP.x, -88. - vP.y, vP.z) : vP); float a = smoothstep(1., .45, abs(vE)) * vW; o = uFlip > .5 ? vec4(sqrt(min(c, 8.) / 8.), a) : vec4(film(c), a); }`;

const FILL = `out vec2 vS; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vS = p * 2. - 1.; gl_Position = vec4(vS, .999995, 1); }`;
export const SKY_V = HEAD + FILL;
export const SKY_F = HEAD + NOISE + SKY + `in vec2 vS; uniform vec3 uX, uY, uZ; uniform vec4 uEye; out vec4 o;
float ridge(float a, float k) { return (vn(vec2(a * 9., k)) * .5 + vn(vec2(a * 23., k + 3.)) * .28 + vn(vec2(a * 61., k + 7.)) * .14 + vn(vec2(a * 170., k + 9.)) * .05); }
void main() { vec3 d = normalize(uZ + uX * (vS.x - uEye.z) * uEye.x + uY * (vS.y - uEye.w) * uEye.y); vec3 c = sky(d, max(0., log2(.36 / uEye.y))); /* a long lens would show the squares in the sky's small picture */ float s = dot(d, uSun); c += uSunE * (smoothstep(.99985, .99996, s) * 40. + pow(max(s, 0.), 900.) * .5 + pow(max(s, 0.), 60.) * .02);
  if (d.y < .075 && uHaze.w > 0.) { float a = atan(d.z, d.x); for (int i = 2; i >= 0; i--) { float k = float(i), t = (.012 + k * .011) * uHaze.w * smoothstep(-.9, .5, sin(a * 1.7 + k * 2.2 + 1.1)), h = ridge(a + k * .37, k) * t * 1.5; float q = smoothstep(h + .0007, h - .0004, d.y); if (q > 0.) { vec3 g = vec3(.050, .062, .048) * (soft(vec3(0, .8, 0)) + uSunE * .12) * (.8 + .5 * ridge(a * 3., k + 20.)); g = mix(g, far(d), .60 + k * .14); c = mix(c, g, q); } } if (uSkyR.w > 0. && uFilm.x > 2.6) { vec2 u = vec2(a * 420., d.y * 700.), cell = floor(u); float n = h21(cell + 5.), on = step(.90, n) * smoothstep(.0085, .001, d.y) * step(-.0005, d.y) * step(.42, vn(vec2(a * 5., 3.))); vec2 f = fract(u) - .5; c += vec3(1., .62, .28) * on * exp(-dot(f, f) * 26.) * (.25 + n) * .55; } }
  o = vec4(film(c), 1); }`;

// The sea. Two sheets of waves are added up from sixty-four real swells each frame (deep water: longer waves travel faster), then read at four sizes.
export const WAVE_V = HEAD + `out vec2 vS; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vS = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
export const WAVE_F = HEAD + `in vec2 vS; uniform vec4 uW[32]; layout(location=0) out vec4 o; void main() { vec3 s = vec3(0); for (int i = 0; i < 32; i++) { float a = dot(uW[i].xy, vS) * 6.283185 + uW[i].w, c = cos(a), h = sin(a); s += vec3(uW[i].xy * c, h) * uW[i].z; } o = vec4(s.xy, dot(s.xy, s.xy), s.z); }`;
export const SEA_V = HEAD + `layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uCam; out vec3 vP; void main() { vP = vec3(uCam.x + aP.x, -44., uCam.z + aP.y); gl_Position = uVP * vec4(vP, 1); }`;
export const SEA_F = HEAD + NOISE + SKY + `in vec3 vP; uniform sampler2D uWA, uWB, uMirror; uniform sampler2DShadow uShade; uniform mat4 uShadeVP; uniform vec4 uSea, uTile; uniform vec3 uDeep, uBounce; uniform float uLamps; uniform vec4 uBoats[4]; out vec4 o; // uSea: roughness left over, foam, steepness, mirror smear
mat2 R(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  vec3 v = uCam - vP; float dist = length(v); v /= dist; vec2 p = vP.xz; vec4 a = texture(uWA, p / uTile.x), b = texture(uWB, p / uTile.y), c = texture(uWB, R(.9) * p / uTile.z), e = texture(uWA, R(-.6) * p / uTile.w);
  vec2 s = a.xy + b.xy + (c.xy * R(.9)) * .8 + (e.xy * R(-.6)) * .55; s *= uSea.z; float left = (max(a.z - dot(a.xy, a.xy), 0.) + max(b.z - dot(b.xy, b.xy), 0.) + max(c.z - dot(c.xy, c.xy), 0.) * .64 + max(e.z - dot(e.xy, e.xy), 0.) * .3) * uSea.z * uSea.z + uSea.x, h = a.w + b.w * .4;
  float wake = 0.; for (int i = 0; i < 4; i++) { vec4 q = uBoats[i]; bool big = i == 3; float L = big ? 140. : 8., wide = big ? 11. : 1.1; vec2 d = p - q.xy; float x = d.y * q.w - d.x * q.z, y = d.x * q.w + d.y * q.z, k = x + L * .5; if (k < 0. || k > L * 26. || abs(y) > k * .4 + wide * 2.) continue; float fade = exp(-k / (L * 9.)); wake += smoothstep(wide * 1.2 + k * .022, wide * .3, abs(y)) * fade * smoothstep(0., L * .2, k) * .8; float arm = abs(abs(y) - wide * .8 - k * .33); wake += smoothstep(wide * .55 + k * .02, 0., arm) * fade * .5; s += vec2(q.z, -q.w) * sin(k * 6.283 / (L * .22)) * smoothstep(k * .36 + wide, k * .1, abs(y)) * fade * .07; }
  float gust = .72 + .56 * vn(p * .0041 + uTime * .012); s *= gust; left *= gust * gust; vec3 n = normalize(vec3(-s.x, 1., -s.y)); float nv = max(dot(n, v), .015); vec3 r = reflect(-v, n); r.y = abs(r.y); float sd = sqrt(left);
  // average mirror strength of a rough sea is lower at a glance than that of a flat one
  float F = .02 + .98 * pow(1. - nv, 5.) / (1. + 22. * left); vec3 rs = normalize(vec3(r.x, max(r.y, .02) + sd * .9, r.z)); vec3 up = sky(rs, 1. + clamp(sd * 16., 0., 4.));
  // the bridge in the water: drawn upside down once a frame, then smeared by the slopes
  vec2 q = gl_FragCoord.xy / uRes, t = normalize(v.xz), sv = vec2(dot(s, vec2(-t.y, t.x)) * v.y, dot(s, t)); float reach = uSea.w * smoothstep(0., 60., dist); vec2 off = vec2(sv.x * .9, sv.y * .42) * reach; vec4 m = vec4(0); float sp = (sd * .34 + .004) * reach; for (int i = -1; i <= 2; i++) { float k = float(i); vec4 z = textureLod(uMirror, q + off + vec2(0, -(k + .35 * (h21(gl_FragCoord.xy) - .5)) * sp), 1. + sd * 7.); z.rgb = z.rgb * z.rgb * 8.; m += z * (i == 0 ? .34 : .22); }
  up = up * (1. - clamp(m.a, 0., 1.)) + m.rgb;
  vec4 w = uShadeVP * vec4(vP, 1); vec3 z = w.xyz * .5 + .5; float lit = z.x < 0. || z.x > 1. || z.y < 0. || z.y > 1. ? 1. : texture(uShade, z - vec3(s * .004, .001));
  vec3 body = uDeep * (soft(vec3(0, 1, 0)) + uSunE * max(uSun.y, 0.) * .3183 * (.35 + .65 * lit)); body *= 1. + clamp(h * 1.2, -.4, .8) * .5; body += uDeep * vec3(.7, 1.5, 1.2) * uSunE * pow(max(dot(-v, uSun), 0.), 3.) * max(h + .25, 0.) * .5;
  vec3 col = mix(body, up, clamp(F, 0., 1.));
  { vec3 k = normalize(v + uSun); vec2 g = -k.xz / max(k.y, .05) - s; float v2 = left + .0012, P = exp(-.5 * dot(g, g) / v2) / (6.28318 * v2), H = k.y * k.y; float Fs = .02 + .98 * pow(1. - max(dot(v, k), 0.), 5.); col += uSunE * lit * min(P * Fs / (4. * max(v.y, .06) * H * H), 60.) * .8 * step(.0, uSun.y); }
  // white water: round the islands and piers, along the crests when it blows
  { float d = 1e3; ${TOWERS.slice(1).map((x, i) => `float m${i} = step(${((x + TOWERS[i]) / 2).toFixed(1)}, p.x);`).join(' ')} vec2 i = vec2(p.x - m0 * ${(TOWERS[1] - TOWERS[0]).toFixed(1)} - m1 * ${(TOWERS[2] - TOWERS[1]).toFixed(1)} - m2 * ${(TOWERS[3] - TOWERS[2]).toFixed(1)}, abs(p.y)); float len = mix(mix(mix(2.4, 30.4, m0), 21.9, m1), 30.4, m2); d = length(vec2(i.x, max(i.y - len, 0.))) - 10.4; if (p.x < -80. && p.x > -640.) { vec2 k = vec2(abs(mod(p.x + 90. + 28., 56.) - 28.) - 3.6, abs(p.y) - 13.5); d = min(d, length(max(k, 0.)) + min(max(k.x, k.y), 0.)); }
    float lace = texture(uWB, p / 9.).w * .5 + vn(p * .9 + uTime * .3) * .8 + vn(p * 2.7 - uTime * .5) * .45; float f = smoothstep(4.2, .2, d + lace * 2.2) * .8; f += smoothstep(1. - uSea.y, 1.35 - uSea.y, h * .55 + vn(p * .35) * .55 + length(s) * .5) * uSea.y * smoothstep(.35, .8, lace) * 1.3; f += wake * smoothstep(.15, .8, lace); f = clamp(f, 0., 1.) * exp(-dist * .0012); vec3 white = vec3(.62) * (soft(vec3(0, 1, 0)) + uSunE * max(uSun.y, 0.) * .3183 * lit); col = mix(col, white, f * .8); }
  o = vec4(film(hazed(col, vP)), 1);
}`;

// Glow round a lamp, as a lens and damp air make it. Added on top.
export const GLOW_V = HEAD + SAG + `layout(location=0) in vec2 aQ; layout(location=1) in vec4 aL; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform vec2 uRes; uniform float uFlip, uBuild; uniform vec3 uCam; out vec2 vQ; out vec4 vC; void main() { vec3 p = aL.xyz; if (p.x > -90. && p.x < 450.) p.y += sag(p.x); float d = length(p - uCam); if (uFlip > .5) p.y = -88. - p.y; vec4 P = uVP * vec4(p, 1); float r = aL.w * uRes.y / P.w, k = max(r, uFlip > .5 ? 1.2 : 1.6); vC = vec4(aC.rgb * min(1., r / k * r / k + .05), aC.a) * exp(-d * .0011); vQ = aQ; P.xy += aQ * k * (uFlip > .5 ? vec2(.8, 7. + 90. / k) : vec2(1)) / uRes * 2. * P.w; P.z -= .0004 * P.w; gl_Position = P; }`;
export const GLOW_F = HEAD + `in vec2 vQ; in vec4 vC; uniform float uFlip; out vec4 o; void main() { float r = length(vQ); if (r > 1.) discard; float g = pow(1. - r, 3.) * .55 + exp(-r * r * 90.) * 1.6; if (uFlip > .5) { g = pow(1. - r, 1.6) * vC.a; o = vec4(sqrt(vC.rgb * g * .13), g * .12); } else o = vec4(vC.rgb * g, 0); }`;

// Nine lights at waist height. Each leaves a line of light behind it: where it has just been, read from a small table of heights.
export const TRAIL_V = HEAD + `layout(location=0) in vec2 aQ; uniform sampler2D uTrail; uniform mat4 uVP; uniform vec2 uRes; uniform vec4 uTrailAt; uniform float uFlip; out vec2 vQ; out float vT; flat out int vI;
vec3 at(float j, int i) { vec2 h = texelFetch(uTrail, ivec2(int(clamp(j, 0., 159.)), i), 0).rg; float f = float(i); return vec3(uTrailAt.x + f * uTrailAt.w - (j - uTrailAt.y) * uTrailAt.z, h.x, 6.9 + f * .74 + h.y); }
void main() { int i = gl_InstanceID; float j = aQ.x; vec3 p = at(j, i), n = at(j + 1., i); if (uFlip > .5) { p.y = -88. - p.y; n.y = -88. - n.y; } vec4 P = uVP * vec4(p, 1), N = uVP * vec4(n, 1); vec2 d = normalize((N.xy / N.w - P.xy / P.w) * uRes + 1e-6), w = vec2(-d.y, d.x); float r = max(.42 * uRes.y / P.w, 2.2); P.xy += w * aQ.y * r / uRes * 2. * P.w; vQ = aQ; vT = j / 159.; vI = i; gl_Position = P.w < .5 ? vec4(2, 2, 2, 1) : P; }`;
export const TRAIL_F = HEAD + `in vec2 vQ; in float vT; flat in int vI; uniform float uFlip, uGlow; out vec4 o; void main() { float e = abs(vQ.y), k = exp(-e * e * 38.) * 1.35 + exp(-e * 5.2) * .30 - .0017, fade = pow(1. - vT, 1.25) * smoothstep(0., .012, vT + .012); vec3 c = mix(vec3(1., .50, .20), vec3(1., .80, .52), fract(float(vI) * .618)); c = mix(c, vec3(1., .93, .82), exp(-e * e * 90.) * .7); vec3 q = c * max(k, 0.) * fade * uGlow; o = uFlip > .5 ? vec4(sqrt(q * .3), 0) : vec4(q, 0); }`;
// The dark patch that a thing standing on the road keeps under itself
export const PATCH_V = HEAD + SAG + `layout(location=0) in vec2 aQ; layout(location=1) in vec4 aL; layout(location=2) in vec4 aC; uniform mat4 uVP; out vec2 vQ; out float vS; void main() { float c = cos(aL.w), s = sin(aL.w); vec2 q = aQ * aC.xy; vec3 p = vec3(aL.x + q.x * c + q.y * s, aL.y + sag(aL.x), aL.z + q.y * c - q.x * s); vQ = aQ; vS = aC.z; gl_Position = uVP * vec4(p, 1); gl_Position.z -= .0002 * gl_Position.w; }`;
export const PATCH_F = HEAD + `in vec2 vQ; in float vS; out vec4 o; void main() { vec2 a = smoothstep(vec2(1.), vec2(.55, .35), abs(vQ)); o = vec4(vec3(1. - a.x * a.y * vS), 1); }`;

// The lighthouse beam: two long wedges of lit air. And rain, drawn over everything as short streaks at three depths.
export const BEAM_V = HEAD + `layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform vec3 uCam, uFrom; uniform float uTurn; out vec2 vQ; void main() { float a = uTurn + (gl_InstanceID == 1 ? 3.14159 : 0.), t = aQ.x * .5 + .5; vec3 d = vec3(cos(a), .012, sin(a)), p = uFrom + d * t * 620., s = normalize(cross(d, uCam - p)); p += s * aQ.y * (1.1 + t * 26.); vQ = vec2(t, aQ.y); gl_Position = uVP * vec4(p, 1); }`;
export const BEAM_F = HEAD + NOISE + `in vec2 vQ; uniform vec3 uTint; out vec4 o; void main() { float e = 1. - vQ.y * vQ.y, f = pow(1. - vQ.x, 1.6) / (1. + vQ.x * 7.); o = vec4(uTint * e * e * f * (.9 + .1 * h21(gl_FragCoord.xy)), 0); }`;
export const RAIN_F = HEAD + NOISE + `in vec2 vS; uniform vec2 uRes; uniform float uTime, uRain, uSlant; out vec4 o; void main() { vec2 q = gl_FragCoord.xy / uRes.y; q.x += q.y * uSlant; float a = 0.; for (int i = 0; i < 3; i++) { float k = float(i), s = 95. + k * 60.; vec2 p = vec2(q.x * s, q.y * (3.2 + k * 1.6) + uTime * (6.4 - k * .9)); float c = floor(p.x); p.y += h21(vec2(c, k)) * 17.; vec2 f = fract(p); float on = step(.80, h21(vec2(c, floor(p.y) + k * 31.))); a += on * smoothstep(.5, .0, abs(f.x - .5)) * smoothstep(0., .25, f.y) * smoothstep(1., .55, f.y) * (.075 - k * .015); } o = vec4(vec3(.80, .86, .90), a * uRain); }`;
