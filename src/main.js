import * as THREE from '../vendor/three.module.min.js';
import { TRACKS, Track } from './tracks.js';
import { Race, LEVELS, LAPS, DRIFT_T, newKart } from './race.js';
import { RACERS, makeRacer, animateRacer } from './racers.js';
import { audio } from './audio.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let save = { me: 'toast', track: 'table', level: 'light', mute: false, best: {} };
try { save = { ...save, ...JSON.parse(localStorage.getItem('toast-vs-jam') || '{}') }; } catch { }
const store = () => { try { localStorage.setItem('toast-vs-jam', JSON.stringify(save)); } catch { } };
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const ICON = {
  espresso: '<path d="M8 20h26v12a10 10 0 0 1-10 10h-6A10 10 0 0 1 8 32z" fill="#fff3d6"/><path d="M34 23h4a5 5 0 0 1 0 11h-5" fill="none" stroke="#fff3d6" stroke-width="4"/><path d="M11 21h20v4H11z" fill="#6b2c0a"/><path d="M16 15q-4-4 0-9M25 15q-4-4 0-9" fill="none" stroke="#fff3d6" stroke-width="3" stroke-linecap="round"/>',
  butter: '<path d="M5 34h40l-4 7H9z" fill="#fff3d6"/><path d="M10 20l6-6h24l-4 6v13H10z" fill="#ffe27a"/><path d="M36 20l4-6v13l-4 6z" fill="#e0b93c"/>',
  egg: '<path d="M25 6c10-2 11 7 16 12s3 12-3 15-6 9-15 9-9-6-14-10-5-11 0-15 8-10 16-11z" fill="#fff"/><circle cx="25" cy="24" r="8.5" fill="#ffb81f"/><circle cx="22" cy="21" r="2.5" fill="#fff0b5"/>',
  cosy: '<path d="M6 40V28a19 17 0 0 1 38 0v12z" fill="#8fe0ff"/><path d="M6 30l6.300-5 6.300 5 6.400-5 6.300 5 6.300-5 6.400 5v6l-6.400-5-6.300 5-6.300-5-6.400 5-6.300-5L6 36z" fill="#2f6fb5"/><circle cx="25" cy="9" r="4.500" fill="#fff3d6"/>',
  pepper: '<path d="M16 16h18l4 26H12z" fill="#6d5a5a"/><path d="M15 16a10 10 0 0 1 20 0z" fill="#dfe6f2"/><g fill="#2c1026"><circle cx="21" cy="12" r="1.500"/><circle cx="29" cy="12" r="1.500"/><circle cx="25" cy="9.500" r="1.500"/></g><path d="M20 24h10v11H20z" fill="#fff3d6"/>',
};
ICON.triple = ICON.espresso; const icon = i => `<svg viewBox="0 0 50 48" aria-hidden="true">${ICON[i]}</svg>`;
const NAMES = { espresso: 'Espresso boost', triple: 'Triple espresso', butter: 'Butter slick', egg: 'Flying egg', cosy: 'Tea cosy shield', pepper: 'Pepper bomb' };

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
let pr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(pr);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .3, 900), hemi = new THREE.HemisphereLight(0xffffff, 0x886655, 1.7), sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(60, 110, 40); scene.add(hemi, sun);
let baseFov = 70; function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; baseFov = w < h ? clamp(62 / Math.sqrt(w / h) * .82, 66, 80) : 62; cam.fov = baseFov; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
const racers = { toast: makeRacer('toast'), jam: makeRacer('jam') }; for (const r of Object.values(racers)) scene.add(r.root, r.shadow);
let track, trackMesh, race, mode = 'menu', cup = null, T = 0, input = { steer: 0, hop: false, held: false }, finishAt = 0, menuBlend = 0;
function loadTrack(id) {
  if (track?.def.id === id) return; if (trackMesh) { scene.remove(trackMesh); trackMesh.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); }
  const d = TRACKS.find(t => t.id === id); track = new Track(d); trackMesh = track.build(); scene.add(trackMesh); scene.fog = new THREE.Fog(d.fog[0], d.fog[1], d.fog[2]); hemi.color.set(d.amb); hemi.groundColor.set(d.verge); sun.color.set(d.sun); hemi.intensity = d.id === 'fridge' ? 2.3 : 2.1; drawMapBase();
}
// ---------- minimap ----------
const map = $('#map'), mc = map.getContext('2d'); let mp;
function drawMapBase() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < track.N; i++) { a = Math.min(a, track.px[i]); b = Math.max(b, track.px[i]); c = Math.min(c, track.pz[i]); d = Math.max(d, track.pz[i]); } const s = 150 / Math.max(b - a, d - c); mp = (x, z) => [90 + (x - (a + b) / 2) * s, 90 + (z - (c + d) / 2) * s]; }
function drawMap() { mc.clearRect(0, 0, 180, 180); mc.lineJoin = 'round'; for (const [w, c] of [[17, '#3a1730'], [10, '#fff3d6']]) { mc.lineWidth = w; mc.strokeStyle = c; mc.beginPath(); for (let i = 0; i < track.N; i += 5) mc.lineTo(...mp(track.px[i], track.pz[i])); mc.closePath(); mc.stroke(); } const o = {}; for (const k of [race.foe, race.me]) { track.at(k.s, o); const [x, y] = mp(o.x, o.z); mc.fillStyle = RACERS[k.id].color; mc.strokeStyle = '#3a1730'; mc.lineWidth = 4; mc.beginPath(); mc.arc(x, y, k === race.me ? 13 : 10, 0, 7); mc.fill(); mc.stroke(); } }
// ---------- menu ----------
const show = id => { $$('.screen').forEach(s => s.hidden = s.id !== id); $('#hud').hidden = !(id === null || id === 'pause'); document.body.classList.toggle('racing', id === null); };
function syncMenu() { $$('[data-me]').forEach(b => b.setAttribute('aria-pressed', b.dataset.me === save.me)); $$('[data-track]').forEach(b => b.setAttribute('aria-pressed', b.dataset.track === save.track)); $$('[data-level]').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === save.level)); const best = save.best[save.track + save.level]; $('#note').textContent = save.track === 'cup' ? 'All three courses, most wins takes the cup.' : TRACKS.find(t => t.id === save.track).blurb + (best ? `. Best time ${fmt(best)}` : '. 3 laps'); $('#lvnote').textContent = LEVELS[save.level].note; $$('.mute').forEach(b => { b.textContent = audio.muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', !audio.muted); }); }
$('#tracks').innerHTML = TRACKS.map(t => `<button data-track="${t.id}">${t.name}</button>`).join('') + '<button data-track="cup">Breakfast Cup</button>';
$('#levels').innerHTML = Object.entries(LEVELS).map(([k, l]) => `<button data-level="${k}">${l.name}</button>`).join('');
function toMenu() { race?.dispose(); race = null; cup = null; mode = 'menu'; audio.stop(); loadTrack(save.track === 'cup' ? 'table' : save.track); show('menu'); syncMenu(); }
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; audio.unlock(); const d = b.dataset;
  if (d.me) { save.me = d.me; audio.fx('item'); } if (d.level) { save.level = d.level; audio.fx('tick'); } if (d.track) { save.track = d.track; audio.fx('tick'); setTimeout(() => mode === 'menu' && loadTrack(d.track === 'cup' ? 'table' : d.track), 30); } if (b.classList.contains('mute')) { save.mute = !save.mute; audio.mute(save.mute); } store(); if (mode === 'menu') syncMenu(); else $$('.mute').forEach(x => x.textContent = audio.muted ? 'Sound off' : 'Sound on');
  if (b.id === 'go') { cup = save.track === 'cup' ? { i: 0, wins: { toast: 0, jam: 0 } } : null; start(cup ? TRACKS[0].id : save.track); } if (b.id === 'pauseb') pause(); if (b.id === 'resume') resume(); if (b.id === 'restart' || b.id === 'again') { if (cup && b.id === 'again') { if (cup.i >= 2) cup = { i: 0, wins: { toast: 0, jam: 0 } }; else cup.i++; } start(cup ? TRACKS[cup.i].id : save.track); } if (d.menu !== undefined) toMenu(); });
