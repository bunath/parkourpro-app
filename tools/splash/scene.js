import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const width = 1600, height = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101318);
scene.fog = new THREE.Fog(0x101318, 20, 48);
const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 150);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;
pmrem.dispose();

function standard(color, metalness, roughness, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}
let seed = 9847;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const canvas = document.createElement("canvas");
canvas.width = canvas.height = 256;
const ctx = canvas.getContext("2d");
const pixels = ctx.createImageData(256, 256);
for (let i = 0; i < pixels.data.length; i += 4) {
  const c = 110 + Math.floor(random() * 55);
  pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = c;
  pixels.data[i+3] = 255;
}
ctx.putImageData(pixels, 0, 0);
const grain = new THREE.CanvasTexture(canvas);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.repeat.set(28, 18);
const floor = standard(0x171c24, .26, .72, { bumpMap: grain, bumpScale: .055 });
const concrete = standard(0x303742, .30, .52, { bumpMap: grain, bumpScale: .018 });
const metal = standard(0x202731, .78, .25);
const cap = standard(0x303844, .72, .29);
const paint = standard(0xff702b, .52, .33);
const light = standard(0xff6524, .18, .24, { emissive: 0xff4b0d, emissiveIntensity: 1.8 });
const marking = standard(0x68717d, .45, .4);
function mesh(geometry, material, x, y, z) {
  const obj = new THREE.Mesh(geometry, material);
  obj.position.set(x, y, z); obj.castShadow = true; obj.receiveShadow = true; scene.add(obj); return obj;
}
function box(x, y, z, a, b, c, mat, radius = .07) {
  return mesh(radius ? new RoundedBoxGeometry(a, b, c, 3, radius) : new THREE.BoxGeometry(a,b,c), mat, x,y,z);
}
const ground = mesh(new THREE.PlaneGeometry(240, 180), floor, 0, -.02, 0);
ground.rotation.x = -Math.PI / 2; ground.castShadow = false;

const obstacles = [
  [-13, 1.1, .7, 2.5], [-9.1, -.7, 1.15, 2.3],
  [-5.1, 1.3, 1.65, 2.6], [-.9, -.6, 1.05, 2.2], [2.6, .8, 1.8, 2]
];
for (const [x,z,h,len] of obstacles) {
  box(x,.12,z,len+.22,.24,2.1,metal,.065);
  box(x,h/2+.22,z,len,h,1.87,concrete,.12);
  box(x,h+.24,z,len+.04,.13,1.91,cap,.05);
  box(x,h*.73+.22,z+.944,len*.72,.038,.025,paint,.01);
  for (let k=0;k<4;k++) box(x-.57+k*.38,h+.312,z,.025,.012,1.43,marking,0);
  for (const dx of [-.78,.78]) for (const dz of [-.68,.68]) {
    mesh(new THREE.CylinderGeometry(.045,.045,.02,12), metal, x+dx,h+.32,z+dz);
  }
}
function tube(points, radius, mat, segments=160) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  const obj = mesh(geo, mat, 0,0,0); obj.castShadow = false;
  return { obj, curve, geo, segments };
}
const rails = [];
for (const offset of [-.13,.13]) {
  const points = [[-18,.025,2.8],[-12,.025,2.3],[-7,.025,2.8],[-2,.025,2.2],[3.5,.025,2.5],[7,.025,2.15],[10.5,.025,2.15]]
    .map(([x,y,z]) => [x,y,z+offset]);
  tube(points, .035, paint);
  const rail = tube(points.map(([x,y,z]) => [x,y+.025,z]), .018, light);
  rails.push(rail);
}
tube([[-19,.012,4.6],[-8,.012,4.6],[2,.012,4.6],[13,.012,4.6]], .014, marking);
const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(.018,.014,1), marking, 66);
const transform = new THREE.Object3D();
for (let i=0;i<66;i++) {
  transform.position.set(-18+i*.47,.005,4.38);
  transform.scale.set(1,1,i%4===0 ? .4 : .16); transform.updateMatrix(); ticks.setMatrixAt(i,transform.matrix);
}
ticks.receiveShadow = true; scene.add(ticks);

