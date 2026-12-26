// Merges many small coloured primitives into one vertex-coloured mesh (one draw call).
import * as THREE from '../vendor/three.module.min.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
export const G = {
  box: (x = 1, y = 1, z = 1) => new THREE.BoxGeometry(x, y, z),
  sph: (r = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h),
  cyl: (a = 1, b = 1, h = 1, n = 14, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  cone: (r = 1, h = 1, n = 12) => new THREE.ConeGeometry(r, h, n),
  tor: (R = 1, r = .3, a = 8, b = 18, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc),
  cap: (r = .5, l = 1) => new THREE.CapsuleGeometry(r, l, 5, 12),
  lathe: (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n),
};
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.base = null; }
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
    _s.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    _m.compose(_p.set(...pos), _q.setFromEuler(_e.set(...rot)), _s);
    if (this.base) _m.premultiply(this.base);
    _n.getNormalMatrix(_m); _c.set(color);
    const off = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
    if (geo.index) for (const k of geo.index.array) this.i.push(k + off); else for (let k = 0; k < P.count; k++) this.i.push(k + off);
    geo.dispose(); return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}
let ramp;
function toonRamp() {
  if (!ramp) { ramp = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true; }
  return ramp;
}
const ink = new THREE.MeshBasicMaterial({ color: 0x2c1026, side: THREE.BackSide });
export function toonMesh(b, outline = .045) {
  const g = b.geometry(), m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide }));
  if (outline) {
    const o = g.clone(), P = o.attributes.position, N = o.attributes.normal;
    for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * outline, P.getY(i) + N.getY(i) * outline, P.getZ(i) + N.getZ(i) * outline);
    m.add(new THREE.Mesh(o, ink));
  }
  return m;
}
