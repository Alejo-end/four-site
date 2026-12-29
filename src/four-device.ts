// <four-device>: the case in 3D, driven by one number.
//
//   device.progress = 0..1   0 exploded, then it assembles, turns its screen to
//                            you, and the screen powers on near the end
//   device.shift = 0..1      slides the case to the left half (desktop guide)
//   device.screen = canvas   the live screen texture (a <four-screen> canvas)
//
// The model is the CAD assembly of the shieldXL snug case (public/model/case.glb):
// a norns shield on a Raspberry Pi 4 in a printed tray and cover. The case's own
// axes are read from its parts. It comes apart the way it is built: layers
// stacked along the up axis with a gap between them, and it goes together
// from the inside out, one layer at a time on each side of the board, so a
// part only ever moves toward parts that are already home. Nothing passes
// through anything.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// texels for each screen pixel on the case (see `set screen`)
const SUB = 8;

// The layers, from the board outward. "board" never moves: the Pi, the shield
// with its jacks, and the printed rest of the display. Below it: the tray, with
// its feet and the heads of the floor screws. Above it: the display, then the
// cover (with its acrylic window), then the knobs, the key caps and the heads
// of the lid screws. Every part of the case is drawn to drop straight in, so
// each layer moves along the up axis only.
const BELOW = ["bottom"] as const;
const ABOVE = ["screen", "shell", "caps"] as const;
type Layer = (typeof BELOW)[number] | (typeof ABOVE)[number] | "board" | "slider" | "card" | "lid";

function layerOf(name: string): Layer {
  if (/^(Clear_lid|Travel_lid)/i.test(name)) return "lid";
  if (/^(Bottom_plate|Foot_|Floor_screw_)/i.test(name)) return "bottom";
  if (/^(OLED|Screen_(pcb|connector|flex|screw))/i.test(name)) return "screen";
  if (/^(Shell|Screen_window)/i.test(name)) return "shell";
  if (/^TRS_slider/i.test(name)) return "slider";
  if (/^SD_card/i.test(name)) return "card";
  if (/^(Knob_|Cap_|Lid_screw_)/i.test(name)) return "caps";
  return "board";
}
const GAP = 12; // mm of air between layers when apart
// The slider for the TRS switch sits under the shield and over a connector of
// the Pi, so it cannot come from above or below. It goes in as it does on the
// bench: from the front, at its own height, onto the knob of the switch. It
// is home before the cover starts down (the cover's wall closes over it).
// The SD card goes in last, through its slot in the front wall of the tray.
// So the tray is home at BELOW_END of the assembly, and the card follows.
// back: mm toward the back when apart (negative is the front). window: the
// part of the assembly in which it slides home.
const BELOW_END = 0.84;
const SIDE: Partial<Record<Layer, { back: number; window: [number, number] }>> = {
  slider: { back: -24, window: [0.08, 0.32] },
  card: { back: -22, window: [0.86, 1] },
};

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
// lands softly, and never past home: an overshoot would push a part into the one it meets
const land = (t: number) => 1 - Math.pow(1 - easeInOut(t), 1.6);

// phases of the whole progress
const P_ASM: [number, number] = [0.06, 0.58];
const P_TURN: [number, number] = [0.5, 0.82];
const P_ON: [number, number] = [0.8, 0.92];

// The key light's place: above and to the left for the hero, and nearer the camera once
// the case faces you, so the knobs' shadows stay short on the lid
const KEY_HERO = new THREE.Vector3(-160, 300, 200);
const KEY_FACE = new THREE.Vector3(-170, 230, 290);

// scratch objects for the frame loop: it allocates nothing, so a phone never pauses to collect
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();