// Thin expansion joints in the concrete deck.
const linePoints = [];
for (let x=-25;x<=23;x+=2) linePoints.push(x,.001,-12,x,.001,8);
for (let z=-12;z<=8;z+=2) linePoints.push(-25,.001,z,23,.001,z);
const joints = new THREE.BufferGeometry();
joints.setAttribute("position",new THREE.Float32BufferAttribute(linePoints,3));
scene.add(new THREE.LineSegments(joints,new THREE.LineBasicMaterial({ color:0x79828e, transparent:true, opacity:.13 })));

// A quiet architectural backdrop keeps the course grounded in a single space.
const wall = standard(0x181e26, .32, .62);
for (let x=-32; x<=32; x+=4) {
  box(x,4,-12,3.96,8,.35,wall,.045);
  box(x-1.94,4,-11.78,.045,7.9,.05,metal,0);
}
box(0,.35,-11.7,70,.7,.5,metal,.05);
box(0,1.15,-11.74,70,.025,.06,marking,0);

box(8,.22,-.1,6.2,.44,3.4,metal,.15);
box(8,.46,-.1,5.95,.12,3.15,paint,.04);
box(8,.78,-.1,5.85,.55,3.05,concrete,.13);
function logoGeometry() {
  const outer = [[-1.55,0],[-.72,3.8],[1.42,3.8],[1.86,3.34],[1.46,1.8],[.84,1.34],[-.35,1.34],[-.64,0]];
  const inner = [[-.08,2.09],[.81,2.09],[1.06,3.05],[.13,3.05]];
  const shape = new THREE.Shape();
  outer.forEach(([x,y],i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y)); shape.closePath();
  const hole = new THREE.Path();
  inner.forEach(([x,y],i) => i ? hole.lineTo(x,y) : hole.moveTo(x,y)); hole.closePath();
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth:.36, bevelEnabled:true, bevelThickness:.065, bevelSize:.055, bevelSegments:5, steps:1 });
}
const logoGeo = logoGeometry();
const back = mesh(logoGeo, metal, 8, 1.17, -.5);
back.scale.set(1.035,1.035,1);
mesh(logoGeo, paint, 8, 1.17, -.1);
for (let i=0;i<5;i++) box(6.7+i*.65,1.07,1.05,.36,.025,.11,marking,.01);

scene.add(new THREE.HemisphereLight(0xb8c9e6,0x353039,.4));
function directional(color, intensity, x,y,z, target, shadow=false) {
  const l = new THREE.DirectionalLight(color,intensity); l.position.set(x,y,z); l.target.position.set(...target);
  scene.add(l,l.target);
  if (shadow) {
    l.castShadow = true; l.shadow.mapSize.set(2048,2048);
    Object.assign(l.shadow.camera,{left:-24,right:24,top:18,bottom:-18,near:1,far:65});
    l.shadow.camera.updateProjectionMatrix(); l.shadow.bias = -.0004; l.shadow.normalBias = .035;
  }
}
directional(0xd0ddff, 1.25, -2,14,9, [0,0,0], true);
directional(0xff6935, 1.05, 5,7,-9, [4,0,0]);
directional(0xffdec5, .65, 13,8,7, [8,2,0]);
const key = new THREE.PointLight(0xffe6d3, 70, 18, 2); key.position.set(6,5.5,5); scene.add(key);
const spot = new THREE.PointLight(0xff4e18,5,8,2); spot.position.set(11,1.3,1.5); scene.add(spot);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(width,height),.15,.32,1.8));
composer.addPass(new OutputPass());

const cameraPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-16,4.1,7.3), new THREE.Vector3(-8,4.8,8.5),
  new THREE.Vector3(1.1,5.8,10.6), new THREE.Vector3(10.2,6.25,14.2)
]);
const targetPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-8.8,.85,0), new THREE.Vector3(-.8,1.15,0),
  new THREE.Vector3(6.8,2.45,0), new THREE.Vector3(8,2.75,0)
]);
window.renderFrame = frame => {
  const t = Math.max(0,Math.min(1,(frame-1)/71));
  const eased = t*t*(3-2*t);
  camera.position.copy(cameraPath.getPoint(eased));
  camera.lookAt(targetPath.getPoint(eased));
  camera.fov = 40 - 9*eased; camera.updateProjectionMatrix();
  for (const rail of rails) {
    const count = Math.max(1, Math.floor(Math.min(1,t*1.35+.04)*rail.segments));
    rail.geo.setDrawRange(0, count*6*6);
  }
  composer.render();
  return renderer.domElement.toDataURL("image/png");
};
window.renderFrame(1);
window.sceneReady = true;

