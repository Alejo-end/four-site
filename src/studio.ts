import * as THREE from "three";

// The studio the case reflects: a dark room with a large soft box overhead, two tall strip
// lights behind, and a dim card in front. The strips put a thin bright line on every
// chamfer that faces them, which is what makes the printed edges read crisp; the dark
// room keeps the large faces matte and the screen the brightest thing in view.
export function studio(): THREE.Scene {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(100, 60, 100), new THREE.MeshBasicMaterial({ color: 0x0d0e10, side: THREE.BackSide }));
  room.position.y = 20;
  s.add(room);
  const panel = (w: number, h: number, k: number, x: number, y: number, z: number, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(44, 30, 2.6, -8, 44, 16, 0xfff8f0); // the soft box, above and a little to the front left
  panel(6, 46, 3.2, -40, 14, -26, 0xe8eeff); // strip, back left
  panel(6, 46, 3.6, 42, 12, -22, 0xe8eeff); // strip, back right
  panel(80, 20, 0.9, 0, -18, 44); // a wide card low in front: the walls keep their tone, and a face turned to you does not mirror it
  return s;
}
