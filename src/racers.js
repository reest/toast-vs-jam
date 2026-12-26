// Toast (a very long dachshund in a loaf tin) and Jam (a kiwi in a teacup). Models face -Z.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, G, toonMesh } from './builder.js';
const PI = Math.PI;
export const RACERS = {
  toast: { name: 'Toast', kind: 'The very long dachshund', color: '#1f8a83', win: ['Toast wins by a nose. A long one.', 'Best thing since sliced bread!', 'Good dog. Great driver.'] },
  jam: { name: 'Jam', kind: 'The kiwi who can’t fly', color: '#c81e4a', win: ['Who needs wings?', 'Jam spreads the competition thin.', 'Small bird. Big trophy.'] },
};
function wheel(hub) {
  const b = new Builder();
  b.add(G.tor(.42, .2, 8, 14), '#33202e', [0, 0, 0], [0, PI / 2, 0]).add(G.cyl(.3, .3, .26, 12), hub, [0, 0, 0], [0, 0, PI / 2]).add(G.box(.3, .5, .1), '#fff3d6', [0, 0, 0]);
  return toonMesh(b, .04);
}
export function makeRacer(id) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const body = new Builder(), head = new Builder(), out = { root, tilt, id, ears: [], wheels: [] };
  if (id === 'toast') {
    const tin = '#1f8a83', tinD = '#146862', fur = '#a8481c', tan = '#e39a4c', dark = '#6d2a10';
    // loaf tin: tapered four-sided shell with a rolled rim
    body.add(new THREE.CylinderGeometry(1.5, 1.2, 1, 4, 1, false).rotateY(PI / 4), tin, [0, .75, .15], [0, 0, 0], [1, 1, 1.75]);
    for (const x of [-1.07, 1.07]) body.add(G.cap(.1, 3.5), '#f4c95d', [x, 1.27, .15], [PI / 2, 0, 0]);
    for (const z of [-1.7, 2.0]) body.add(G.cap(.1, 2.1), '#f4c95d', [0, 1.27, z], [0, 0, PI / 2]);
    for (const z of [-.9, 0, .9]) for (const x of [-1, 1]) body.add(G.box(.08, .6, .16), tinD, [x * 1.02, .75, z + .15], [0, 0, -x * .2]);
    body.add(G.cyl(.16, .22, .5, 10), '#8d8791', [-.6, .8, 2.2], [PI / 2.4, 0, 0]).add(G.cyl(.16, .22, .5, 10), '#8d8791', [.6, .8, 2.2], [PI / 2.4, 0, 0]);
    // the long dog
    body.add(G.cap(.55, 2.1), fur, [0, 1.55, .75], [PI / 2 - .12, 0, 0]).add(G.sph(.6), fur, [0, 1.6, 1.8]);
    body.add(G.cap(.5, .7), fur, [0, 1.95, -.55], [-.35, 0, 0]).add(G.sph(.42), tan, [0, 1.75, -.92]);
    for (const x of [-.42, .42]) { body.add(G.cap(.17, .5), tan, [x, 1.6, -1.15], [1.0, 0, 0]); body.add(G.sph(.28), dark, [x * 1.35, 1.35, 1.95]); }
    body.add(G.tor(.36, .07, 6, 16), '#33202e', [0, 1.65, -1.45], [-.5, 0, 0]);
    head.add(G.sph(.55), fur, [0, 0, 0], [0, 0, 0], [1, .95, 1.05]).add(G.cap(.25, .75), tan, [0, -.14, -.8], [PI / 2, 0, 0]).add(G.cap(.2, .7), fur, [0, .02, -.72], [PI / 2, 0, 0]);
    head.add(G.sph(.15), '#2c1026', [0, -.05, -1.4]);
    for (const x of [-.24, .24]) { head.add(G.sph(.15), '#fffdf5', [x, .2, -.44]).add(G.sph(.08), '#2c1026', [x, .2, -.56]).add(G.sph(.09), tan, [x, .4, -.42]); }
    // knitted egg-cosy hat
    head.add(new THREE.SphereGeometry(.6, 14, 6, 0, PI * 2, 0, PI / 2), '#7ba428', [0, .2, .08], [.2, 0, 0], [1, 1.15, 1]).add(G.tor(.57, .1, 6, 18), '#f7e27a', [0, .22, .08], [PI / 2 + .2, 0, 0]).add(G.sph(.23), '#f7e27a', [0, .95, .22]);
    for (const x of [-1, 1]) {
      const e = new Builder(); e.add(G.cap(.2, .6), dark, [0, -.42, 0], [0, 0, 0], [.6, 1, 1.35]);
      const m = toonMesh(e, .035); m.position.set(x * .55, .08, .1); m.userData.side = x; out.ears.push(m);
    }
    const t = new Builder(); t.add(G.cap(.15, .55), fur, [0, .35, 0]).add(G.cap(.12, .5), fur, [0, .85, -.13], [-.5, 0, 0]).add(G.sph(.13), '#6d2a10', [0, 1.14, -.3]); out.tail = toonMesh(t, .03); out.tail.position.set(0, 1.9, 2.05); out.tail.rotation.x = .55;
    out.headY = 2.75; out.headZ = -.75;
  } else {
    const cup = '#fff7ea', jam = '#c81e4a', fl = '#7a5230', fl2 = '#9a6c42', beak = '#f0b58a';
    body.add(G.lathe([[0, .3], [1.75, .42], [1.9, .56], [1.75, .6], [0, .5]], 22), cup, [0, .1, .1]).add(G.tor(1.84, .06, 6, 26), jam, [0, .64, .1], [PI / 2, 0, 0]);
    body.add(G.lathe([[.55, .55], [.95, .75], [1.3, 1.25], [1.4, 1.75], [1.28, 1.75], [1.15, 1.25], [0, 1.05]], 22), cup, [0, .05, .1]);
    body.add(G.tor(1.34, .09, 6, 26), '#e8b13a', [0, 1.8, .1], [PI / 2, 0, 0]).add(G.tor(.42, .13, 8, 14, PI * 1.25), cup, [0, 1.25, 1.55], [0, PI / 2, PI * .4]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2; body.add(G.sph(.2, 8, 6), i % 2 ? jam : '#2f6fb5', [Math.sin(a) * 1.24, 1.32, .1 + Math.cos(a) * 1.24], [0, 0, 0], [1, 1, 1]); }
    body.add(G.sph(.98, 16, 12), fl, [0, 1.95, .2], [0, 0, 0], [1, .9, 1.05]);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .1 + (i / 26) * .75, r = Math.sqrt(1 - y * y * .9) * .98; body.add(G.cone(.13, .5, 5), i % 3 ? fl : fl2, [Math.sin(a) * r, 1.95 + y * .75, .2 + Math.cos(a) * r], [PI * .62 * Math.cos(a), 0, -PI * .62 * Math.sin(a)]); }
    head.add(G.sph(.55), fl, [0, 0, 0]).add(G.sph(.4), fl2, [0, -.08, -.25]).add(G.cone(.15, 1.5, 9), beak, [0, -.22, -1.15], [-PI / 2 - .14, 0, 0]).add(G.sph(.16), beak, [0, -.13, -.5]);
    for (const x of [-.29, .29]) head.add(G.sph(.17), '#fffdf5', [x, .12, -.4]).add(G.sph(.09), '#2c1026', [x * 1.03, .12, -.53]);
    // jam-jar-lid cap with gingham checks
    head.add(G.cyl(.66, .72, .3, 20), jam, [0, .48, .02], [.12, 0, 0]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; head.add(G.box(.2, .3, .08), '#ffe3e0', [Math.sin(a) * .69, .48 - Math.cos(a) * .08, .02 + Math.cos(a) * .69], [.12, a, 0]); }
    head.add(G.cyl(.4, .4, .06, 16), '#ffe3e0', [0, .65, .04], [.12, 0, 0]).add(G.sph(.13), jam, [0, .72, .04]);
    out.headY = 3.05; out.headZ = -.25;
  }
  tilt.add(toonMesh(body));
  out.head = toonMesh(head); out.head.position.set(0, out.headY, out.headZ); tilt.add(out.head);
  out.ears.forEach(e => out.head.add(e)); if (out.tail) tilt.add(out.tail);
  for (const [x, z] of [[-1.2, -1.15], [1.2, -1.15], [-1.25, 1.45], [1.25, 1.45]]) { const w = wheel(id === 'toast' ? '#f4c95d' : '#c81e4a'); w.position.set(x, .55, z); tilt.add(w); out.wheels.push(w); }
  // tea-cosy shield bubble
  out.shield = new THREE.Mesh(new THREE.SphereGeometry(2.9, 18, 12), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: .28, depthWrite: false })); out.shield.position.y = 1.7; out.shield.visible = false; tilt.add(out.shield);
  out.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x2c1026, transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  return out;
}
export function animateRacer(r, k, t, dt) {
  const v = k.v || 0;
  r.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.x -= v * dt * 1.7; w.rotation.y = i < 2 ? -(k.steer || 0) * .4 : 0; });
  const f = Math.min(1, v / 36), flap = Math.sin(t * 19) * .12 * f + Math.sin(t * 3) * .04;
  r.ears.forEach(e => { e.rotation.x = -f * 1.05 + flap; e.rotation.z = e.userData.side * (.18 + f * .35 + flap); });
  if (r.tail) r.tail.rotation.z = Math.sin(t * (6 + f * 8)) * .5;
  r.head.rotation.y = -(k.steer || 0) * .45; r.head.rotation.z = -(k.steer || 0) * .12;
  r.head.position.y = r.headY + Math.sin(t * (5 + f * 12)) * .05;
  if (k.sneeze > 0) r.head.rotation.x = Math.sin(t * 22) * .5; else r.head.rotation.x = 0;
}