// The studio the case reflects: a dark room with a large soft box overhead, two tall strip
// lights behind, and a dim card in front. The strips put a thin bright line on every
// chamfer that faces them, which is what makes the printed edges read crisp; the dark
// room keeps the large faces matte and the screen the brightest thing in view.
function studio(): THREE.Scene {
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

type Part = {
  obj: THREE.Object3D;
  layer: Layer;
  home: THREE.Vector3;
  homeQ: THREE.Quaternion;
  jitter: THREE.Euler; // a small turn while apart, only for knobs and caps
  offset: number; // mm along the up axis when apart
  back: number; // mm toward the back when apart (a part that slides in from the side)
  lo: number; // its span along the up axis when home, mm
  hi: number;
  window: [number, number]; // the part of the assembly (0..1) in which its layer lands
};

export class FourDevice extends HTMLElement {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 1, 5000);
  private pivot = new THREE.Group(); // turns the whole case
  private model = new THREE.Group(); // the case, in mm
  private parts: Part[] = [];
  private screenMat: THREE.MeshBasicMaterial | null = null;
  private glowMat: THREE.MeshBasicMaterial | null = null;
  private tex: THREE.CanvasTexture | null = null;
  private src: HTMLCanvasElement | null = null;
  private big: CanvasRenderingContext2D | null = null;

  // the screen upscaled SUB times, then the seams between its pixels
  private drawBig() {
    const g = this.big;
    if (!g || !this.src) return;
    const w = g.canvas.width;
    const h = g.canvas.height;
    g.drawImage(this.src, 0, 0, w, h);
    g.fillStyle = "#000";
    for (let x = SUB - 1; x < w; x += SUB) g.fillRect(x, 0, 1, h);
    for (let y = SUB - 1; y < h; y += SUB) g.fillRect(0, y, w, 1);
  }
  private upPerMm = new THREE.Vector3(0, 0.001, 0); // the case's up axis, in the parts' frame
  private backPerMm = new THREE.Vector3(0, 0, -0.001); // toward the ports, in the parts' frame
  private key!: THREE.DirectionalLight;
  private axes = { R: new THREE.Vector3(1, 0, 0), B: new THREE.Vector3(0, 0, -1), U: new THREE.Vector3(0, 1, 0) };
  private rAssembled = 75;
  private _progress = 0;
  private _shift = 0;
  private shiftNow = 0;
  private pointer = new THREE.Vector2();
  private pointerNow = new THREE.Vector2();
  private visible = true;
  private dirty = true;
  private t0 = performance.now();
  private qHero = new THREE.Quaternion();
  private qFace = new THREE.Quaternion();
  ready: Promise<void>;
  private resolveReady!: () => void;

  constructor() {
    super();
    this.ready = new Promise((r) => (this.resolveReady = r));
  }

  set progress(v: number) {
    const p = clamp(v);
    if (p !== this._progress) {
      this._progress = p;
      this.dirty = true;
    }
  }
  get progress() {
    return this._progress;
  }
  set shift(v: number) {
    this._shift = clamp(v);
    this.dirty = true;
  }

  /** The live screen: a canvas that changes (four-screen's canvas). */
  set screen(canvas: HTMLCanvasElement) {
    this.tex?.dispose();
    // The 128 x 64 screen sits on the case at a scale that is not a whole
    // number and in perspective, so a nearest filter gives pixels of uneven
    // sizes that crawl as the case turns. Each pixel is drawn instead as a
    // square of SUB x SUB texels with a dark seam, like the OLED's own dots,
    // and the texture is filtered with mipmaps: every pixel keeps its size.
    this.src = canvas;
    const big = document.createElement("canvas");
    big.width = canvas.width * SUB;
    big.height = canvas.height * SUB;
    this.big = big.getContext("2d")!;
    this.big.imageSmoothingEnabled = false;
    this.drawBig();
    const t = new THREE.CanvasTexture(big);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = this.renderer?.capabilities.getMaxAnisotropy() ?? 8;
    this.tex = t;
    if (this.screenMat) {
      this.screenMat.map = t;
      this.screenMat.needsUpdate = true;
    }
  }
  /** Call after the screen canvas painted a new frame. */
  screenChanged() {
    if (!this.tex) return;
    this.drawBig();
    this.tex.needsUpdate = true;
    if (this._progress > P_ON[0]) this.dirty = true;
  }

  connectedCallback() {
    if (this.renderer) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    this.appendChild(canvas);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      this.classList.add("no-webgl");
      this.dispatchEvent(new Event("nowebgl"));
      return;
    }
    this.renderer = renderer;
    // a phone gets fewer pixels: the case is the same, and the GPU has half the work
    const touch = matchMedia("(pointer: coarse)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
    // Neutral keeps the PETG's own greys and the contrast of its edges; ACES had flattened both
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(studio(), 0.02).texture;
    pmrem.dispose();
    this.scene.environmentIntensity = 1;
    // a soft warm key from above left, a cool rim from behind right that draws the far
    // chamfers and the split line, and a low fill so the shadow sides keep their shape
    const key = (this.key = new THREE.DirectionalLight(0xfffaf4, 2.0));
    key.position.copy(KEY_HERO);
    // The key casts the only shadow: knobs and caps on the lid, the lid into its holes and
    // the ports, the cover over the board. One map, drawn only on a frame that renders.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.setScalar(touch ? 1024 : 2048);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -120;
    sc.right = sc.top = 120;
    sc.near = 150;
    sc.far = 700;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.12;
    key.shadow.radius = 5;
    const rim = new THREE.DirectionalLight(0xd6e2ff, 2.4);
    rim.position.set(260, 140, -300);
    const fill = new THREE.HemisphereLight(0xa7adb8, 0x16171a, 0.5);
    // and a weak light from the camera's side, so the walls never fall to black
    const front = new THREE.DirectionalLight(0xffffff, 1.1);
    front.position.set(60, -60, 400);
    this.scene.add(key, rim, fill, front, this.pivot);
    this.pivot.add(this.model);
    this.model.scale.setScalar(1000); // metres to mm

    // until the model is in, face the default way (set from the parts in load)
    this.qFace.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    this.qHero.copy(this.qFace);

    new ResizeObserver(() => this.resize()).observe(this);
    new IntersectionObserver(([e]) => (this.visible = e.isIntersecting)).observe(this);
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      this.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    });
    this.load();
    const loop = () => {
      requestAnimationFrame(loop);
      // on a phone the guide fades the case out: it is fixed, so it stays "visible"
      if (this.visible && this.style.opacity !== "0") this.frame();
    };
    requestAnimationFrame(loop);
  }

  private async load() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const src =
      this.getAttribute("model") ??
      (import.meta.env.DEV ? new URLSearchParams(location.search).get("model") : null) ??
      `${import.meta.env.BASE_URL}model/case.glb`;
    const gltf = await loader.loadAsync(src);
    let root: THREE.Object3D = gltf.scene;
    // the named parts sit under one or more single-child wrappers
    while (root.children.length === 1 && root.children[0].children.length > 0) root = root.children[0];

    // centre the assembled case at the origin
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    gltf.scene.position.sub(box.getCenter(new THREE.Vector3()));
    this.model.add(gltf.scene);

    // measure with the pivot at rest: then world = model frame in mm
    const savedQ = this.pivot.quaternion.clone();
    const savedP = this.pivot.position.clone();
    this.pivot.quaternion.identity();
    this.pivot.position.set(0, 0, 0);
    this.pivot.updateMatrixWorld(true); // the pivot's own matrix too, not only its children
    // a knob's pointer is its own node: hang it on the knob, so they fly as one
    for (const ptr of [...root.children].filter((c) => /^Pointer_/i.test(c.name))) {
      const knob = root.children.find((c) => c.name === ptr.name.replace(/^Pointer_/i, "Knob_"));
      if (knob) knob.attach(ptr);
    }
    const parts = [...root.children];
    const find = (re: RegExp) => parts.find((p) => re.test(p.name));
    const boxOf = (o?: THREE.Object3D) => (o ? new THREE.Box3().setFromObject(o) : null);
    const mid = (o?: THREE.Object3D) => boxOf(o)?.getCenter(new THREE.Vector3()) ?? null;

    // the case's own axes, read from its parts: R points from E2 to E3 (right),
    // B from E2 to E1 (the back, where the ports are), U = R x B (the screen side)
    const e1 = mid(find(/^Knob_E1/i)), e2 = mid(find(/^Knob_E2/i)), e3 = mid(find(/^Knob_E3/i));
    const snap = (v: THREE.Vector3) => {
      const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
      const i = a.indexOf(Math.max(...a));
      return new THREE.Vector3().setComponent(i, Math.sign(v.getComponent(i)));
    };
    let R = new THREE.Vector3(1, 0, 0), B = new THREE.Vector3(0, 0, -1);
    if (e1 && e2 && e3) {
      R = snap(e3.clone().sub(e2));
      // E1 is behind E2 and far to its left: only the part across R says where the back is
      const d = e1.clone().sub(e2);
      B = snap(d.addScaledVector(R, -d.dot(R)));
    }
    const U = new THREE.Vector3().crossVectors(R, B);
    this.axes = { R, B, U };
    // facing: R to the right, B up, U toward the camera
    this.qFace.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, B, U).transpose());
    // the hero: tipped back so you look onto the top from the front, then turned
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.9);
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.55);
    this.qHero.copy(yaw).multiply(tilt).multiply(this.qFace);

    // 1 mm along U, expressed in the parts' parent frame
    const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(this.model.matrixWorld);
    const lin = new THREE.Matrix3().setFromMatrix4(toRoot);
    this.upPerMm.copy(U).multiplyScalar(0.001).applyMatrix3(lin);
    this.backPerMm.copy(B).multiplyScalar(0.001).applyMatrix3(lin);

    // each part's span along U when home, in mm
    const span = (o: THREE.Object3D) => {
      const b = new THREE.Box3().setFromObject(o);
      const c = [b.min, b.max];
      let lo = Infinity, hi = -Infinity;
      for (const x of c) for (const y of c) for (const z of c) {
        const d = new THREE.Vector3(x.x, y.y, z.z).dot(U);
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
      return [lo, hi] as const;
    };
    const byLayer = new Map<Layer, THREE.Object3D[]>();
    for (const obj of parts) {
      const l = layerOf(obj.name);
      if (l === "lid") obj.visible = false;
      else {
        if (/^Knob_/i.test(obj.name)) this.encoderKnob(obj, U);
        this.material(obj);
        // the board only takes shadows: it is inside, and its many triangles stay out of the shadow pass
        const cast = l !== "board" && !/^Screen_window/i.test(obj.name);
        obj.traverse((o) => {
          if (!(o as THREE.Mesh).isMesh) return;
          o.castShadow = cast;
          o.receiveShadow = true;
        });
      }
      byLayer.set(l, [...(byLayer.get(l) ?? []), obj]);
    }
    const layerSpan = (l: Layer) => {
      let lo = Infinity, hi = -Infinity;
      for (const o of byLayer.get(l) ?? []) {
        const [a, b] = span(o);
        lo = Math.min(lo, a);
        hi = Math.max(hi, b);
      }
      return [lo, hi] as const;
    };
    const [boardLo, boardHi] = layerSpan("board");
    // apart: each layer clears the one inside it by GAP
    const offset = new Map<Layer, number>();
    let edge = boardLo;
    for (const l of BELOW) {
      if (!byLayer.has(l)) continue;
      const [lo, hi] = layerSpan(l);
      const o = edge - GAP - hi;
      offset.set(l, o);
      edge = lo + o;
    }
    edge = boardHi;
    for (const l of ABOVE) {
      if (!byLayer.has(l)) continue;
      const [lo, hi] = layerSpan(l);
      const o = edge + GAP - lo;
      offset.set(l, o);
      edge = hi + o;
    }
    // together: inside out, one layer at a time on each side
    const windows = new Map<Layer, [number, number]>();
    const order = (list: readonly Layer[], end = 1) => {
      const present = list.filter((l) => byLayer.has(l));
      present.forEach((l, k) => windows.set(l, [(k / present.length) * end, ((k + 1) / present.length) * end]));
    };
    order(BELOW, byLayer.has("card") ? BELOW_END : 1);
    order(ABOVE);
    for (const [l, s] of Object.entries(SIDE) as [Layer, { back: number; window: [number, number] }][]) windows.set(l, s.window);

    let i = 0;
    for (const [layer, objs] of byLayer) {
      if (layer === "lid") continue;
      for (const obj of objs) {
        const seed = Math.sin(++i * 12.9898) * 43758.5453;
        const r = (k: number) => Math.sin(seed * k);
        const [lo, hi] = span(obj);
        this.parts.push({
          obj,
          layer,
          lo,
          hi,
          home: obj.position.clone(),
          homeQ: obj.quaternion.clone(),
          jitter: layer === "caps" ? new THREE.Euler(r(1.3) * 0.35, r(2.1) * 0.6, r(3.7) * 0.35) : new THREE.Euler(),
          offset: offset.get(layer) ?? 0,
          back: SIDE[layer]?.back ?? 0,
          window: windows.get(layer) ?? [0, 0],
        });
      }
    }
    this.addScreen(find(/^OLED/i) ?? find(/^Screen_window/i), find(/^Screen_window/i));
    this.addShadow(find(/^Bottom_plate/i));

    const shell = boxOf(find(/^Shell/i)) ?? new THREE.Box3().setFromObject(root);
    const size = shell.getSize(new THREE.Vector3());
    this.rAssembled = Math.abs(size.dot(R)) / 2 + 8;
    this.pivot.quaternion.copy(savedQ);
    this.pivot.position.copy(savedP);
    // compile every shader now, before the first scroll asks for a frame, then
    // fade the case in: no hitch and no pop on the first scroll
    try {
      await this.renderer!.compileAsync(this.scene, this.camera);
    } catch {
      /* compileAsync is an optimisation; a frame compiles anything left */
    }
    this.dirty = true;
    this.frame();
    requestAnimationFrame(() => this.classList.add("ready"));
    this.resolveReady();
    this.dispatchEvent(new Event("load"));
  }

  // materials chosen by part, over the CAD's own colours
  // An encoder knob in the manner of a studio groovebox: an endless encoder needs no
  // pointer, so the knob is a dense cylinder of fine knurls under a smooth top with a
  // soft chamfer. It is built in place of the model's knob, at the model's size.
  private encoderKnob(knob: THREE.Object3D, U: THREE.Vector3) {
    knob.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(knob.matrixWorld).invert();
    // the up axis in the knob's own frame
    const up = U.clone().transformDirection(inv);
    const qUp = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const qIn = qUp.clone().invert();
    // the old knob's extent in a frame whose y is the up axis
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    knob.traverse((o) => {
      for (let a: THREE.Object3D | null = o; a && a !== knob; a = a.parent) if (/^Pointer_/i.test(a.name)) { o.visible = false; return; }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.getAttribute("position");
      const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
      for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m).applyQuaternion(qIn));
      mesh.visible = false;
    });
    for (const c of knob.children) if (/^Pointer_/i.test(c.name)) c.visible = false;
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    // the model's knob frame is in metres: build in mm and scale down
    const k = 1000;
    const R = (Math.min(size.x, size.z) / 2) * k;
    const H = size.y * k;
    const centre = box.getCenter(new THREE.Vector3());

    // the knurl: 48 narrow grooves between wide lands, 0.32 mm deep
    const N = 48, S = 12, depth = 0.32;
    const shape = new THREE.Shape();
    for (let i = 0; i <= N * S; i++) {
      const t = (i / (N * S)) * Math.PI * 2;
      const g = Math.pow(0.5 + 0.5 * Math.cos(N * t), 6);
      const r = R - depth * g;
      if (i === 0) shape.moveTo(r, 0); else shape.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    const bevel = Math.min(0.7, R * 0.09);
    const bodyH = H * 0.86;
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: bodyH - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelOffset: -bevel * 0.85, bevelSegments: 4, curveSegments: 1,
    });
    body.rotateX(-Math.PI / 2); // extruded along +z: stand it on y
    body.computeVertexNormals();
    // the top: a smooth disc inside the knurl, with a fine step down to it
    const topR = R - bevel * 1.6;
    const top = new THREE.CylinderGeometry(topR, topR, H - bodyH, 96, 1);
    top.translate(0, bodyH + (H - bodyH) / 2 - bevel * 0.5, 0);
    // a dark ring at the base, where the knob meets the panel
    const skirt = new THREE.CylinderGeometry(R + 0.2, R + 0.45, 0.5, 96, 1);
    skirt.translate(0, 0.25, 0);

    const rubber = new THREE.MeshPhysicalMaterial({ color: 0x17181b, roughness: 0.58, metalness: 0, specularIntensity: 0.55, sheen: 0.35, sheenRoughness: 0.7, sheenColor: 0x9aa0a8 });
    const face = new THREE.MeshPhysicalMaterial({ color: 0x2a2b2f, roughness: 0.42, metalness: 0, specularIntensity: 0.8, sheen: 0.4, sheenRoughness: 0.6, sheenColor: 0xb8bec6 });
    const base = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.8 });
    const g = new THREE.Group();
    for (const [geo, mat] of [[body, rubber], [top, face], [skirt, base]] as const) {
      const m = new THREE.Mesh(geo, mat);
      m.userData.keep = true;
      g.add(m);
    }
    g.scale.setScalar(1 / k);
    g.quaternion.copy(qUp);
    g.position.copy(new THREE.Vector3(centre.x, box.min.y, centre.z).applyQuaternion(qUp));
    knob.add(g);
  }

  private material(obj: THREE.Object3D) {
    const name = obj.name;
    // Prusament PETG black, printed at 0.10 mm: a satin cover and a slightly more matte
    // tray, so the split reads as a change of sheen. On black the form is all in the
    // reflections, so the specular stays whole. The slider takes the green of the acrylic
    // window, the caps are light.
    const petg = (color: number, roughness: number, sheen = 0, specularIntensity = 0.6) =>
      new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness, specularIntensity, sheen, sheenRoughness: 0.5, sheenColor: 0xffffff });
    const steel = (color: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });
    const pick = (): THREE.Material | null => {
      if (/^Shell/i.test(name)) return petg(0x1d1e20, 0.44, 0.18, 1);
      if (/^Bottom_plate/i.test(name)) return petg(0x1a1b1d, 0.6, 0.1, 1);
      if (/^TRS_slider/i.test(name)) return petg(0x1d7a48, 0.45, 0.1);
      // the acrylic window, clear with a green tint
      if (/^Screen_window/i.test(name))
        return new THREE.MeshPhysicalMaterial({ color: 0x1d7a48, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.1, envMapIntensity: 1.4, depthWrite: false });
      // countersunk lid screws in stainless steel, floor screws in black oxide
      if (/^Lid_screw_/i.test(name)) return steel(0x606265, 0.5);
      if (/^Floor_screw_/i.test(name)) return steel(0x2a2b2e, 0.42);
      if (/^OLED/i.test(name)) return new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.22, metalness: 0.1 });
      if (/^Pointer_/i.test(name)) return new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.5 });
      // Choc keycaps: a dense off white with a fine texture
      if (/^Cap_/i.test(name)) return petg(0xe7e5df, 0.5);
      if (/^Foot_/i.test(name)) return new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.95 });
      return null;
    };
    // a knob: black satin with more sheen than the case, and its insert (the light primitive in the model) turned aluminium
    const knobBody = new THREE.MeshPhysicalMaterial({ color: 0x0f1012, metalness: 0, roughness: 0.36, specularIntensity: 0.75, clearcoat: 0.25, clearcoatRoughness: 0.3 });
    const knobInsert = steel(0x7c7e82, 0.55);
    const m = pick();
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.keep) return;
      // a pointer hung on its knob keeps the pointer's light finish
      for (let a = o.parent; a && a !== obj; a = a.parent) {
        if (/^Pointer_/i.test(a.name)) {
          mesh.material = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.5 });
          return;
        }
      }
      if (/^Knob_/i.test(name)) {
        const c = (mesh.material as THREE.MeshStandardMaterial).color;
        mesh.material = c && c.r > 0.2 ? knobInsert : knobBody;
        return;
      }
      if (m) mesh.material = m;
      else {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mm of mats) if ("envMapIntensity" in mm) (mm as THREE.MeshStandardMaterial).envMapIntensity = 0.9;
      }
    });
  }

  // A soft contact shadow under the tray: a blurred dark rounded rectangle, hung on the
  // tray so it travels with it. Drawn once into a small canvas; no shadow map.
  private addShadow(tray?: THREE.Object3D) {
    if (!tray) return;
    tray.updateMatrixWorld(true);
    const { R, B, U } = this.axes;
    const b = new THREE.Box3().setFromObject(tray);
    const size = b.getSize(new THREE.Vector3());
    const w = Math.abs(size.dot(R)), d = Math.abs(size.dot(B));
    const ui = [U.x, U.y, U.z].findIndex((c) => c !== 0);
    const bottom = U.getComponent(ui) > 0 ? b.min.getComponent(ui) : b.max.getComponent(ui);
    const g = document.createElement("canvas");
    const S = 256, pad = 0.22; // the canvas covers the footprint plus pad on each side
    g.width = S;
    g.height = Math.round(S * (d * (1 + 2 * pad)) / (w * (1 + 2 * pad)));
    const c = g.getContext("2d")!;
    c.filter = `blur(${Math.round(S * 0.035)}px)`;
    c.fillStyle = "rgba(0,0,0,0.85)";
    const x0 = (g.width * pad) / (1 + 2 * pad), y0 = (g.height * pad) / (1 + 2 * pad);
    c.beginPath();
    c.roundRect(x0, y0, g.width - 2 * x0, g.height - 2 * y0, S * 0.03);
    c.fill();
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false, toneMapped: false, color: 0x000000, opacity: 0.75 });
    mat.alphaMap = mat.map;
    mat.map = null;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * (1 + 2 * pad), d * (1 + 2 * pad)), mat);
    // the plane lies in R and B, facing up, 1.6 mm under the tray (the feet stand 1.4)
    const centre = b.getCenter(new THREE.Vector3()).setComponent(ui, bottom - U.getComponent(ui) * 1.6);
    const m = new THREE.Matrix4().makeBasis(R, B, U).setPosition(centre);
    plane.applyMatrix4(m.premultiply(new THREE.Matrix4().copy(tray.matrixWorld).invert()));
    plane.renderOrder = -1;
    tray.add(plane);
  }

  // a lit plane on the OLED, under the window glass, with a soft glow over it.
  // Called with the pivot at rest, so world coordinates are the model frame in mm.
  private addScreen(host?: THREE.Object3D, glass?: THREE.Object3D) {
    glass ??= host;
    if (!host || !glass) return;
    const { R, B, U } = this.axes;
    const gb = new THREE.Box3().setFromObject(glass);
    const hb = new THREE.Box3().setFromObject(host);
    const along = (b: THREE.Box3, v: THREE.Vector3) => Math.abs(b.getSize(new THREE.Vector3()).dot(v));
    let w = along(gb, R) * 0.94;
    let d = along(gb, B) * 0.92;
    // the top of the OLED along U, and the window's middle across it
    const ui = [U.x, U.y, U.z].findIndex((c) => c !== 0);
    const top = U.getComponent(ui) > 0 ? hb.max.getComponent(ui) : hb.min.getComponent(ui);
    const centre = gb.getCenter(new THREE.Vector3());
    // The model says where the picture is: the OLED's UVs run 0..1 over its lit
    // area, u to the right and v from the back edge to the front. They are
    // linear across the panel, so two far corners give the whole rectangle.
    host.updateMatrixWorld(true);
    const seen: { r: number; b: number; u: number; v: number }[] = [];
    host.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const uv = g?.attributes.uv, pos = g?.attributes.position;
      if (!uv || !pos) return;
      const p = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        seen.push({ r: p.dot(R), b: p.dot(B), u: uv.getX(i), v: uv.getY(i) });
      }
    });
    // the front left corner and the back right corner
    const uv0 = seen.reduce<(typeof seen)[number] | null>((a, s) => (!a || s.r + s.b < a.r + a.b ? s : a), null);
    const uv1 = seen.reduce<(typeof seen)[number] | null>((a, s) => (!a || s.r + s.b > a.r + a.b ? s : a), null);
    if (uv0 && uv1 && Math.abs(uv1.u - uv0.u) > 1e-3 && Math.abs(uv1.v - uv0.v) > 1e-3) {
      const perU = (uv1.r - uv0.r) / (uv1.u - uv0.u); // mm along R for the whole picture
      const perV = (uv1.b - uv0.b) / (uv1.v - uv0.v); // mm along B, negative: v grows to the front
      w = Math.abs(perU);
      d = Math.abs(perV);
      const r = uv0.r + (0.5 - uv0.u) * perU, b = uv0.b + (0.5 - uv0.v) * perV;
      centre.addScaledVector(R, r - centre.dot(R)).addScaledVector(B, b - centre.dot(B));
    }
    centre.setComponent(ui, top + U.getComponent(ui) * 0.06);
    const basis = new THREE.Matrix4().makeBasis(R, B, U);
    // world (mm) to the host part's own frame
    host.updateMatrixWorld(true);
    const toHost = new THREE.Matrix4().copy(host.matrixWorld).invert();
    const place = (mesh: THREE.Mesh, lift: number) => {
      const m = basis.clone().setPosition(centre.clone().addScaledVector(U, lift));
      mesh.applyMatrix4(m.premultiply(toHost));
      host.add(mesh);
    };
    this.screenMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false, map: this.tex });
    place(new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.screenMat), 0);

    const g = document.createElement("canvas");
    g.width = 256;
    g.height = 128;
    const c = g.getContext("2d")!;
    const grad = c.createRadialGradient(128, 64, 10, 128, 64, 128);
    grad.addColorStop(0, "rgba(246,236,214,0.5)");
    grad.addColorStop(1, "rgba(246,236,214,0)");
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 128);
    this.glowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    place(new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, d * 1.9), this.glowMat), 0.8);
  }

  private resize() {
    if (!this.renderer) return;
    const w = this.clientWidth || innerWidth;
    const h = this.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // a resize clears the canvas: draw again at once, so no blank frame shows
    this.dirty = true;
    this.frame();
  }

  private frame() {
    if (!this.renderer) return;
    const now = performance.now();
    const t = (now - this.t0) / 1000;
    const p = this._progress;
    const asm = span(p, ...P_ASM);
    const turn = easeInOut(span(p, ...P_TURN));
    const on = easeOut(span(p, ...P_ON));

    // parts: fly home in their windows, with a little tumble while apart
    let lowNow = Infinity, highNow = -Infinity;
    for (const part of this.parts) {
      const [w0, w1] = part.window;
      // a part that comes from the side stays at its height and slides home in its window
      const k = part.offset ? land(span(asm, w0, w1)) : 1;
      const slide = part.back ? land(span(asm, w0, w1)) : 1;
      const apart = 1 - k;
      part.obj.position
        .copy(part.home)
        .addScaledVector(this.upPerMm, part.offset * apart)
        .addScaledVector(this.backPerMm, part.back * (1 - slide));
      lowNow = Math.min(lowNow, part.lo + part.offset * apart);
      highNow = Math.max(highNow, part.hi + part.offset * apart);
      // a knob or cap turns a little while apart, and is square by the time it is near
      const turnK = apart * apart;
      part.obj.quaternion
        .copy(part.homeQ)
        .multiply(_q.setFromEuler(_e.set(part.jitter.x * turnK, part.jitter.y * turnK, part.jitter.z * turnK)));
    }
    // the camera frames the stack as it is now: centred, and as tall as it is
    if (!this.parts.length) lowNow = highNow = 0;
    this.model.position.copy(this.axes.U).multiplyScalar(-(lowNow + highNow) / 2);
    const stackR = Math.max(this.rAssembled, (highNow - lowNow) / 2 + 20);

    // the case: hero angle with a slow drift, turning to face you
    const idle = 1 - span(p, 0, 0.3);
    this.pointerNow.lerp(this.pointer, 0.05);
    const drift = _q.setFromEuler(
      _e.set(
        Math.sin(t * 0.35) * 0.05 * idle + this.pointerNow.y * 0.06,
        Math.sin(t * 0.22) * 0.12 * idle + this.pointerNow.x * 0.1,
        0,
      ),
    );
    // in the guide the case leans a little, so it keeps its depth beside the text
    const lean = _q2.setFromEuler(_e.set(-0.12 * this.shiftNow, 0.32 * this.shiftNow, 0));
    this.pivot.quaternion.copy(this.qHero).slerp(this.qFace, turn).premultiply(lean).premultiply(drift);
    this.pivot.position.y = Math.sin(t * 0.6) * 1.5 * idle;

    // camera distance: fit the exploded stack, then the assembled case
    const fit = stackR;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const portrait = this.camera.aspect < 1;
    const room = portrait ? 1.16 : 1.25;
    // the case comes closer as its screen lights; beside the guide it steps
    // back until its whole width fits the left column (the page less the
    // 520 px guide, its 64 px gap and two 48 px gutters). Leaning beside the
    // guide, the case is about 0.68 of the view height wide at room distance
    const pr = this.renderer.getPixelRatio();
    const cssW = this.renderer.domElement.width / pr;
    const cssH = this.renderer.domElement.height / pr;
    const fitSide = Math.min(0.95, (0.95 * Math.max(cssW - 680, 200)) / (0.68 * cssH));
    const closer = (portrait ? 0.04 : 0.2) * on * (1 - this.shiftNow) + (1 - 1 / fitSide) * this.shiftNow;
    const dist = ((fit * room) / Math.sin(Math.min(vFov, hFov) / 2)) * (1 - closer);
    this.camera.position.set(0, 0, dist);
    this.camera.lookAt(0, 0, 0);

    // desktop guide: slide the case into the left half
    this.shiftNow += (this._shift - this.shiftNow) * 0.08;
    if (Math.abs(this._shift - this.shiftNow) > 0.0005) this.dirty = true;
    // in the hero the case makes room for the words: up on a phone, to the
    // right on a wide screen; it comes to the middle as it assembles
    const w = this.renderer.domElement.width;
    const h = this.renderer.domElement.height;
    const room2 = 1 - easeInOut(clamp(asm * 1.6));
    // beside the guide the case centres on the left column, the same centre
    // as the page dial under it: half of the 520 px reading column and its 64 px gap
    const side = ((520 + 64) / 2) * this.renderer.getPixelRatio();
    const offX = side * this.shiftNow - (portrait ? 0 : w * 0.13 * room2);
    const offY = portrait ? h * 0.13 * room2 : 0;
    if (Math.abs(offX) > 0.5 || Math.abs(offY) > 0.5) this.camera.setViewOffset(w, h, offX, offY, w, h);
    else this.camera.clearViewOffset();

    // facing you, the top face would mirror the room too brightly
    this.scene.environmentIntensity = 1 - 0.15 * turn;
    this.key.intensity = 2.0 - 1.0 * turn;
    this.key.position.lerpVectors(KEY_HERO, KEY_FACE, turn);

    // the screen powers on
    if (this.screenMat) {
      const c = on * 1.0;
      this.screenMat.color.setRGB(c, c, c);
    }
    if (this.glowMat) this.glowMat.opacity = on * 0.22;

    const moving = idle > 0 || this.pointerNow.distanceTo(this.pointer) > 0.0005 || this.dirty;
    if (!moving) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }
}

customElements.define("four-device", FourDevice);
