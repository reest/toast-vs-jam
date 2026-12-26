// Track definitions plus the mesh builder. Racing happens in "track space": distance along the centre line and offset across it.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, G } from './builder.js';
const PI = Math.PI;
// seq: c cloches (items) | x cereal boxes | b berries | p boost strip | o rolling orange | s sticky puddle
export const TRACKS = [
  { id: 'table', name: 'Tablecloth Turnpike', blurb: 'Sunny side up', W: 8.5, grip: 12, music: 0,
    pts: [[0,110,0],[90,112,0],[148,72,4],[135,5,8],[78,-14,8],[62,-65,4],[72,-122,2],[0,-142,0],[-72,-112,5],[-76,-52,9],[-44,-8,6],[-62,44,2],[-72,92,0]],
    gaps: [[.335, 13], [.70, 14]], seq: 'cbxpobcxbopcbxob',
    sky: ['#58b7e8', '#fff0c9'], fog: ['#fdeecb', 120, 420], sun: '#fff4dd', amb: '#cfd9f2', ground: 'gingham', road: ['#f3d59b', '#e6bf7c', '#d9a860'], kerb: ['#8a4b1f', '#a8622c'], verge: '#c98a45', skirt: '#9a5a28', pool: '#fffaf0', rail: ['#ffffff', '#f6efe6'], props: ['mug', 'carton', 'jar', 'eggcup', 'loaf', 'fork', 'orange', 'bowl', 'teapot'] },
  { id: 'syrup', name: 'Syrup Canyon', blurb: 'Hills, puddles, pancakes', W: 8.2, grip: 10, music: 1,
    pts: [[0,152,0],[80,152,2],[150,122,9],[160,52,12],[104,18,5],[98,-42,2],[148,-92,9],[112,-152,13],[34,-150,6],[0,-92,2],[22,-34,8],[-22,18,12],[-84,2,5],[-108,-60,1],[-166,-62,6],[-184,20,10],[-142,92,4],[-78,146,0]],
    gaps: [[.23, 14], [.49, 14], [.83, 15]], seq: 'cbsxpobcsxbopcsbxoscb',
    sky: ['#e2604a', '#ffd08a'], fog: ['#ffc583', 110, 400], sun: '#ffd9a0', amb: '#d6a0a8', ground: 'waffle', road: ['#dca05a', '#c9873f', '#b87632'], kerb: ['#ffe08a', '#f4c14a'], verge: '#d99a4e', skirt: '#a5622a', pool: '#5a2408', rail: ['#e8a94f', '#c67f2e'], props: ['pancakes', 'pancakes', 'syrup', 'butter', 'cinnamon', 'banana', 'blueberries', 'waffle'] },
  { id: 'fridge', name: 'Midnight Fridge', blurb: 'Icy and slippery', W: 8, grip: 3.1, music: 2,
    pts: [[0,132,0],[70,142,1],[134,112,5],[124,50,8],[62,38,6],[50,-16,2],[108,-52,6],[122,-116,10],[52,-144,7],[-4,-102,3],[-62,-144,1],[-134,-122,5],[-144,-50,10],[-82,-18,7],[-76,42,3],[-142,74,1],[-126,134,0],[-60,142,0]],
    gaps: [[.18, 13], [.52, 14], [.76, 13]], seq: 'cxbpocbxopbcxbopcbxo',
    sky: ['#0d1c4a', '#4f7fc4'], fog: ['#34589c', 90, 360], sun: '#dff1ff', amb: '#7f9be0', ground: 'glass', road: ['#c4e6f7', '#a9d5ee', '#eaf8ff'], kerb: ['#4f8fd8', '#ffffff'], verge: '#e9f5fb', skirt: '#86b4dc', pool: '#1a3f8a', rail: ['#bfe9ff', '#8fd0f5'], props: ['icecubes', 'cheese', 'broccoli', 'bottle', 'tomato', 'carrot', 'carton', 'icecubes'] },
];
export const VERGE = 4.2;
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function canvasTex(size, draw, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.repeat.set(rep, rep); return t;
}
export class Track {
  constructor(def) {
    this.def = def; this.W = def.W; this.lim = def.W + VERGE - 1.2;
    const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], p[2] + 3, p[1])), true, 'centripetal');
    curve.arcLengthDivisions = 1200; this.L = curve.getLength();
    const N = this.N = Math.round(this.L / 2); this.step = this.L / N;
    const mk = () => new Float32Array(N); Object.assign(this, { px: mk(), py: mk(), pz: mk(), tx: mk(), tz: mk(), k: mk(), sl: mk() });
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) { curve.getPointAt(i / N, v); this.px[i] = v.x; this.py[i] = v.y; this.pz[i] = v.z; }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, x = this.px[b] - this.px[a], z = this.pz[b] - this.pz[a], l = Math.hypot(x, z); this.tx[i] = x / l; this.tz[i] = z / l; this.sl[i] = (this.py[b] - this.py[a]) / l; }
    const raw = mk();
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; raw[i] = ((this.tx[b] - this.tx[a]) * -this.tz[i] + (this.tz[b] - this.tz[a]) * this.tx[i]) / (2 * this.step); }
    for (let i = 0; i < N; i++) { let s = 0; for (let j = -4; j <= 4; j++) s += raw[(i + j + N) % N]; this.k[i] = s / 9; }
    this.gaps = def.gaps.map(([f, len]) => { const a = Math.round(f * N), n = Math.round(len / this.step); return { a: a * this.step, b: (a + n) * this.step, ia: a, ib: a + n }; });
  }
  at(s, o) { // interpolated frame
    s = ((s % this.L) + this.L) % this.L; const u = s / this.step, i = Math.floor(u) % this.N, j = (i + 1) % this.N, f = u - Math.floor(u), m = (A) => A[i] + (A[j] - A[i]) * f;
    o.x = m(this.px); o.y = m(this.py); o.z = m(this.pz); let tx = m(this.tx), tz = m(this.tz); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    o.tx = tx; o.tz = tz; o.rx = -tz; o.rz = tx; o.k = m(this.k); o.sl = m(this.sl); return o;
  }
  gapAt(s) { s = ((s % this.L) + this.L) % this.L; for (const g of this.gaps) if (s > g.a && s < g.b) return g; return null; }
  nextGap(s) { s = ((s % this.L) + this.L) % this.L; let best = null, bd = 1e9; for (const g of this.gaps) { const d = (g.a - s + this.L) % this.L; if (d < bd) { bd = d; best = g; } } return { g: best, dist: bd }; }
  place(s, d, h, yaw, M, scale = 1) {
    const o = this.at(s, _o); _E.set(Math.atan(o.sl), Math.atan2(-o.tx, -o.tz) + yaw, 0, 'YXZ');
    return M.compose(_P.set(o.x + o.rx * d, o.y + h, o.z + o.rz * d), _Q.setFromEuler(_E), typeof scale === 'number' ? _S.set(scale, scale, scale) : _S.set(...scale));
  }
  near(x, z) { let m = 1e9; for (let i = 0; i < this.N; i += 2) { const a = this.px[i] - x, b = this.pz[i] - z, q = a * a + b * b; if (q < m) m = q; } return Math.sqrt(m); }
  layout() { // where every pickup and hazard goes
    const out = [], seq = this.def.seq, n = seq.length, r = rng(77), W = this.W;
    for (const g of this.gaps) out.push({ t: 'toaster', s: g.a - 5, d: 0 });
    for (let i = 0; i < n; i++) {
      let s = 45 + (this.L - 75) * i / n;
      for (const g of this.gaps) if (s > g.a - 24 && s < g.b + 24) s = s < (g.a + g.b) / 2 ? g.a - 25 : g.b + 25;
      const c = seq[i], side = r() < .5 ? -1 : 1;
      if (c === 'c') for (const d of [-.7, -.23, .23, .7]) out.push({ t: 'cloche', s, d: d * W });
      if (c === 'x') { const hot = Math.floor(r() * 4); [-.72, -.24, .24, .72].forEach((d, j) => out.push({ t: j === hot ? 'hot' : 'cereal', s, d: d * W })); }
      if (c === 'b') for (let j = 0; j < 6; j++) out.push({ t: 'berry', s: s + j * 3.6, d: Math.sin(j * .55) * side * W * .55 });
      if (c === 'p') out.push({ t: 'pad', s, d: side * W * .42 });
      if (c === 'o') out.push({ t: 'orange', s, d: 0, ph: r() * 6 });
      if (c === 's') { out.push({ t: 'puddle', s, d: side * W * .45 }); out.push({ t: 'berry', s: s, d: -side * W * .55 }); }
    }
    return out;
  }
  build() {
    const g = new THREE.Group(), d = this.def, N = this.N, W = this.W, r = rng(1234), inGap = i => this.gaps.some(q => i >= q.ia && i < q.ib), M = new THREE.Matrix4();
    // road
    const roadTex = canvasTex(256, (c, s) => {
      c.fillStyle = d.road[0]; c.fillRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) { c.fillStyle = d.road[1 + (i % 2)]; c.globalAlpha = .28 + r() * .3; c.beginPath(); c.ellipse(r() * s, r() * s, 1 + r() * 4, 1 + r() * 2.4, r() * 3, 0, 7); c.fill(); }
      c.globalAlpha = .5; c.fillStyle = d.id === 'fridge' ? '#5a9ad6' : '#fff6da'; c.fillRect(s * .485, 0, s * .03, s * .45); c.globalAlpha = 1;
    });
    const rp = [], ru = [], ri = [], sp = [], sc = [], si = [], col = new THREE.Color(), K = 1.1, V = VERGE;
    const prof = [[-W - V - 7, -99, 'skirt'], [-W - V, -.05, 'skirt'], [-W - V, -.05, 'verge'], [-W - K, 0, 'verge'], [-W - K, .16, 'kerb'], [-W, .02, 'kerb'], [W, .02, 'kerb'], [W + K, .16, 'kerb'], [W + K, 0, 'verge'], [W + V, -.05, 'verge'], [W + V, -.05, 'skirt'], [W + V + 7, -99, 'skirt']], pn = prof.length;
    for (let i = 0; i <= N; i++) {
      const j = i % N, x = this.px[j], y = this.py[j], z = this.pz[j], rx = -this.tz[j], rz = this.tx[j];
      for (const q of [-W, 0, W]) { rp.push(x + rx * q, y + .02, z + rz * q); ru.push((q + W) / (2 * W), i * this.step / 16); }
      for (const [q, h, kind] of prof) { sp.push(x + rx * q, h < -50 ? 0 : y + h, z + rz * q); col.set(kind === 'kerb' ? d.kerb[Math.floor(i / 2) % 2] : d[kind]); if (kind !== 'kerb') col.multiplyScalar(.94 + .08 * Math.sin(i * .7 + q)); sc.push(col.r, col.g, col.b); }
      if (i < N && !inGap(i)) {
        for (let q = 0; q < 2; q++) { const a = i * 3 + q, b = a + 3; ri.push(a, a + 1, b, a + 1, b + 1, b); }
        for (const q of [0, 2, 3, 4, 6, 7, 8, 10]) { const a = i * pn + q, b = a + pn; si.push(a, a + 1, b, a + 1, b + 1, b); }
      }
    }
    const mk = (p, idx) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(idx); return q; };
    const rg = mk(rp, ri); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.computeVertexNormals();
    g.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: roadTex, side: THREE.DoubleSide })));
    const sg = mk(sp, si); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.computeVertexNormals();
    g.add(new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    // gap end walls and pools
    for (const q of this.gaps) {
      for (const i of [q.ia, q.ib]) { const j = i % N, a = W + V, rx = -this.tz[j], rz = this.tx[j], x = this.px[j], z = this.pz[j], y = this.py[j], b = a + 7;
        const e = mk([x - rx * a, y, z - rz * a, x + rx * a, y, z + rz * a, x + rx * b, 0, z + rz * b, x - rx * b, 0, z - rz * b], [0, 1, 2, 0, 2, 3]); e.computeVertexNormals(); g.add(new THREE.Mesh(e, new THREE.MeshLambertMaterial({ color: d.kerb[0], side: THREE.DoubleSide }))); }
      const o = this.at((q.a + q.b) / 2, {}), pool = new THREE.Mesh(new THREE.CircleGeometry(24, 30).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: d.pool, emissive: d.pool, emissiveIntensity: .25 })); pool.position.set(o.x, .12, o.z); g.add(pool);
    }
    // ground
    const gt = canvasTex(256, (c, s) => {
      if (d.ground === 'gingham') { c.fillStyle = '#fdf6ea'; c.fillRect(0, 0, s, s); c.fillStyle = 'rgba(47,111,181,.42)'; c.fillRect(0, 0, s / 2, s); c.fillRect(0, 0, s, s / 2); }
      else if (d.ground === 'waffle') { c.fillStyle = '#e9ab55'; c.fillRect(0, 0, s, s); c.fillStyle = '#c17c30'; c.fillRect(s * .14, s * .14, s * .86, s * .86); c.fillStyle = '#d48f3e'; c.fillRect(s * .26, s * .26, s * .74, s * .74); }
      else { c.fillStyle = '#2d57a3'; c.fillRect(0, 0, s, s); c.fillStyle = 'rgba(190,225,255,.16)'; for (let i = 0; i < 6; i++) c.fillRect(0, i * s / 6, s, s / 18); c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2, 0, 7); c.fill(); } }
    }, 1400 / (d.ground === 'waffle' ? 16 : 24));
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: gt })); g.add(gm);
    // sky dome
    const sky = new THREE.SphereGeometry(700, 20, 12), P = sky.attributes.position, sk = [], a = new THREE.Color(d.sky[1]), b = new THREE.Color(d.sky[0]);
    for (let i = 0; i < P.count; i++) { col.copy(a).lerp(b, Math.min(1, Math.max(0, P.getY(i) / 420))); sk.push(col.r, col.g, col.b); }
    sky.setAttribute('color', new THREE.Float32BufferAttribute(sk, 3)); g.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    // edge rail blocks (sugar cubes / waffle sticks / ice)
    const spots = []; for (let s = 0; s < this.L; s += 4.2) if (!this.gapAt(s) && !this.gapAt(s + 2) && !this.gapAt(s - 2)) spots.push(s);
    const rail = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), new THREE.MeshLambertMaterial({ transparent: d.id === 'fridge', opacity: d.id === 'fridge' ? .8 : 1 }), spots.length * 2); let n = 0;
    for (const s of spots) for (const q of [-1, 1]) { this.place(s, q * (W + V - .3), .55, r() * .7, M, .85 + r() * .3); rail.setMatrixAt(n, M); rail.setColorAt(n++, col.set(d.rail[Math.floor(r() * 2)])); }
    rail.frustumCulled = false; g.add(rail);
    // scenery, merged in chunks so off-screen parts are skipped
    const chunks = new Map(), put = (kind, x, z, sc, yaw) => { const key = Math.round(x / 130) + ',' + Math.round(z / 130); if (!chunks.has(key)) chunks.set(key, new Builder()); const B = chunks.get(key); B.base = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(sc, sc, sc)); PROPS[kind](B, r); };
    const placed = []; let tries = 0, made = 0;
    while (made < 105 && tries++ < 4000) {
      const x = (r() - .5) * 520, z = (r() - .5) * 480, kind = d.props[Math.floor(r() * d.props.length)], sc = .8 + r() * .9, rad = 8 * sc;
      if (this.near(x, z) < W + V + 6 + rad || placed.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + rad)) continue;
      placed.push([x, z, rad]); put(kind, x, z, sc, r() * 6.28); made++;
    }
    for (const B of chunks.values()) g.add(new THREE.Mesh(B.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    // start gate: fork, spoon and a banner
    const gate = new Builder(), gx = W + 2.4;
    gate.add(G.cyl(.4, .5, 11, 10), '#c9ccd6', [-gx, 5.5, 0]).add(G.box(2.4, 1.2, .6), '#c9ccd6', [-gx, 11.2, 0]); for (const x of [-.9, -.3, .3, .9]) gate.add(G.box(.32, 3, .5), '#c9ccd6', [-gx + x, 13, 0]);
    gate.add(G.cyl(.4, .5, 11, 10), '#c9ccd6', [gx, 5.5, 0]).add(G.sph(1.7), '#c9ccd6', [gx, 12.6, 0], [0, 0, 0], [1, 1.45, .35]);
    const gg = new THREE.Group(); gg.add(new THREE.Mesh(gate.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 160; const c = bc.getContext('2d'); c.fillStyle = '#c81e4a'; c.fillRect(0, 0, 1024, 160); for (let i = 0; i < 32; i++) for (const y of [0, 1]) { c.fillStyle = (i + y) % 2 ? '#fff3d6' : '#3a1730'; c.fillRect(i * 32, y * 16, 32, 16); c.fillRect(i * 32, 128 + y * 16, 32, 16); }
    c.fillStyle = '#fff3d6'; c.font = '74px Chango, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TOAST vs JAM', 512, 83);
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const bn = new THREE.Mesh(new THREE.PlaneGeometry(gx * 2, 3.3), new THREE.MeshBasicMaterial({ map: bt })); bn.position.y = 9; gg.add(bn); const bk = bn.clone(); bk.rotation.y = PI; gg.add(bk);
    const o = this.at(0, {}); gg.position.set(o.x, o.y, o.z); gg.rotation.y = Math.atan2(-o.tx, -o.tz); g.add(gg);
    const lt = canvasTex(64, (c, s) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#3a1730'; c.fillRect(i * s / 2, j * s / 2, s / 2, s / 2); } }); lt.repeat.set(8, 1.5);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 3).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: lt, polygonOffset: true, polygonOffsetFactor: -2 })); this.place(0, 0, .05, 0, M); line.applyMatrix4(M); g.add(line);
    return g;
  }
}
const _o = {}, _E = new THREE.Euler(), _Q = new THREE.Quaternion(), _P = new THREE.Vector3(), _S = new THREE.Vector3();
const PROPS = {
  mug(b, r) { const c = ['#c81e4a', '#1f8a83', '#f4c95d', '#2f6fb5'][Math.floor(r() * 4)]; b.add(G.lathe([[0, .2], [4, .2], [4.6, 1], [4.6, 10], [4.1, 10], [4.1, 8.6], [0, 8.6]], 20), c).add(G.cyl(4.1, 4.1, .2, 20), '#5a2d14', [0, 8.7, 0]).add(G.tor(2.4, .6, 8, 14, PI), c, [4.4, 5.2, 0], [0, 0, -PI / 2]).add(G.tor(4.65, .2, 6, 24), '#fff3d6', [0, 7, 0], [PI / 2, 0, 0]); },
  carton(b) { b.add(G.box(7, 12, 7), '#f7fbff', [0, 6, 0]).add(G.box(7.1, 3.4, 7.1), '#2f6fb5', [0, 3.4, 0]).add(new THREE.CylinderGeometry(.6, 4.95, 3.4, 4).rotateY(PI / 4), '#dbe9f5', [0, 13.6, 0]).add(G.box(7, 1.8, .5), '#2f6fb5', [0, 15.8, 0]).add(G.sph(1.7), '#2c1026', [1, 8.2, 3.2], [0, 0, 0], [1.2, .8, .25]).add(G.sph(1), '#2c1026', [-1.8, 9.8, 3.3], [0, 0, 0], [1.2, .9, .25]); },
  jar(b, r) { const c = ['#a3123a', '#e07b18', '#5b2a86'][Math.floor(r() * 3)]; b.add(G.lathe([[0, 0], [3.6, 0], [4, .8], [4, 6.6], [3, 7.8], [0, 7.8]], 18), c).add(G.cyl(3.5, 3.6, 1.8, 18), '#fff3d6', [0, 8.6, 0]).add(G.box(4.6, 3, .4), '#fff3d6', [0, 3.8, 3.75]); },
  eggcup(b) { b.add(G.lathe([[0, 0], [2.6, 0], [1, 1], [.9, 2.2], [2.6, 4], [2.8, 5.6], [0, 5.4]], 18), '#2f6fb5').add(G.sph(2.6), '#f6d9b8', [0, 6.8, 0], [0, 0, 0], [1, 1.3, 1]); },
  loaf(b) { b.add(G.box(12, 5, 6), '#c07a35', [0, 2.5, 0]).add(G.cyl(3.3, 3.3, 12, 16), '#a8602a', [0, 5, 0], [0, 0, PI / 2], [1, 1, 1]).add(G.box(.3, 4.6, 5.4), '#f6dfae', [6.1, 2.6, 0]).add(G.cyl(2.9, 2.9, .3, 16), '#f6dfae', [6.1, 4.9, 0], [0, 0, PI / 2]); },
  fork(b) { b.add(G.cyl(.4, .6, 13, 8), '#c9ccd6', [0, 6.5, 0]).add(G.box(3, 1.3, .6), '#c9ccd6', [0, 13.4, 0]); for (const x of [-1.2, -.4, .4, 1.2]) b.add(G.box(.42, 4, .5), '#c9ccd6', [x, 15.6, 0]); b.add(G.sph(2.2), '#f08a1d', [0, .9, 0], [0, 0, 0], [1, .6, 1]); },
  orange(b) { b.add(G.sph(4.4, 18, 12), '#f08a1d', [0, 4.2, 0]).add(G.cyl(.3, .3, .8, 6), '#5b7a1e', [0, 8.7, 0]).add(G.sph(1.4), '#7ba428', [1, 8.9, 0], [0, 0, .3], [1.2, .2, .6]).add(G.sph(3), '#f7a63a', [6.4, 2.9, 2]); },
  bowl(b, r) { b.add(G.lathe([[0, .2], [2.6, .2], [5.6, 3], [6.6, 5.6], [6.1, 5.6], [5.4, 4.6], [0, 4.6]], 22), '#1f8a83').add(G.tor(6.4, .25, 6, 28), '#fff3d6', [0, 5.6, 0], [PI / 2, 0, 0]).add(G.cyl(5.5, 5.5, .2, 20), '#fffaf0', [0, 4.8, 0]); for (let i = 0; i < 11; i++) { const a = r() * 6.28, q = r() * 4; b.add(G.tor(.8, .36, 6, 10), ['#e8a33a', '#c81e4a', '#7ba428'][i % 3], [Math.sin(a) * q, 5.2, Math.cos(a) * q], [PI / 2 + r(), r(), 0]); } },
  teapot(b) { b.add(G.sph(4.6, 18, 12), '#fff7ea', [0, 4.2, 0], [0, 0, 0], [1, .9, 1]).add(G.tor(4.55, .22, 6, 28), '#c81e4a', [0, 4.2, 0], [PI / 2, 0, 0]).add(G.cyl(.7, 1.3, 5, 10), '#fff7ea', [5.6, 5.4, 0], [0, 0, -.8]).add(G.tor(2.2, .5, 8, 14, PI), '#fff7ea', [-4.2, 4.6, 0], [0, 0, PI / 2]).add(G.cyl(2.2, 2.4, .5, 16), '#c81e4a', [0, 8.2, 0]).add(G.sph(.8), '#c81e4a', [0, 9, 0]); },
  pancakes(b, r) { const n = 4 + Math.floor(r() * 7); for (let i = 0; i < n; i++) b.add(G.cyl(5.6, 5.6, 1.35, 20), i % 2 ? '#d08a3c' : '#e8ad5a', [(r() - .5) * 1.1, .8 + i * 1.45, (r() - .5) * 1.1]); const y = n * 1.45; b.add(G.cyl(4.2, 4.6, .5, 16), '#7a3410', [0, y + .35, 0]).add(G.box(2.2, 1.1, 2.2), '#ffe98a', [0, y + 1.1, 0], [0, .5, 0]); for (let i = 0; i < 4; i++) { const a = i * 1.7; b.add(G.cap(.6, 1.8 + r() * 2), '#7a3410', [Math.sin(a) * 5.4, y - 1, Math.cos(a) * 5.4]); } },
  syrup(b) { b.add(G.lathe([[0, 0], [3.4, 0], [3.6, 1], [3.6, 7], [1.3, 10], [1.3, 11.6], [0, 11.6]], 18), '#8a3b10').add(G.cyl(1.7, 1.7, 1.6, 14), '#c81e4a', [0, 12.2, 0]).add(G.box(4.6, 3.6, .4), '#fff3d6', [0, 4.2, 3.4]); },
  butter(b) { b.add(G.box(12, 1, 7), '#fff7ea', [0, .5, 0]).add(G.box(9, 3.6, 4.6), '#ffe27a', [0, 2.8, 0]).add(G.box(1.2, 3.6, 4.6), '#ffeea6', [5.6, 2.8, .4], [0, 0, -.3]); },
  cinnamon(b) { for (const [x, h, t] of [[-1.4, 13, .06], [1.2, 10, -.1], [.2, 15, .02]]) b.add(G.cyl(1, 1, h, 10), '#8c4a22', [x, h / 2, x * .6], [t, 0, t]).add(G.tor(.7, .3, 6, 10), '#6d3414', [x, h, x * .6], [PI / 2, 0, 0]); },
  banana(b) { for (const a of [-.35, .1, .55]) b.add(G.tor(5, 1.1, 8, 14, PI * .8), '#f6d13d', [a * 3, .6, a * 4], [0, a, .3]); b.add(G.sph(1.1), '#5a3a14', [4.6, 2.4, 1]); },
  blueberries(b, r) { for (let i = 0; i < 6; i++) { const q = 1.6 + r() * 1.4, a = i * 1.05; b.add(G.sph(q, 12, 9), '#3b3f9a', [Math.sin(a) * 4, q * .9, Math.cos(a) * 4]).add(G.tor(q * .32, .16, 5, 8), '#262a6e', [Math.sin(a) * 4, q * 1.87, Math.cos(a) * 4], [PI / 2, 0, 0]); } },
  waffle(b) { b.add(G.box(10, 10, 1.4), '#c98234', [0, 5, 0], [-.12, 0, 0]); for (const v of [-4, -1.35, 1.35, 4]) b.add(G.box(10.2, .7, 2), '#e9ab55', [0, 5 + v, v * .12], [-.12, 0, 0]).add(G.box(.7, 10.2, 2), '#e9ab55', [v, 5, 0], [-.12, 0, 0]); },
  icecubes(b, r) { for (let i = 0; i < 5; i++) b.add(G.box(4.4, 4.4, 4.4), ['#bfe9ff', '#dff5ff', '#9ad8f8'][i % 3], [i < 3 ? (i - 1) * 4.7 : (i - 3.5) * 4.8, i < 3 ? 2.2 : 6.6, (r() - .5) * 2], [0, r() * .5, 0]); },
  cheese(b) { b.add(new THREE.CylinderGeometry(9, 9, 5.5, 8, 1, false, 0, .9), '#f8c637', [0, 2.75, -4]).add(G.box(8.9, 5.4, .2), '#ffda63', [0, 2.75, .4], [0, -PI / 2, 0]).add(G.sph(1.2), '#dda11c', [3.2, 5.3, 1.6], [0, 0, 0], [1, .3, 1]).add(G.sph(.8), '#dda11c', [1.6, 5.4, -.4], [0, 0, 0], [1, .3, 1]); },
  broccoli(b, r) { b.add(G.cyl(1.4, 1.9, 7, 9), '#a8cf6a', [0, 3.5, 0]).add(G.cyl(.7, .9, 4, 7), '#a8cf6a', [1.8, 6, 0], [0, 0, -.7]); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i ? 2.7 : 0; b.add(G.sph(2 + r() * .5, 8, 6), i % 2 ? '#3f8f3a' : '#2f7a34', [Math.sin(a) * q, 8.4 + (i ? r() * 1.4 : 2), Math.cos(a) * q]); } },
  bottle(b) { b.add(G.lathe([[0, 0], [2.9, 0], [3.1, 1], [3.1, 9], [1.4, 12], [1.4, 14.4], [0, 14.4]], 16), '#f7fbff').add(G.cyl(1.6, 1.6, 1.2, 14), '#c81e4a', [0, 15, 0]).add(G.cyl(3.15, 3.15, 2.4, 16), '#8fd0f5', [0, 5, 0]); },
  tomato(b) { b.add(G.sph(4, 16, 12), '#d9341f', [0, 3.4, 0], [0, 0, 0], [1.1, .88, 1.1]); for (let i = 0; i < 5; i++) b.add(G.cone(.5, 2.4, 5), '#4c8a2b', [Math.sin(i * 1.26) * 1.1, 6.9, Math.cos(i * 1.26) * 1.1], [PI / 2 * Math.cos(i * 1.26), 0, -PI / 2 * Math.sin(i * 1.26)]); },
  carrot(b) { b.add(G.cone(2, 13, 12), '#f0781d', [0, 6, 0], [PI, 0, 0]); for (let i = 0; i < 5; i++) b.add(G.cap(.45, 4), '#4c9a36', [Math.sin(i * 1.26) * .9, 14.6, Math.cos(i * 1.26) * .9], [.3 * Math.cos(i * 1.26), 0, -.3 * Math.sin(i * 1.26)]); },
};
