// Welcome: a real 3D car spins its wheels in smoke, drives off to the right,
// comes back from the left and turns into the Car Heaven logo.
// Car model: "Ferrari 458 Italia" by vicent091036 (CC BY 4.0), as shipped with three.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const LIB = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const MODELS = 'https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/';
const START = 1.4;   // skips most of the wait before the car moves
const END = 9.8;
const SPEED = 2.4;   // how fast the welcome film runs: about 3.5 seconds in all

const $ = id => document.getElementById(id);
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const step = (t, a, b) => clamp((t - a) / (b - a));
const out3 = k => 1 - Math.pow(1 - k, 3);
const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

const canvas = $('fx');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
const BG = 0x070506;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);

// a photo studio to reflect in the paint: dark room, long soft boxes
const studio = new THREE.Scene();
studio.background = new THREE.Color(0x140c0e);
function softbox(w, h, x, y, z, power) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
}
softbox(12, 3, 0, 6, 0, 3.2);          // ceiling
softbox(14, .5, 0, 2.2, 7, 4.5);       // long strip in front: the line of light along the doors
softbox(14, .35, 0, .7, 7, 1.2);
softbox(2, 5, -8, 2, 1, 2.6);
softbox(2, 5, 8, 2, -1, 2.2);
softbox(10, 1, 0, 3, -7, 2);
softbox(6, 1.2, -6, 1.2, -4, 1.4);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, .02).texture;
const camera = new THREE.PerspectiveCamera(22, 1, .1, 300);

const key = new THREE.DirectionalLight(0xfff4e0, 1.6); key.position.set(3, 5, 6); scene.add(key);
const rim = new THREE.DirectionalLight(0xff2233, 3); rim.position.set(-6, 3, -5); scene.add(rim);

function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(.55, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function floorDisc(w, d, texture, y) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
}
// glossy showroom floor: a mirror, dimmed by a dark sheet on top
const mirror = new Reflector(new THREE.PlaneGeometry(90, 60), { textureWidth: 512, textureHeight: 512, color: 0x8a8f99 });
mirror.rotation.x = -Math.PI / 2; mirror.position.y = -.02; scene.add(mirror);
const veil = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshBasicMaterial({ color: BG, transparent: true, opacity: .8, depthWrite: false }));
veil.rotation.x = -Math.PI / 2; veil.position.y = -.01; scene.add(veil);
scene.add(floorDisc(11, 7, glowTexture('rgba(225,20,45,.3)', 'rgba(160,0,25,.1)'), -.005));
scene.fog = new THREE.Fog(BG, 30, 70);

// smoke with a torn, cloudy edge instead of a smooth ball
function cloudTexture() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d');
  for (let i = 0; i < 420; i++) {
    const a = rnd(i) * 6.283, d = Math.pow(rnd(i + 1), .7) * 92, r = 10 + rnd(i + 2) * 30;
    const px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, v = 190 + rnd(i + 3) * 60 | 0;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(' + v + ',' + v + ',' + (v + 6) + ',.13)'); g.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const smokeMap = cloudTexture();
const puffs = Array.from({ length: 90 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
  scene.add(s); return s;
});

const car = new THREE.Group(); scene.add(car);
// a line of light: bright in the middle, fading at both ends
function streakTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  for (let y = 0; y < 16; y++) { x.globalAlpha = Math.pow(1 - y / 16, 2.4); x.fillRect(0, 16 + y, 256, 1); x.fillRect(0, 16 - y, 256, 1); }
  return new THREE.CanvasTexture(c);
}
const lineMap = streakTexture();
const light = (color, map) => ({ map, color, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide });
const STREAKS = 110, SPAN = 70;
const streaks = Array.from({ length: STREAKS }, (_, i) => {
  const color = rnd(i + 2) < .16 ? 0xffffff : rnd(i + 2) < .55 ? 0xff1a2e : 0xa60018;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(light(color, lineMap)));
  const front = i % 11 === 0;
  m.position.set(0, front ? .03 + rnd(i + 3) * .25 : .05 + Math.pow(rnd(i + 3), 1.6) * 6, front ? 2 + rnd(i + 4) * 2 : -3 - rnd(i + 4) * 20);
  m.userData = { x: rnd(i + 5) * SPAN, len: 3 + rnd(i + 6) * 11, h: .03 + rnd(i + 7) * .13, speed: 30 + rnd(i + 8) * 34, a: front ? .35 : .35 + rnd(i + 9) * .65 };
  scene.add(m); return m;
});
const glareMap = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,.18)');
const sprite = (color, x, y, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...light(color, glareMap), depthTest: false })); s.position.set(x, y, z); return s; };
const heads = [-.74, .74].map(x => sprite(0xf4f7ff, x, .66, -1.95));
const tails = [-.7, .7].map(x => sprite(0xff1020, x, .84, 2.12));
const trails = [-.7, .7].map(x => {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(1, .16), new THREE.MeshBasicMaterial(light(0xff1428, lineMap)));
  m.rotation.y = Math.PI / 2;       // lies along the car, pointing backwards
  g.add(m); g.position.set(x, .84, 0); return g;
});
car.add(...heads, ...tails, ...trails);

