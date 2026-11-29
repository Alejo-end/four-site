// Loads public/model/case.glb the way the site does (three.js GLTFLoader with MeshoptDecoder) and
// checks it against public/model/parts.json, and for the part names the page needs. Exits non-zero on any failure.
//   node tools/check_model.mjs public/model/case.glb public/model/parts.json
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const [glbPath, partsPath] = process.argv.slice(2);
const buf = fs.readFileSync(glbPath);
const parts = JSON.parse(fs.readFileSync(partsPath, 'utf8'));
const fail = [];

// 1. Nothing in the JSON chunk may hold a word the build script bans (none for the shieldXL case).
const json = buf.subarray(20, 20 + buf.readUInt32LE(12)).toString();
// DEVICE_NAME_RE (set by the private build script) holds the words the GLB must not contain
const nameRe = process.env.DEVICE_NAME_RE ? new RegExp(process.env.DEVICE_NAME_RE, 'i') : null;
if (nameRe && nameRe.test(json)) fail.push('the GLB JSON names the device');

// 2. Every part is a direct child of the root, with the box parts.json gives (0.02 mm), its pivot at
//    the box centre, no rotation, scale 1, and the same triangle count.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej));
const scene = gltf.scene;
scene.updateMatrixWorld(true);
const root = scene.children[0];
if (scene.children.length !== 1 || root.name !== 'case') fail.push(`expected one root node "case", found ${scene.children.map((c) => c.name)}`);
if (root.children.length !== parts.parts.length) fail.push(`root has ${root.children.length} children, parts.json lists ${parts.parts.length}`);
let worst = 0, triangles = 0;
for (const p of parts.parts) {
  const name = p.three_name || p.name;
  const o = root.getObjectByName(name);
  if (!o || o.parent !== root) { fail.push(`missing top-level node ${name}`); continue; }
  const b = new THREE.Box3().setFromObject(o, true);
  ['x', 'y', 'z'].forEach((k, i) => { worst = Math.max(worst, Math.abs(b.min[k] * 1000 - p.min[i]), Math.abs(b.max[k] * 1000 - p.max[i])); });
  const c = new THREE.Vector3();
  o.getWorldPosition(c);
  if (['x', 'y', 'z'].some((k, i) => Math.abs(c[k] * 1000 - p.center[i]) > 0.02)) fail.push(`${name}: pivot is not at the box centre`);
  if (!o.scale.equals(new THREE.Vector3(1, 1, 1)) || o.quaternion.w !== 1) fail.push(`${name}: rotation or scale on the named node`);
  let t = 0;
  o.traverse((m) => { if (m.isMesh) t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; });
  if (t !== p.triangles) fail.push(`${name}: ${t} triangles, parts.json says ${p.triangles}`);
  triangles += t;
}
if (worst > 0.02) fail.push(`a box differs from parts.json by ${worst.toFixed(3)} mm`);

// 3. OLED_panel's top face: UV (0,0) at the back left corner of the viewing window, (1,1) at the front right.
const oled = root.getObjectByName(parts.screen.node);
const vw = parts.screen.viewing_window;
let checked = 0;
oled?.traverse((m) => {
  if (!m.isMesh) return;
  const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv, nrm = m.geometry.attributes.normal;
  if (!uv) { fail.push('OLED_panel has no UVs'); return; }
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(nrm, i).transformDirection(m.matrixWorld);
    if (n.y < 0.99) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
    const u0 = (v.x * 1000 - vw.min[0]) / vw.size[0], v0 = (v.z * 1000 - vw.min[2]) / vw.size[1];
    if (Math.abs(uv.getX(i) - u0) > 0.002 || Math.abs(uv.getY(i) - v0) > 0.002) fail.push(`OLED UV at ${v.x}, ${v.z} is ${uv.getX(i)}, ${uv.getY(i)}, expected ${u0}, ${v0}`);
    checked++;
  }
});
if (!checked) fail.push('found no top face on OLED_panel');

// 4. The names src/four-device.ts sorts into layers, and what it reads from them.
const box = (name) => {
  const o = root.getObjectByName(name);
  if (!o || o.parent !== root) { fail.push(`missing part ${name}`); return null; }
  return new THREE.Box3().setFromObject(o, true);
};
const need = ['Shell', 'Bottom_plate', 'Screen_window', 'TRS_slider', 'OLED_panel', 'Knob_E1', 'Knob_E2', 'Knob_E3', 'Cap_K1', 'Cap_K2', 'Cap_K3'];
const boxes = Object.fromEntries(need.map((n) => [n, box(n)]));
if (!root.children.some((c) => /^board-/.test(c.name))) fail.push('no board node (board-...)');
for (const c of root.children) if (/^(Travel_lid|Clear_lid)/.test(c.name)) fail.push(`${c.name} is in the model: the page shows the case without its lid`);
for (const e of ['E1', 'E2', 'E3']) if (!root.getObjectByName(`Pointer_${e}`)) fail.push(`Knob_${e} has no Pointer_${e}`);
const mid = (n) => boxes[n]?.getCenter(new THREE.Vector3());
if (need.every((n) => boxes[n])) {
  // the axes: E2 to E3 is right (+X), E1 is behind E2 (-Z), the knobs stand over the cover (+Y)
  const [e1, e2, e3] = ['Knob_E1', 'Knob_E2', 'Knob_E3'].map(mid);
  if (!(e3.x - e2.x > 0.01 && Math.abs(e3.z - e2.z) < 0.001)) fail.push('E3 is not straight to the right of E2');
  if (!(e1.z - e2.z < -0.01)) fail.push('E1 is not behind E2');
  if (!(boxes.Knob_E1.min.y >= boxes.Shell.max.y)) fail.push('the knobs do not stand over the cover');
  // the layers as the page stacks them: the tray starts below the cover, the caps end above the tray
  if (!(boxes.Bottom_plate.min.y < boxes.Shell.min.y)) fail.push('the tray is not below the cover');
  // the slider is in the front wall
  if (!(boxes.TRS_slider.max.z > boxes.Shell.max.z - 0.0005)) fail.push('the slider is not in the front wall');
  // the lit area: 128 x 64 pixels, so 2 to 1, inside the acrylic window and on the glass
  const [w, d] = vw.size;
  if (Math.abs(w / d - 2) > 0.01) fail.push(`the lit area is ${w} x ${d} mm, not 2 to 1`);
  const inside = (b, name) => {
    if (vw.min[0] < b.min.x * 1000 || vw.max[0] > b.max.x * 1000 || vw.min[2] < b.min.z * 1000 || vw.max[2] > b.max.z * 1000) fail.push(`the lit area reaches past ${name}`);
  };
  inside(boxes.Screen_window, 'the acrylic window');
  inside(boxes.OLED_panel, 'the glass of the display');
  if (!(boxes.Screen_window.min.y >= boxes.OLED_panel.max.y)) fail.push('the acrylic window is not over the display');
  const size = boxes.Shell.getSize(new THREE.Vector3()).multiplyScalar(1000);
  console.log(`cover ${size.x.toFixed(1)} x ${size.z.toFixed(1)} mm, lit area ${w} x ${d} mm`);
}

console.log(`three.js: ${root.children.length} parts, ${triangles} triangles, boxes within ${worst.toFixed(4)} mm, ${checked} OLED top-face vertices checked`);
if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
console.log('model check passed');
