// Welcome: a real 3D car spins its wheels in smoke, drives off to the right,
// comes back from the left and turns into the Car Heaven logo.
// Car model: "Ferrari 458 Italia" by vicent091036 (CC BY 4.0), as shipped with three.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const LIB = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const MODELS = 'https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/';
const END = 9.6;

const $ = id => document.getElementById(id);
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const step = (t, a, b) => clamp((t - a) / (b - a));
const out3 = k => 1 - Math.pow(1 - k, 3);
const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

const canvas = $('fx');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .86;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture;
const camera = new THREE.PerspectiveCamera(30, 1, .1, 200);

const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(3, 5, 6); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc0ff, 2.2); rim.position.set(-6, 3, -5); scene.add(rim);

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
scene.add(floorDisc(16, 9, glowTexture('rgba(150,165,200,.28)', 'rgba(120,135,170,.1)'), -.012));

const smokeMap = glowTexture('rgba(235,238,244,.75)', 'rgba(190,196,208,.3)');
const puffs = Array.from({ length: 150 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
  scene.add(s); return s;
});

const car = new THREE.Group(); scene.add(car);
let wheels = [], ready = false, raf = 0, done = null, started = 0, camDistance = 12;

const draco = new DRACOLoader().setDecoderPath(LIB + 'examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);

loader.load(MODELS + 'ferrari.glb', gltf => {
  const model = gltf.scene.children[0];
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xe09a00, metalness: .8, roughness: .28, clearcoat: 1, clearcoatRoughness: .03 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9aa1ad, metalness: 1, roughness: .3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0e15, metalness: .6, roughness: .04, clearcoat: 1 });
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
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 3));   // sharp on 4K and retina screens
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const half = Math.tan(THREE.MathUtils.degToRad(15));
  camDistance = Math.max(10, 2.55 / (half * camera.aspect));
  camera.updateProjectionMatrix();
}

// half the width of what the camera sees at the car
const edge = () => camDistance * Math.tan(THREE.MathUtils.degToRad(15)) * camera.aspect + 3.2;

function frame(t) {
  camera.position.set(0, .45 + camDistance * .085, camDistance);
  camera.lookAt(0, .42, 0);

  let x = 0, yaw = -Math.PI / 2 - .34, spin = 0, pitch = 0, shake = 0;
  if (t < 4.6) {                       // standing, wheels spinning, then away to the right
    const go = step(t, 3.0, 4.3);
    x = go * go * go * edge() * 1.25;
    yaw = -Math.PI / 2 - .34 * (1 - step(t, 3.0, 3.6));
    spin = 3 * t + Math.pow(Math.min(t, 3), 3) * 1.6 + Math.max(0, t - 3) * 46;
    shake = step(t, .8, 1.6) * (1 - go) * Math.sin(t * 85) * .012;
    pitch = Math.sin(step(t, 3.0, 3.9) * Math.PI) * .045;
  } else {                             // back in from the left, easing to a stop
    const arrive = out3(step(t, 4.6, 6.3));
    x = -(1 - arrive) * edge() * 1.15;
    yaw = -Math.PI / 2 - .12;
    spin = arrive * edge() * 3.2;
    pitch = -Math.sin(step(t, 5.7, 6.5) * Math.PI) * .028;
  }
  car.position.set(x + shake, 0, 0);
  car.rotation.set(0, yaw, 0);
  car.children.forEach(c => { c.rotation.x = c.isMesh ? -Math.PI / 2 : pitch; });
  wheels.forEach(w => { w.rotation.x = -spin; });

  const clear = 1 - step(t, 3.9, 5.3);
  puffs.forEach((p, i) => {
    const born = .9 + rnd(i) * 2.5, age = t - born;
    if (age <= 0 || clear <= 0) { p.visible = false; return; }
    p.visible = true;
    const side = i % 2 ? 1 : -1, grow = 1 - Math.exp(-age * 1.3);
    p.position.set(-1.25 - grow * rnd(i + 3) * 3.6 + (rnd(i + 5) - .35) * grow * 2.4, .2 + grow * rnd(i + 9) * 1.7, side * (.75 + grow * rnd(i + 13) * 1.6) - .2);
    const s = .35 + grow * (1.1 + rnd(i + 17) * 2.1);
    p.scale.set(s, s, 1);
    p.material.rotation = rnd(i + 21) * 6.28 + age * .2;
    p.material.opacity = Math.min(1, age * 3) * clear * (.12 + rnd(i + 25) * .2);
  });

  renderer.render(scene, camera);

  // the car changes into the logo behind a sweep of light
  const wipe = inOut(step(t, 6.35, 7.35)), pc = wipe * 100;
  canvas.style.clipPath = 'inset(0 0 0 ' + pc + '%)';
  canvas.style.opacity = step(t, 0, .5);
  const brand = $('brand');
  brand.style.visibility = wipe > 0 ? 'visible' : 'hidden';
  brand.style.clipPath = 'inset(-20% ' + (100 - pc) + '% -20% 0)';
  const sweep = $('sweep');
  sweep.style.opacity = wipe > 0 && wipe < 1 ? 1 : 0;
  sweep.style.left = pc + '%';
  [...document.querySelectorAll('#brand .word i')].forEach((el, i) => {
    const k = out3(step(t, 7.0 + i * .06, 7.6 + i * .06));
    el.style.opacity = k; el.style.transform = 'translateY(' + (1 - k) * 28 + 'px)';
  });
  $('brandline').style.opacity = step(t, 7.9, 8.5);
}

function tick(now) {
  if (!started) started = now;
  const t = (now - started) / 1000;
  frame(t);
  if (t < END) raf = requestAnimationFrame(tick); else if (done) done();
}
function begin() {
  cancelAnimationFrame(raf); started = 0; size(); frame(0);
  $('loading').hidden = true;
  raf = requestAnimationFrame(tick);
}

addEventListener('resize', () => { if (ready && !$('intro').hidden) size(); });

window.lchIntro = {
  play(finish) { done = finish; clearTimeout(this.wait); if (ready) begin(); else this.wait = setTimeout(() => { if (!ready && done) done(); }, 9000); },
  stop() { cancelAnimationFrame(raf); clearTimeout(this.wait); done = null; },
  frame(t) { if (!ready) return false; cancelAnimationFrame(raf); $('loading').hidden = true; size(); frame(t); return true; }
};
if (window.lchWaiting) window.lchIntro.play(window.lchWaiting);