let wheels = [], ready = false, raf = 0, done = null, camDistance = 12;

const draco = new DRACOLoader().setDecoderPath(LIB + 'examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);

loader.load(MODELS + 'ferrari.glb', gltf => {
  const model = gltf.scene.children[0];
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xc00414, metalness: .42, roughness: .3, clearcoat: 1, clearcoatRoughness: .015, envMapIntensity: 1.15 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x4a4e57, metalness: 1, roughness: .2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x05070a, metalness: .2, roughness: .02, clearcoat: 1, envMapIntensity: 1.6 });
  const cabin = new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: .6 });
  ['leather', 'interior_light', 'interior_dark'].forEach(n => model.traverse(o => { if (o.isMesh && o.name.startsWith(n)) o.material = cabin; }));
  const set = (name, material) => { const o = model.getObjectByName(name); if (o) o.material = material; };
  set('body', paint); set('glass', glass); set('trim', chrome);
  ['rim_fl', 'rim_fr', 'rim_rl', 'rim_rr'].forEach(n => set(n, chrome));
  wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map(n => model.getObjectByName(n)).filter(Boolean);
  const shadow = floorDisc(2.62, 5.6, glowTexture('rgba(0,0,0,.95)', 'rgba(0,0,0,.7)'), .004);
  car.add(shadow, model);
  ready = true;
  if (done) begin();
}, undefined, () => { if (done) done(); });

function size() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h))) * quality);   // sharp, but never more pixels than a phone can keep up with
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const half = Math.tan(THREE.MathUtils.degToRad(11));
  camDistance = Math.max(14, 2.5 / (half * camera.aspect));
  camera.updateProjectionMatrix();
  const tag = document.querySelector('#brand .tagline'), small = w < 600;   // readable on phones
  [['font-size', small ? 104 : 66], ['textLength', small ? 1500 : 792], ['x', small ? 640 : 812], ['y', small ? 842 : 812]]
    .forEach(([k, v]) => tag.setAttribute(k, v));
}

// wheels speed up gently and never turn so fast that they seem to run backwards
function wheelAngle(t) {
  const T = 2.5, k = Math.min(t / T, 1);
  return 3 * t + 21 * (T * (k * k * k - k * k * k * k / 2) + Math.max(0, t - T));
}

// half the width of what the camera sees at the car
const edge = () => camDistance * Math.tan(THREE.MathUtils.degToRad(11)) * camera.aspect + 3.2;

// the way back: out of the dark at the far left, sweeping in until it faces you
const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(-22, 0, -13), new THREE.Vector3(-11, 0, -17),
  new THREE.Vector3(-2.4, 0, -6), new THREE.Vector3(0, 0, 0));
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

