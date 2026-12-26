// Race simulation: karts, pickups, hazards, items and the rival driver. No rendering of UI here.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, G } from './builder.js';
import { audio } from './audio.js';
export const LAPS = 3, GRAV = 34, TOP = 34;
export const LEVELS = {
  light: { name: 'Light', note: 'Helps you steer and hops gaps for you', assist: .93, help: true, ai: .84, aiItem: 4.5, aiDrift: 0 },
  golden: { name: 'Golden', note: 'A fair race', assist: .68, ai: .955, aiItem: 2.5, aiDrift: .5 },
  burnt: { name: 'Burnt', note: 'No mercy', assist: .5, ai: 1.02, aiItem: 1.3, aiDrift: 1 },
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), f0 = {}, f1 = {}, M = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), PI = Math.PI;
export const DRIFT_T = [.7, 1.5, 2.4];
export const newKart = (id, d) => ({ id, prog: -9, s: 0, d, y: 0, vy: 0, v: 0, rel: 0, lat: 0, steer: 0, air: false, drift: 0, charge: 0, boost: 0, spin: 0, inv: 0, shield: 0, sneeze: 0, fall: 0, berries: 0, item: null, uses: 0, roll: 0, rollTo: null, done: 0, lap: 0, held: false, ai: null, jumps: 0 });
const lam = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
const ITEM_GEO = {
  cloche: () => new Builder().add(G.cyl(1.25, 1.25, .16, 18), '#e8b13a', [0, -.55, 0]).add(new THREE.SphereGeometry(1.1, 18, 8, 0, PI * 2, 0, PI / 2), '#dfe6f2', [0, -.45, 0]).add(G.sph(.22), '#e8b13a', [0, .78, 0]).add(G.tor(1.1, .08, 6, 20), '#c81e4a', [0, -.38, 0], [PI / 2, 0, 0]),
  cereal: () => { const b = new Builder().add(G.box(1.9, 2.4, 1), '#2f6fb5', [0, 0, 0]).add(G.box(1.94, .5, 1.04), '#f4c95d', [0, .85, 0]).add(G.box(1.94, .22, 1.04), '#fff3d6', [0, -1, 0]); for (const z of [-.53, .53]) b.add(G.tor(.42, .19, 7, 16), '#f4c95d', [0, -.15, z]); return b; },
  hot: () => { const b = new Builder().add(G.box(1.9, 2.2, 1.6), '#c3201b', [0, 0, 0]).add(G.box(1.96, .3, 1.66), '#33202e', [0, 1, 0]).add(G.box(1.96, .3, 1.66), '#33202e', [0, -.95, 0]); for (const z of [-.86, .86]) b.add(G.cone(.42, 1.1, 8), '#ffb01f', [0, .05, z], [0, 0, .35], [1, 1, .35]).add(G.cone(.22, .6, 8), '#fff3b0', [0, -.1, z * 1.08], [0, 0, .35], [1, 1, .4]); for (const x of [-.7, .7]) b.add(G.cone(.2, .55, 6), '#ffb01f', [x, 1.4, 0]); return b; },
  berry: () => { const b = new Builder(); for (let i = 0; i < 12; i++) { const y = 1 - 2 * (i + .5) / 12, r = Math.sqrt(1 - y * y), a = i * 2.4; b.add(G.sph(.26, 7, 5), i % 2 ? '#e0235a' : '#f04a7a', [Math.cos(a) * r * .38, y * .42, Math.sin(a) * r * .38]); } return b.add(G.cone(.3, .22, 5), '#5f9a2c', [0, .56, 0]); },
  pad: () => { const b = new Builder().add(G.box(4.4, .1, 6.6), '#3a1730'); for (const z of [-2, 0, 2]) for (const x of [-1, 1]) b.add(G.box(2.3, .14, .8), '#ffd23f', [x * .85, .03, z + .1], [0, -x * .6, 0]); return b; },
  toaster: () => { const b = new Builder(); b.add(G.box(8.6, 1, 5), '#cdd3df', [0, .1, 0]).add(G.box(8.8, .25, 5.2), '#c81e4a', [0, -.3, 0]); for (const z of [-1.2, 1.2]) b.add(G.box(7.2, .1, .9), '#ff7a1a', [0, .62, z]).add(G.box(7.2, .12, .15), '#33202e', [0, .63, z + .5]).add(G.box(7.2, .12, .15), '#33202e', [0, .63, z - .5]); return b.add(new THREE.CylinderGeometry(.1, 1, 8.6, 3).rotateZ(PI / 2), '#cdd3df', [0, 0, 2.6], [0, 0, 0], [1, .6, 1]); },
  puddle: () => new Builder().add(G.cyl(3.5, 3.6, .09, 22), '#6b2c0a', [0, 0, 0], [0, 0, 0], [1, 1, 1.5]).add(G.cyl(1, 1, .1, 14), '#a8561f', [-1.2, .01, 1.8], [0, 0, 0], [1, 1, 1.4]),
  orange: () => { const b = new Builder().add(G.sph(1.5, 14, 10), '#f08a1d'); for (let i = 0; i < 4; i++) b.add(G.tor(1.49, .06, 4, 20), '#ffc067', [0, 0, 0], [0, i * PI / 4, 0]); return b.add(G.sph(.3), '#5b7a1e', [0, 1.45, 0]); },
  bagel: () => { const b = new Builder().add(G.tor(2.3, 1.25, 12, 26), '#c67b32', [0, 0, 0], [0, PI / 2, 0]); for (let i = 0; i < 40; i++) { const a = i * 2.4, q = 1.5 + (i % 5) * .4; for (const x of [-1, 1]) b.add(G.sph(.14, 5, 4), '#fff0c4', [x * Math.sqrt(Math.max(.1, 1.6 - (q - 2.3) ** 2)), Math.sin(a) * q, Math.cos(a) * q], [0, 0, 0], [.6, 1, 1.6]); } return b; },
  butter: () => new Builder().add(G.box(1.7, .7, 1.2), '#ffe27a', [0, .35, 0], [0, .4, 0]).add(G.cyl(1.4, 1.5, .1, 14), '#fff0a8', [0, .05, 0]),
  egg: () => new Builder().add(G.cyl(1.15, 1.05, .22, 16), '#ffffff', [0, 0, 0]).add(G.sph(.5), '#ffb81f', [0, .16, 0], [0, 0, 0], [1, .75, 1]),
};
export class Race {
  constructor(track, scene, me, foe, level, cb) {
    Object.assign(this, { track, scene, level, cb, t: 0, state: 'grid', clock: 0, count: 3.6, eggs: [], butters: [], shake: 0, bagelWarn: 0 });
    this.me = newKart(me, 2.7); this.foe = newKart(foe, -2.7); this.foe.ai = { d: 0, item: 0, think: 0, dr: 0 }; this.me.ai = { d: 0, item: 0, think: 0, dr: 0 };
    this.karts = [this.me, this.foe]; this.group = new THREE.Group(); scene.add(this.group);
    this.obj = track.layout().map(o => ({ ...o, off: 0, ang: 0 })); this.inst = {};
    this.obj.push({ t: 'bagel', s: track.L * .55, d: 0, off: 0, ang: 0 });
    for (const k of ['cloche', 'cereal', 'hot', 'berry', 'pad', 'toaster', 'puddle', 'orange', 'bagel']) this.mk(k, this.obj.filter(o => o.t === k).length);
    this.mk('butter', 10); this.mk('egg', 6);
    this.parts = []; const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshLambertMaterial(), 170); pm.frustumCulled = false; this.pm = pm; for (let i = 0; i < 170; i++) { pm.setMatrixAt(i, ZERO); pm.setColorAt(i, new THREE.Color(1, 1, 1)); this.parts.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }); } this.pi = 0; this.group.add(pm);
    for (const k of this.karts) { track.at(k.prog, f0); k.s = (k.prog + track.L) % track.L; k.y = f0.y; }
    this.draw();
  }
  mk(k, n) { if (!n) return; const m = new THREE.InstancedMesh(ITEM_GEO[k]().geometry(), lam(k === 'cloche' || k === 'berry' ? { emissive: 0x332222 } : {}), n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); this.inst[k] = m; this.group.add(m); }
  dispose() { this.scene.remove(this.group); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  burst(k, colors, n = 10, up = 7) { const T = this.track.at(k.s, f1); this.puff(T.x + T.rx * k.d, k.y + 1, T.z + T.rz * k.d, colors, n, up, T.tx * k.v * .6, T.tz * k.v * .6); }
  puff(x, y, z, colors, n, up, vx = 0, vz = 0, sp = 9) { const c = new THREE.Color(); for (let i = 0; i < n; i++) { const p = this.parts[this.pi]; p.life = .5 + Math.random() * .4; p.sz = .6 + Math.random(); p.p.set(x, y, z); p.v.set(vx + (Math.random() - .5) * sp, up * (.4 + Math.random() * .8), vz + (Math.random() - .5) * sp); this.pm.setColorAt(this.pi, c.set(colors[i % colors.length])); this.pi = (this.pi + 1) % this.parts.length; } this.pm.instanceColor.needsUpdate = true; }
  sfx(k, n) { if (k === this.me) audio.fx(n); }
  hit(k, why) {
    if (k.inv > 0 || k.fall > 0) return false;
    if (k.shield > 0) { k.shield = 0; k.inv = 1; this.sfx(k, 'shield'); this.burst(k, ['#8fe0ff', '#fff'], 12); return false; }
    k.spin = 1.05; k.inv = 2.6; k.boost = 0; k.drift = 0; k.charge = 0; const lost = Math.min(3, k.berries); k.berries -= lost; this.sfx(k, 'hit'); this.burst(k, ['#fff3d6', '#f04a7a', '#ffd23f'], 16); if (k === this.me) { this.shake = .5; this.cb.hit?.(why); } return true;
  }
  boost(k, t) { k.boost = Math.max(k.boost, t); this.sfx(k, 'boost'); this.burst(k, ['#ffd23f', '#ff7a1a', '#fff3d6'], 8, 4); }
  give(k) { if (k.item || k.roll > 0) return; const other = k === this.me ? this.foe : this.me, gap = other.prog - k.prog, r = Math.random(); k.rollTo = gap > 8 ? (r < .3 ? 'egg' : r < .5 ? 'espresso' : r < .7 ? 'pepper' : r < .88 ? 'triple' : 'cosy') : (r < .42 ? 'butter' : r < .7 ? 'cosy' : r < .9 ? 'espresso' : 'egg'); k.roll = .9; }
  use(k) {
    if (!k.item || k.spin > 0 || k.fall > 0 || this.state !== 'race') return; const o = k === this.me ? this.foe : this.me, it = k.item;
    if (it === 'espresso' || it === 'triple') this.boost(k, 1.15);
    if (it === 'cosy') { k.shield = 8; this.sfx(k, 'shield'); }
    if (it === 'butter') { this.butters.push({ s: k.prog - 4.5, d: k.d, life: 45, own: k }); if (this.butters.length > 10) this.butters.shift(); this.sfx(k, 'throw'); }
    if (it === 'egg') { const dir = o.prog >= k.prog ? 1 : -1; if (this.eggs.length < 6) this.eggs.push({ p: k.prog + dir * 3, d: k.d, v: dir > 0 ? Math.max(k.v, 25) + 24 : -14, own: k, to: o, life: 5 }); this.sfx(k, 'throw'); }
    if (it === 'pepper') { if (o.shield > 0) o.shield = 0; else o.sneeze = 3; audio.fx('sneeze'); this.burst(o, ['#5a4a4a', '#8a7a70'], 16); if (o === this.me) this.cb.hit?.('pepper'); }
    k.uses--; if (k.uses <= 0) k.item = null;
  }
  think(k, dt) { // rival driver (also takes over for the player after the finish)
    const T = this.track, a = k.ai, L = T.L, look = clamp(k.v * .95, 14, 36), W = T.W; a.think -= dt;
    if (a.think <= 0) {
      a.think = .16; let want = clamp(-T.at(k.s + 14, f1).k * -W * 26, -W * .5, W * .5), best = 0; const g = T.nextGap(k.s);
      if (g.dist < 75) want = 0; else for (const o of this.obj) {
        const ahead = (o.s - k.s + L) % L; if (ahead > look + 8 || ahead < 1 || o.off > 0) continue; let w = 0; if (o.t === 'cloche' && !k.item && !k.roll) w = 6; else if (o.t === 'pad') w = 5; else if (o.t === 'cereal') w = 3; else if (o.t === 'berry' && k.berries < 10) w = 2.5; if (!w) continue; w -= Math.abs(o.d - k.d) * .25 + ahead * .03; if (w > best) { best = w; want = o.d; }
      }
      const bad = []; for (const o of this.obj) if (['hot', 'orange', 'puddle', 'bagel'].includes(o.t) && !(o.off > 0)) { const ah = (o.s - k.s + L) % L; if (ah < look && ah > 0) bad.push([o.d, o.t === 'puddle' ? 4.6 : o.t === 'bagel' ? 4.4 : 3]); } for (const b of this.butters) { const ah = b.s - k.prog; if (ah < look && ah > 0) bad.push([b.d, 2.8]); }
      if (bad.length) { let bs = 1e9, bd = want; for (let d = -W + 1; d <= W - 1; d += .9) { let c = Math.abs(d - want) + Math.abs(d - k.d) * .3; for (const [x, r] of bad) if (Math.abs(d - x) < r) c += 30 * this.level.ai; if (c < bs) { bs = c; bd = d; } } want = bd; }
      a.d = want;
    }
    const fr = T.at(k.s, f1), des = Math.atan((a.d - k.d) / 11), steer = clamp((des - k.rel) * 3.4 + k.v * fr.k * (1 - this.assist(k)) / 1.5, -1, 1), g = T.nextGap(k.s);
    if (k.item) { a.item += dt; const o = k === this.me ? this.foe : this.me, gap = o.prog - k.prog; const ok = k.item === 'butter' ? gap < -5 && gap > -45 : k.item === 'egg' ? gap > 6 : k.item === 'cosy' ? true : Math.abs(fr.k) < .02; if (a.item > this.level.aiItem && (ok || a.item > 11)) { this.use(k); a.item = 1; } } else a.item = 0;
    if (Math.abs(fr.k) > .012 && k.v > 26 && !k.air) { a.dr += dt; if (a.dr > 1.7) { a.dr = 0; if (Math.random() < this.level.aiDrift) this.boost(k, .75); } } else a.dr = Math.max(0, a.dr - dt);
    return { steer, hop: g.dist < clamp(k.v * .13, 2, 6) && !k.air, held: false };
  }
  assist(k) { return k === this.me && !k.done ? this.level.assist : .75; }
  step(inp, dt) {
    this.t += dt; const T = this.track, L = T.L; this.shake = Math.max(0, this.shake - dt); this.bagelWarn = Math.max(0, this.bagelWarn - dt);
    if (this.state === 'grid') { const c = this.count; this.count -= dt; if (Math.ceil(c) !== Math.ceil(this.count) && this.count < 3 && this.count > -.01 || (c > 0 && this.count <= 0)) { const n = Math.ceil(this.count); this.cb.count?.(n); audio.fx(n > 0 ? 'count' : 'go'); } if (inp.hop) this.revAt = this.count; if (this.count <= 0) { this.state = 'race'; if (inp.held && this.revAt < 1.05) { this.boost(this.me, 1.1); this.cb.msg?.('Hot start!'); } } }
    const racing = this.state !== 'grid'; if (racing) this.clock += dt;
    for (const k of this.karts) this.move(k, racing ? (k === this.me && !k.done ? inp : this.think(k, dt)) : { steer: k === this.me ? inp.steer : 0, held: false }, dt, racing);
    const [a, b] = this.karts, dp = a.prog - b.prog, dd = a.d - b.d; // bumping
    if (racing && Math.abs(dp) < 3.4 && Math.abs(dd) < 2.7 && Math.abs(a.y - b.y) < 2) { const p = (2.7 - Math.abs(dd)) * .5, q = dd >= 0 ? 1 : -1; a.d = clamp(a.d + p * q, -T.lim, T.lim); b.d = clamp(b.d - p * q, -T.lim, T.lim); if (!this.bump) { a.lat += 5 * q; b.lat -= 5 * q; audio.fx('land'); this.bump = .4; } } this.bump = Math.max(0, (this.bump || 0) - dt);
    this.objects(dt); this.missiles(dt);
    for (const p of this.parts) if (p.life > 0) { p.life -= dt; p.v.y -= 20 * dt; p.p.addScaledVector(p.v, dt); }
  }
  move(k, inp, dt, racing) {
    const T = this.track, L = T.L; for (const q of ['boost', 'spin', 'inv', 'shield', 'sneeze']) k[q] = Math.max(0, k[q] - dt);
    if (k.roll > 0) { const r = k.roll; k.roll -= dt; if (Math.floor(r * 12) !== Math.floor(k.roll * 12)) this.sfx(k, 'tick'); if (k.roll <= 0) { k.roll = 0; k.item = k.rollTo; k.uses = k.item === 'triple' ? 3 : 1; this.sfx(k, 'item'); } }
    if (k.fall > 0) { k.fall -= dt; k.vy -= GRAV * dt; k.y = Math.max(-6, k.y + k.vy * dt); k.prog += k.v * dt * .4; k.v *= .95; if (k.fall <= 0) { const g = k.fg; let p = Math.floor(k.prog / L) * L + g.b + 5; k.prog = p; k.s = ((p % L) + L) % L; k.d = 0; k.rel = 0; k.lat = 0; k.v = 14; k.inv = 1.6; k.y = T.at(k.s, f0).y + 5; k.vy = 0; k.air = true; k.fall = 0; } return; }
    const F = T.at(k.s, f0), st = k.spin > 0 ? 0 : clamp(inp.steer || 0, -1, 1); k.steer += (st - k.steer) * Math.min(1, dt * 11);
    if (inp.hop && !k.air && k.spin <= 0 && racing) { k.vy = F.sl * k.v + 11; k.air = true; this.sfx(k, 'hop'); }
    // drift
    if (k.drift) { k.charge += dt * (.75 + .5 * Math.max(0, k.steer * k.drift)); for (const q of DRIFT_T) if (k.charge >= q && k.charge - dt * 1.25 < q && (k.lv || 0) < DRIFT_T.indexOf(q) + 1) { k.lv = DRIFT_T.indexOf(q) + 1; this.sfx(k, 'spark'); } if (!inp.held || k.spin > 0 || k.v < 13) { const lv = DRIFT_T.filter(q => k.charge >= q).length; if (lv && k.spin <= 0) this.boost(k, [0, .55, 1, 1.6][lv]); k.drift = 0; k.charge = 0; k.lv = 0; } }
    else if (inp.held && !k.air && Math.abs(k.steer) > .3 && k.v > 18 && k.spin <= 0) { k.drift = Math.sign(k.steer); k.charge = 0; k.lv = 0; }
    if (k === this.me && !k.done && this.level.help) { if (Math.abs(st) < .12) k.rel -= clamp(k.d / T.W, -1, 1) * Math.max(0, Math.abs(k.d) / T.W - .35) * dt * 1.6; const g = T.nextGap(k.s); if (racing && !k.air && k.spin <= 0 && k.v > 16 && g.dist < k.v * .1) { k.vy = F.sl * k.v + 12; k.air = true; this.sfx(k, 'hop'); } }
    // speed
    const off = Math.abs(k.d) > T.W + .8 && !k.air; let top = TOP + k.berries * .32;
    if (k.ai && k !== this.me) { const gap = this.me.prog - k.prog; top *= this.level.ai * (1 + clamp(gap / 420, -.1, .1)); }
    if (k.done) top *= .8; if (off) top *= .58; if (k.stick > 0) { top *= .5; k.stick -= dt; } if (k.sneeze > 0) top *= .72; if (k.boost > 0) top = Math.max(top * 1.12, 50); if (!racing) top = 0; if (k.spin > 0) top = 4;
    k.v += (top - k.v) * Math.min(1, dt * (k.boost > 0 ? 4.5 : k.v > top ? 2.2 : .95 + (k.v < 15 ? .8 : 0)));
    // heading
    const turn = (k.drift ? k.drift * (.95 + .75 * k.steer * k.drift) * (1.25 - this.assist(k) * .85) : k.steer * 1.45) * clamp(k.v / 30, 0, 1.15) * (k.air ? .55 : 1) + (k.sneeze > 0 ? Math.sin(this.t * 9) * .5 : 0);
    const ds = k.v * Math.cos(k.rel) / Math.max(.45, 1 - k.d * F.k) * dt; k.rel += turn * dt - F.k * ds * (1 - this.assist(k)) * (k.air ? .4 : 1);
    if (!k.drift && Math.abs(st) < .12) k.rel *= Math.exp(-3 * dt); k.rel = clamp(k.rel, -.8, .8);
    k.lat += (k.v * Math.sin(k.rel) - k.lat) * Math.min(1, dt * (k.drift ? 5 : T.def.grip)); k.d += k.lat * dt;
    if (Math.abs(k.d) > T.lim) { const q = Math.sign(k.d); k.d = q * T.lim; if (k.lat * q > 7) { this.shake = k === this.me ? .15 : this.shake; k.v *= .9; this.sfx(k, 'land'); } k.lat *= -.3; k.rel *= .6; }
    const was = k.prog; k.prog += ds; k.s = ((k.prog % L) + L) % L;
    // height
    const N = T.at(k.s, f0), gap = T.gapAt(k.s);
    if (k.air) { k.vy -= GRAV * dt; k.y += k.vy * dt; if (k.y <= N.y) { if (gap) { if (k.y < N.y - .9) this.drop(k, gap); } else { k.y = N.y; k.air = false; k.vy = 0; this.sfx(k, 'land'); this.burst(k, [T.def.verge], 5, 3); } } }
    else if (gap) { k.air = true; k.vy = 0; } else { const vy = N.sl * k.v; if ((k.pvy || 0) - vy > 5.5 && k.v > 30) { k.air = true; k.vy = k.pvy * .9; } k.pvy = vy; k.y = N.y; }
    // laps
    const lap = Math.floor(k.prog / L); if (lap > k.lap && racing) { k.lap = lap; if (lap >= LAPS) { if (!k.done) { k.done = this.clock; if (k === this.me) this.state = 'over'; this.cb.finish?.(k); } } else if (k === this.me) this.cb.lap?.(lap); }
  }
  drop(k, g) { k.fall = 1; k.fg = g; k.vy = Math.min(k.vy, -4); k.drift = 0; k.charge = 0; k.boost = 0; k.berries = Math.max(0, k.berries - 2); this.sfx(k, 'splash'); this.burst(k, [this.track.def.pool, '#ffffff'], 18, 12); if (k === this.me) this.cb.hit?.('fall'); }
  objects(dt) {
    const T = this.track, L = T.L;
    for (const o of this.obj) {
      if (o.off > 0) { o.off -= dt; continue; }
      if (o.t === 'orange') { const p = o.d; o.d = Math.sin(this.t * 1.15 + o.ph) * T.W * .8; o.ang += (o.d - p) / 1.5; }
      if (o.t === 'bagel') { if (this.state === 'grid') continue; o.s = ((o.s - 13 * dt) % L + L) % L; o.d = Math.sin(o.s * .035) * T.W * .6; o.ang -= 13 * dt / 3; const ah = (o.s - this.me.s + L) % L; if (ah < 95 && ah > 85 && this.bagelWarn <= 0) { this.bagelWarn = 4; this.cb.msg?.('Runaway bagel!'); } }
      for (const k of this.karts) {
        if (k.fall > 0) continue; let ds = o.s - k.s; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; const dd = Math.abs(o.d - k.d), h = k.y - T.at(k.s, f0).y; if (Math.abs(ds) > 5 || dd > 6) continue; const R = (x, z) => Math.abs(ds) < z && dd < x;
        switch (o.t) {
          case 'cloche': if (R(1.9, 1.9) && h < 3.4) { o.off = 2.5; this.give(k); this.burst(k, ['#dfe6f2', '#e8b13a'], 9); this.sfx(k, 'crunch'); } break;
          case 'cereal': if (R(1.9, 1.7) && h < 2.8) { o.off = 9; k.berries = Math.min(10, k.berries + 2); k.v = Math.min(k.v + 2, 48); this.burst(k, ['#2f6fb5', '#f4c95d', '#e8a33a', '#f04a7a'], 16, 9); this.sfx(k, 'crunch'); this.sfx(k, 'berry'); } break;
          case 'hot': if (R(1.8, 1.7) && h < 2.5) { o.off = 9; this.burst(k, ['#ff7a1a', '#c3201b', '#ffd23f'], 20, 11); this.hit(k, 'hot'); } break;
          case 'berry': if (R(1.9, 1.7) && h < 3) { o.off = 10; k.berries = Math.min(10, k.berries + 1); this.sfx(k, 'berry'); } break;
          case 'pad': if (R(3, 3.6) && h < .6 && k.boost < .8) this.boost(k, 1); break;
          case 'toaster': if (R(4.9, 3) && h < 1.3 && k.vy < 12) { k.vy = 18; k.air = true; k.drift = 0; k.v = Math.max(k.v, 30); this.boost(k, .7); this.sfx(k, 'launch'); this.burst(k, ['#e9b765', '#8a4b1f'], 12, 9); } break;
          case 'puddle': if (R(3.5, 4.6) && h < .4 && k.boost <= 0 && k.shield <= 0) { k.stick = .12; if (Math.random() < .25) this.burst(k, ['#6b2c0a', '#a8561f'], 1, 5); } break;
          case 'orange': if (R(2.5, 2.4) && h < 2.4) this.hit(k, 'orange'); break;
          case 'bagel': if (R(2.5, 4) && h < 4.2) this.hit(k, 'bagel'); break;
        }
      }
    }
  }
  missiles(dt) {
    const T = this.track;
    this.eggs = this.eggs.filter(e => { e.life -= dt; e.p += e.v * dt; const near = Math.abs(e.to.prog - e.p); e.d += clamp(e.to.d - e.d, -1, 1) * dt * (near < 40 ? 9 : 4); if (near < 2.8 && Math.abs(e.to.d - e.d) < 2.4 && e.to.y - T.at(e.to.s, f0).y < 3.5) { const ok = this.hit(e.to, 'egg'); this.burst(e.to, ['#ffffff', '#ffb81f'], 16); if (ok && e.own === this.me) this.cb.msg?.('Egg-cellent shot!'); return false; } return e.life > 0; });
    this.butters = this.butters.filter(b => { b.life -= dt; for (const k of this.karts) if (Math.abs(k.prog - b.s) < 1.9 && Math.abs(k.d - b.d) < 1.9 && k.y - T.at(k.s, f0).y < 1.2 && !(b.own === k && b.life > 44)) { const ok = this.hit(k, 'butter'); if (ok && b.own === this.me && k !== this.me) this.cb.msg?.('Buttered!'); return false; } return b.life > 0; });
  }
  draw() {
    const T = this.track, n = {}, bob = Math.sin(this.t * 3) * .18; const set = (t, m) => { const i = n[t] = (n[t] ?? -1) + 1; this.inst[t]?.setMatrixAt(i, m); };
    for (const o of this.obj) {
      if (o.off > 0) { set(o.t, ZERO); continue; }
      if (o.t === 'cloche') T.place(o.s, o.d, 1.5 + bob, this.t * 1.6, M, 1.15); else if (o.t === 'berry') T.place(o.s, o.d, 1.2 + bob, this.t * 2.5, M, 1.05); else if (o.t === 'cereal') T.place(o.s, o.d, 1.25, Math.sin(o.s + o.d) * .25, M); else if (o.t === 'hot') T.place(o.s, o.d, 1.15 + Math.abs(bob) * .4, 0, M);
      else if (o.t === 'orange') { T.place(o.s, o.d, 1.5, 0, M); M.multiply(R.makeRotationZ(-o.ang)); } else if (o.t === 'bagel') { T.place(o.s, o.d, 3.5 + Math.abs(Math.sin(o.s * .12)) * 1.2, 0, M); M.multiply(R.makeRotationX(o.ang)); } else T.place(o.s, o.d, o.t === 'toaster' ? .35 : .07, 0, M);
      set(o.t, M);
    }
    for (let i = 0; i < 10; i++) { const b = this.butters[i]; this.inst.butter.setMatrixAt(i, b ? T.place(b.s, b.d, .05, 0, M) : ZERO); }
    for (let i = 0; i < 6; i++) { const e = this.eggs[i]; this.inst.egg.setMatrixAt(i, e ? T.place(e.p, e.d, 1.2, this.t * 14, M, 1.3) : ZERO); }
    for (const k in this.inst) this.inst[k].instanceMatrix.needsUpdate = true;
    this.parts.forEach((p, i) => { if (p.life > 0) { const s = p.sz * Math.min(1, p.life * 3); M.makeRotationY(p.life * 9).scale(V.set(s, s, s)).setPosition(p.p); this.pm.setMatrixAt(i, M); } else this.pm.setMatrixAt(i, ZERO); }); this.pm.instanceMatrix.needsUpdate = true;
  }
}
const R = new THREE.Matrix4(), V = new THREE.Vector3();