function pause() { if (mode !== 'race' || !race || finishAt) return; mode = 'pause'; show('pause'); audio.suspend(); }
function resume() { if (mode !== 'pause') return; mode = 'race'; show(null); audio.resume(); clearInput(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'race') pause(); else audio.suspend(); } else if (mode !== 'pause') audio.resume(); });
// ---------- race ----------
let toastT = 0; const say = m => { const e = $('#msg'); e.textContent = m; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); };
const HIT = { hot: 'Too spicy!', orange: 'Pulp friction!', bagel: 'Bagelled!', egg: 'Egg on your face!', butter: 'Slippery!', pepper: 'Ah… choo!', fall: 'Splosh!' };
function start(id) {
  audio.resume(); loadTrack(id); race?.dispose(); finishAt = 0; clearInput(); $('#splat').classList.remove('in'); $('#msg').classList.remove('in');
  race = new Race(track, scene, save.me, save.me === 'toast' ? 'jam' : 'toast', LEVELS[save.level], { count: n => { const e = $('#count'); e.textContent = n > 0 ? n : 'GO!'; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }, msg: say, hit: w => { say(HIT[w]); if (w === 'egg') { const s = $('#splat'); s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); } navigator.vibrate?.(60); }, lap: n => { say(n === LAPS - 1 ? 'Final lap!' : `Lap ${n + 1}`); audio.fx('lap'); if (n === LAPS - 1) audio.hurry(true); }, finish });
  mode = 'race'; camS = null; hudKey = ''; show(null); $('#hint').hidden = !!save.seen; if (!save.seen) { save.seen = 1; store(); setTimeout(() => $('#hint').hidden = true, 7000); } audio.play(track.def.music);
}
function finish(k) { if (k !== race.me) { if (!race.me.done) say(`${RACERS[k.id].name} finished!`); return; } const won = !race.foe.done || race.foe.done > k.done; finishAt = T + 2.2; audio.stop(); audio.fx(won ? 'win' : 'lose'); say(won ? 'You win!' : 'So close!'); const id = won ? race.me.id : race.foe.id; race.winner = id; if (cup) cup.wins[id]++; const key = track.def.id + save.level; race.record = !save.best[key] || k.done < save.best[key]; if (race.record) { save.best[key] = k.done; store(); } }
function results() {
  mode = 'results'; const w = race.winner, r = RACERS[w], me = save.me, foe = race.foe.id; show('results'); $('#results').style.setProperty('--w', r.color);
  let t = `${r.name} wins!`, line = r.win[Math.floor(Math.random() * 3)], b = 'Race again'; if (cup) { line = `Cup score: ${RACERS[me].name} ${cup.wins[me]}, ${RACERS[foe].name} ${cup.wins[foe]}`; if (cup.i < 2) b = `Next: ${TRACKS[cup.i + 1].name}`; else { const c = cup.wins[me] > cup.wins[foe] ? me : foe; t = `${RACERS[c].name} takes the Breakfast Cup!`; b = 'New cup'; } }
  $('#rt').textContent = t; $('#rl').textContent = line; $('#rtime').textContent = `Your time ${fmt(race.me.done)}`; $('#rbest').textContent = race.record ? 'New best time!' : `Best ${fmt(save.best[track.def.id + save.level])}`; $('#again').textContent = b;
}
// ---------- input ----------
const keys = {}; let touchSteer = 0, sid = null, sx = 0; const stick = $('#stick'), knob = $('#knob'), R = 52;
function clearInput() { for (const k in keys) keys[k] = false; touchSteer = 0; sid = null; input.held = input.hop = false; stick.classList.remove('on'); knob.style.transform = ''; $('#hop').classList.remove('on'); }
const zone = $('#zone'); zone.addEventListener('pointerdown', e => { e.preventDefault(); if (sid !== null) return; sid = e.pointerId; sx = e.clientX; try { zone.setPointerCapture(sid); } catch { } stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); });
zone.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let dx = e.clientX - sx; if (Math.abs(dx) > R) { sx += dx - Math.sign(dx) * R; dx = Math.sign(dx) * R; stick.style.left = sx + 'px'; } const u = dx / R; touchSteer = Math.sign(u) * Math.max(0, Math.abs(u) - .08) / .92; knob.style.transform = `translateX(${dx}px)`; });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId !== sid) return; sid = null; touchSteer = 0; stick.classList.remove('on'); knob.style.transform = ''; });
const hop = $('#hop'); hop.addEventListener('pointerdown', e => { e.preventDefault(); try { hop.setPointerCapture(e.pointerId); } catch { } input.hop = input.held = true; hop.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) hop.addEventListener(n, () => { input.held = false; hop.classList.remove('on'); });
$('#item').addEventListener('pointerdown', e => { e.preventDefault(); race && race.use(race.me); });
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('touchmove', e => { if (mode === 'race') e.preventDefault(); }, { passive: false }); addEventListener('gesturestart', e => e.preventDefault());
addEventListener('keydown', e => { if (mode !== 'race' && mode !== 'pause') return; if (e.code === 'Escape' || e.code === 'KeyP') { mode === 'race' ? pause() : resume(); return; } if (mode !== 'race') return; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') input.hop = input.held = true; if (['ShiftLeft', 'ShiftRight', 'KeyE', 'Enter', 'ArrowDown'].includes(e.code)) race.use(race.me); });
addEventListener('keyup', e => { keys[e.code] = false; if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) input.held = !!(keys.Space || keys.ArrowUp || keys.KeyW); }); addEventListener('blur', () => mode === 'race' && clearInput());
// ---------- frame ----------
let camS = null, hudKey = ''; const o = {}, q = {}, cp = new THREE.Vector3(), cl = new THREE.Vector3(), E = new THREE.Euler();
function poseKart(r, k, dt) {
  track.at(k.s, o); const x = o.x + o.rx * k.d, z = o.z + o.rz * k.d, fx = o.tx * Math.cos(k.rel) + o.rx * Math.sin(k.rel), fz = o.tz * Math.cos(k.rel) + o.rz * Math.sin(k.rel), h = k.y - o.y;
  k.vis = (k.vis || 0) + ((k.drift * .5 || 0) - (k.vis || 0)) * Math.min(1, dt * 9); const spin = k.spin > 0 ? (1.05 - k.spin) / 1.05 * Math.PI * 4 : 0;
  r.root.position.set(x, k.y, z); r.root.rotation.set(k.air ? clamp(k.vy * .018, -.35, .35) : Math.atan(o.sl), Math.atan2(-fx, -fz) - k.vis - spin, 0, 'YXZ'); r.tilt.rotation.z = -k.steer * .09 - k.vis * .16; r.tilt.position.y = k.air || k.v < 1 ? 0 : Math.abs(Math.sin(T * 24 + k.d)) * .05; const sq = k.boost > 0 ? 1.07 : 1; r.tilt.scale.set(2 - sq, 2 - sq, sq);
  r.root.visible = !(k.inv > 0 && k.spin <= 0 && Math.floor(T * 14) % 2) && !(k.fall > 0 && k.y < 0); r.shield.visible = k.shield > 0 && (k.shield > 1.5 || Math.floor(T * 10) % 2 === 0); r.shadow.visible = !track.gapAt(k.s) && k.fall <= 0; r.shadow.position.set(x, o.y + .09, z); r.shadow.rotation.set(Math.atan(o.sl), r.root.rotation.y, 0, 'YXZ'); const s = clamp(1 - h * .06, .4, 1); r.shadow.scale.set(s * .85, 1, s * 1.25); animateRacer(r, k, T, dt);
  if (k.drift && !k.air && Math.random() < dt * 45) { const lv = DRIFT_T.filter(q => k.charge >= q).length; race.puff(x - fx * 1.8 - o.rx * k.drift * 1.2, k.y + .3, z - fz * 1.8 - o.rz * k.drift * 1.2, [['#fff3d6'], ['#ffd23f'], ['#ff7a1a'], ['#f0357a']][lv], lv ? 2 : 1, 4, 0, 0, 5); } if (k.boost > 0 && Math.random() < dt * 40) race.puff(x - fx * 2.3, k.y + .8, z - fz * 2.3, ['#ff7a1a', '#ffd23f'], 1, 2, 0, 0, 3);
}
function camera(k, dt) {
  const back = 10.4 + (k.boost > 0 ? 1.2 : 0), wide = cam.aspect > 1; if (!camS) camS = { d: k.d, y: k.y, r: 0, f: baseFov }; const a = Math.min(1, dt * 7); camS.d += (k.d - camS.d) * a; const ty = k.fall > 0 ? track.at(k.s, o).y : k.y; camS.y += (ty - camS.y) * Math.min(1, dt * 6); camS.r += (k.rel - camS.r) * Math.min(1, dt * 4);
  track.at(k.s, o); track.at(k.s + 9, q); let tx = o.tx * .55 + q.tx * .45, tz = o.tz * .55 + q.tz * .45; const r = camS.r * .6, c = Math.cos(r), s = Math.sin(r); const fx = tx * c - tz * s, fz = tz * c + tx * s; const x = o.x + o.rx * camS.d, z = o.z + o.rz * camS.d;
  track.at(k.s - back, q); cp.set(x - fx * back, Math.max(camS.y + (wide ? 4.6 : 5.4), q.y + 3.2), z - fz * back); cl.set(x + fx * 9, camS.y + (wide ? 1.4 : .2) + o.sl * 7, z + fz * 9); if (race.shake > 0) { cp.x += (Math.random() - .5) * race.shake * 1.6; cp.y += (Math.random() - .5) * race.shake * 1.6; }
  cam.position.copy(cp); cam.lookAt(cl); camS.f += (baseFov + (k.boost > 0 ? 11 : 0) - camS.f) * Math.min(1, dt * 5); cam.fov = camS.f; cam.updateProjectionMatrix();
}
function menuScene(dt) {
  const s = track.L - 9; for (const [id, d] of [['toast', -2.7], ['jam', 2.7]]) { const r = racers[id], on = id === save.me; const k = r.menu ||= newKart(id, d); k.s = s; k.d = d; k.steer = Math.sin(T * 1.3 + d) * .3; k.v = 0; track.at(s, o); k.y = o.y + (on ? Math.abs(Math.sin(T * 4.2)) * .8 : 0); k.air = on; k.vy = 0; poseKart(r, k, dt); r.shield.visible = false; }
  menuBlend += ((save.me === 'toast' ? -1 : 1) - menuBlend) * Math.min(1, dt * 4); track.at(s, o); const wide = cam.aspect > 1, a = Math.sin(T * .3) * .22 + .3 * menuBlend, D = wide ? 13 : 20, px = o.x + o.rx * menuBlend * .7, pz = o.z + o.rz * menuBlend * .7, fx = o.tx * Math.cos(a) + o.rx * Math.sin(a), fz = o.tz * Math.cos(a) + o.rz * Math.sin(a);
  cam.position.set(px + fx * D, o.y + 4.8, pz + fz * D); const sh = wide ? 4.6 : 0; cam.lookAt(px - o.rx * sh, o.y + (wide ? 1.8 : -4.2), pz - o.rz * sh); cam.fov = wide ? 50 : 58; cam.updateProjectionMatrix();
}
function hud() {
  const k = race.me, first = k.prog >= race.foe.prog, key = [Math.min(LAPS, Math.max(1, k.lap + 1)), first, k.berries, k.item, k.uses, k.roll > 0 ? Math.floor(k.roll * 12) : 0].join(); $('#time').textContent = fmt(k.done || race.clock); if (key === hudKey) return; hudKey = key; $('#lap').textContent = `Lap ${Math.min(LAPS, Math.max(1, k.lap + 1))}/${LAPS}`; const p = $('#pos'); p.innerHTML = first ? '1<small>st</small>' : '2<small>nd</small>'; p.classList.toggle('two', !first); $('#ber').textContent = k.berries;
  const it = $('#item'), ids = Object.keys(NAMES); it.classList.toggle('full', !!k.item); it.innerHTML = k.roll > 0 ? icon(ids[Math.floor(k.roll * 12) % 6]) : k.item ? icon(k.item) + (k.item === 'triple' ? `<b>${k.uses}</b>` : '') : ''; it.setAttribute('aria-label', k.item ? 'Use ' + NAMES[k.item] : 'No item'); $('#iname').textContent = k.item ? NAMES[k.item] : '';
}
const DT = 1 / 60; let last = 0, acc = 0, slow = 0, mapT = 0;
function sim(dt) { const ks = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); input.steer = sid !== null ? touchSteer : ks; const i = window.__auto === 1 && !race.me.done ? race.think(race.me, dt) : input; race.step(i, dt); input.hop = false; }
function view(dt) {
  if (mode === 'menu') menuScene(dt); else if (race) { race.draw(); poseKart(racers[race.me.id], race.me, dt); poseKart(racers[race.foe.id], race.foe, dt); if (mode === 'results') { const k = race.winner === race.me.id ? race.me : race.foe; track.at(k.s, o); const a = T * .5; cam.position.set(o.x + o.rx * k.d + Math.sin(a) * 15, k.y + 5, o.z + o.rz * k.d + Math.cos(a) * 15); cam.lookAt(o.x + o.rx * k.d, k.y - (cam.aspect > 1 ? 0 : 2.4), o.z + o.rz * k.d); cam.fov = 60; cam.updateProjectionMatrix(); } else { camera(race.me, dt); hud(); if ((mapT -= dt) < 0) { mapT = .08; drawMap(); } audio.engine(race.me.v, race.me.done ? 0 : 1, race.me.drift ? 1 : 0); } }
  renderer.render(scene, cam);
}
function tick(ms) { requestAnimationFrame(tick); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (window.__manual) return; T += dt; if (mode === 'pause') return; if (race && (mode === 'race' || mode === 'results')) { acc += dt; while (acc >= DT) { sim(DT); acc -= DT; } if (finishAt && T > finishAt && mode === 'race') { finishAt = 0; results(); } } view(dt); if (mode === 'race') { slow += ((dt > .024 ? 1 : -1.5) - slow * 0) * dt; slow = Math.max(0, slow); if (slow > 1.5 && pr > 1) { pr = Math.max(1, pr - .35); renderer.setPixelRatio(pr); resize(); slow = 0; } } }
window.__game = { adv(n, draw = true) { for (let i = 0; i < n; i++) { T += DT; if (race) sim(DT); if (finishAt && T > finishAt) { finishAt = 0; results(); } } if (draw) { view(DT); if (mode === 'race') for (let i = 0; i < 30; i++) { camera(race.me, DT); } renderer.render(scene, cam); } }, get race() { return race; }, get mode() { return mode; }, get track() { return track; }, info: () => renderer.info.render, input, pose: view };
audio.mute(save.mute); if (!TRACKS.some(t => t.id === save.track) && save.track !== 'cup') save.track = 'table'; if (!LEVELS[save.level]) save.level = 'light'; if (!RACERS[save.me]) save.me = 'toast';
document.fonts.load('40px Chango').catch(() => { }).finally(() => { toMenu(); $('#load').remove(); requestAnimationFrame(tick); });