function frame(t) {
  let x = 0, z = 0, yaw = -Math.PI / 2 - .5, spin = 0, pitch = 0, trail = 0;
  let camX = 0, camY = .5 + camDistance * .052, camZ = camDistance, lookX = 0;
  if (t < 4.5) {                       // standing, wheels spinning, then launching to the right
    const go = step(t, 3.0, 4.35), far = edge() * 2.1;
    x = Math.pow(go, 2.4) * far;
    yaw = -Math.PI / 2 - .5 * (1 - inOut(step(t, 3.0, 3.8)));
    spin = wheelAngle(t);
    pitch = Math.pow(Math.sin(step(t, 3.0, 4.0) * Math.PI), 2) * .04;
    trail = step(t, 3.15, 3.8);
    const chase = Math.pow(Math.sin(step(t, 3.0, 4.5) * Math.PI), 2);   // the camera tries to keep up
    camX = chase * 2.4; lookX = chase * 2.9; camY -= chase * .25;
  } else {
    const k = step(t, 4.5, 7.0), u = 1 - Math.pow(1 - k, 2.6);
    const at = curve.getPointAt(u), dir = curve.getTangentAt(Math.min(u, .999));
    x = at.x; z = at.z;
    yaw = turn(Math.atan2(-dir.x, -dir.z));                // nose follows the road
    spin = u * 24;
    pitch = -Math.pow(Math.sin(step(t, 6.2, 7.3) * Math.PI), 2) * .03; // dips as it brakes
    trail = (1 - step(t, 5.6, 6.8)) * .7;
    camY -= .35 * inOut(step(t, 5.2, 7.2));                // camera sinks low for the last pose
    camZ -= camDistance * .27 * inOut(step(t, 6.0, 7.6));
  }
  camera.position.set(camX, camY, camZ);
  camera.lookAt(lookX, .45, 0);
  scene.fog.near = camDistance + 8; scene.fog.far = camDistance + 45;

  car.position.set(x, 0, z);
  car.rotation.set(0, yaw, 0);
  car.children.forEach(c => { if (!c.isSprite) c.rotation.x = c.isMesh ? -Math.PI / 2 : pitch; });
  wheels.forEach(w => { w.rotation.x = -spin; });

  const rush = step(t, 3.0, 3.6) * (1 - step(t, 6.0, 7.1));
  streaks.forEach(s => {
    const d = s.userData;
    s.visible = rush > 0;
    s.position.x = SPAN / 2 - ((d.x + (t - 3) * d.speed) % SPAN);
    s.scale.set(d.len * (.3 + rush), d.h, 1);
    s.material.opacity = rush * d.a;
  });
  trails.forEach(g => {
    const len = .2 + trail * 5;
    g.children[0].scale.x = len;
    g.children[0].material.opacity = trail;
    g.position.z = 2.1 + len / 2;
  });
  const towards = clamp(-Math.cos(yaw));                   // 1 when the nose points at you
  const flash = step(t, 6.6, 6.95) * (1 - step(t, 7.05, 7.6) * .55);
  heads.forEach(h => {
    const power = towards * (.35 + flash) * step(t, 4.6, 5.0);
    h.material.opacity = Math.min(1, power);
    h.scale.set(.25 + power * .85, .14 + power * .3, 1);
  });
  tails.forEach(s => { s.material.opacity = clamp(Math.cos(yaw) + .55 + trail * .5) * .8; s.scale.set(.55, .35, 1); });

  const clear = 1 - step(t, 3.7, 4.75);
  puffs.forEach((p, i) => {
    const born = .9 + rnd(i) * 2.5, age = t - born;
    if (age <= 0 || clear <= 0) { p.visible = false; return; }
    p.visible = true;
    const side = i % 2 ? 1 : -1, grow = 1 - Math.exp(-age * 1.3);
    p.position.set(-1.25 - grow * rnd(i + 3) * 3.6 + (rnd(i + 5) - .35) * grow * 2.4, .2 + grow * rnd(i + 9) * 1.7, side * (.75 + grow * rnd(i + 13) * 1.6) - .2);
    const s = .35 + grow * (1.1 + rnd(i + 17) * 2.1);
    p.scale.set(s, s, 1);
    p.material.rotation = rnd(i + 21) * 6.28 + age * .2;
    p.material.opacity = Math.min(1, age * 3) * clear * (.13 + rnd(i + 25) * .24);
  });

  if (t < 8.45) renderer.render(scene, camera);   // nothing to draw once the logo covers it

  // the car changes into the logo behind a sweep of light
  const wipe = inOut(step(t, 7.45, 8.4)), pc = wipe * 100;
  canvas.style.clipPath = 'inset(0 0 0 ' + pc + '%)';
  canvas.style.opacity = step(t, 0, .5);
  const brand = $('brand');
  brand.style.visibility = wipe > 0 ? 'visible' : 'hidden';
  brand.style.clipPath = 'inset(-20% ' + (100 - pc) + '% -20% 0)';
  const sweep = $('sweep');
  sweep.style.opacity = wipe > 0 && wipe < 1 ? 1 : 0;
  sweep.style.transform = 'translate3d(' + pc / 100 * innerWidth + 'px,0,0)';
  $('board').style.opacity = wipe;
  const show = (el, k) => { if (el) el.style.opacity = k; };
  document.querySelectorAll('#brand tspan').forEach((el, i) => show(el, step(t, 8.1 + i * .08, 8.45 + i * .08)));
  show(document.querySelector('#brand .tagline'), step(t, 9.0, 9.5));
}

// time advances in small steps, so a busy moment slows the film instead of making the car jump
let clock = 0, last = 0, quality = 1, slow = 0, limit = 0;
function tick(now) {
  const dt = last ? (now - last) / 1000 : 0;
  last = now;
  clock += Math.min(dt, 1 / 12) * SPEED;
  // a weak phone gets a slightly softer picture and keeps the motion fluid
  slow = dt > 1 / 24 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 14 && quality > .7) { quality -= .2; slow = 0; size(); }
  frame(clock);
  if (clock < END) raf = requestAnimationFrame(tick); else if (done) done();
}
function begin() {
  cancelAnimationFrame(raf); clock = START; last = 0; size();
  [3.6, 6.8, 2, 0].forEach(frame);        // build every effect before the film starts, so none of them stalls it
  $('loading').hidden = true;
  clearTimeout(limit); limit = setTimeout(() => { if (done) done(); }, 6000);    // the site always opens, however slow the phone
  raf = requestAnimationFrame(tick);
}
// once the site is open the 3D engine is switched off, so the page scrolls freely
function release() {
  ready = false;
  mirror.dispose(); renderer.dispose(); renderer.forceContextLoss();
}

addEventListener('resize', () => { if (ready && !$('intro').hidden) size(); });

window.lchIntro = {
  play(finish) { done = finish; clearTimeout(this.wait); if (ready) begin(); else this.wait = setTimeout(() => { if (!ready && done) done(); }, 3500); },
  stop() { cancelAnimationFrame(raf); clearTimeout(limit); clearTimeout(this.wait); done = null; setTimeout(release, 1000); },
  frame(t) { if (!ready) return false; cancelAnimationFrame(raf); $('loading').hidden = true; size(); frame(t); return true; }
};
if (window.lchWaiting) window.lchIntro.play(window.lchWaiting);
