declare const __BUILD__: string;
// <four-screen>: plays four's real screen, frame by frame.
//
// The frames come from four's own offscreen renderer (test/uisim/export_clips.lua
// in the four repo): one PNG sprite sheet per clip, 128 x 64 per frame, each
// pixel a grey level 0..15 stored as level * 17. The sheet is decoded once into
// levels, and every frame is painted through a warm OLED palette at 15 fps.
//
//   <four-screen clip="take"></four-screen>
//   el.setClip("voice_grain") / el.setPlaylist(["voice_play", "voice_grain"])
//   el.play() / el.pause() / el.canvas (a 128 x 64 canvas, for a 3D texture)
//   "frame" event after each painted frame
//
// A clip change never cuts: the new clip waits until its sheet is decoded (the
// old frame holds meanwhile), then the old frame crossfades into the new one
// over XF frames, the way four's own screen fades (four frames over the greys).
//
// The sheets decode in a worker (clip-worker.ts). Where a worker cannot draw
// (no OffscreenCanvas), the main thread decodes a few frames per task.
// A click pauses and plays; a paused screen stays paused through page changes.
// With reduced motion the screen shows each clip's first looping frame, still.

export type Clip = {
  id: string;
  page: string;
  file: string;
  frames: number;
  loop_start: number;
  caption?: string;
};
type ClipIndex = { fps: number; width: number; height: number; clips: Clip[] };

const W = 128;
const H = 64;
const XF = 4; // frames of crossfade at a clip change
const DARK = [7, 7, 8];
const LIT = [246, 236, 214];

// 16 levels from the dark glass to the lit colour. A gamma a little above 1
// keeps the dim levels (the out-of-window wave, the dim words) dim, as on the OLED.
const PALETTE = new Uint32Array(16);
for (let l = 0; l < 16; l++) {
  const t = Math.pow(l / 15, 1.25);
  const c = DARK.map((d, i) => Math.round(d + (LIT[i] - d) * t));
  PALETTE[l] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; // RGBA, little endian
}

const base = () => `${import.meta.env.BASE_URL}clips/`;
let indexPromise: Promise<ClipIndex> | null = null;
const levelCache = new Map<string, Promise<Uint8Array>>();

export function clipIndex(): Promise<ClipIndex> {
  indexPromise ??= fetch(`${base()}clips.json?v=${__BUILD__}`, { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`clips.json: ${r.status}`);
    return r.json();
  });
  return indexPromise;
}

// the worker, made at the first decode; null once it has failed
let worker: Worker | null | undefined;
const waiting = new Map<string, { resolve: (l: Uint8Array) => void; reject: (e: Error) => void }>();
function decodeWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") {
    return (worker = null);
  }
  try {
    worker = new Worker(new URL("./clip-worker.ts", import.meta.url), { type: "module" });
  } catch {
    return (worker = null);
  }
  worker.onmessage = (e: MessageEvent<{ id: string; levels?: Uint8Array; error?: string }>) => {
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    if (e.data.levels) w.resolve(e.data.levels);
    else w.reject(new Error(e.data.error));
  };
  // a worker that cannot start: every clip it holds decodes on the main thread
  worker.onerror = () => {
    // each waiting clip falls back to decodeHere through its own catch, and
    // its cached promise then holds that result
    worker = null;
    const left = [...waiting.values()];
    waiting.clear();
    for (const w of left) w.reject(new Error("worker"));
  };
  return worker;
}

const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));

// the main thread's decode, a band of frames per task
async function decodeHere(url: string): Promise<Uint8Array> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const out = new Uint8Array(w * h);
  const BAND = H * 8;
  for (let y = 0; y < h; y += BAND) {
    await nextTask();
    const rows = Math.min(BAND, h - y);
    const px = g.getImageData(0, y, w, rows).data;
    for (let i = 0, j = y * w; i < px.length; i += 4, j++) out[j] = Math.min(15, Math.round(px[i] / 17));
  }
  return out;
}

function loadLevels(clip: Clip): Promise<Uint8Array> {
  let p = levelCache.get(clip.id);
  if (!p) {
    // the build stamp in the URL: a browser never keeps a strip from an older deploy
    const url = new URL(`${base()}${clip.file}?v=${__BUILD__}`, location.href).href;
    const wk = decodeWorker();
    p = wk
      ? new Promise<Uint8Array>((resolve, reject) => {
          waiting.set(clip.id, { resolve, reject });
          wk.postMessage({ id: clip.id, url });
        }).catch(() => decodeHere(url))
      : decodeHere(url);
    p = p.catch((e) => {
      levelCache.delete(clip.id);
      throw new Error(`clip ${clip.id}: ${clip.file} (${e})`);
    });
    levelCache.set(clip.id, p);
  }
  return p;
}

// one ticker for every screen on the page
const screens = new Set<FourScreen>();
let ticking = false;
function tick(now: number) {
  for (const s of screens) s.step(now);
  if (screens.size) requestAnimationFrame(tick);
  else ticking = false;
}

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A still screen shows the clip's first looping frame, except where that frame
// says little: the take's loop starts on the empty page, so its still is the
// take just landed (frame 125 of the clip rendered on 2026-11-30, checked by eye).
// Render the clips again and this number must be checked again.
const STILL: Record<string, number> = { take: 125 };

// a hidden tab runs no frames: its screens start again from the time they show
document.addEventListener("visibilitychange", () => {
  for (const s of screens) s.resetClock();
});

export class FourScreen extends HTMLElement {
  static observedAttributes = ["clip"];
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private img: ImageData;
  private px: Uint32Array;
  private clip: Clip | null = null;
  private levels: Uint8Array | null = null;
  private frame = -1;
  private acc = 0;
  private last = 0;
  private fps = 15;
  private playing = true;
  private userPaused = false; // a click paused it: only a click plays it again
  private ended = false; // a clip with no loop holds its last frame
  private playlist: string[] = [];
  private listPos = 0;
  private loops = 0;
  private want = 0; // the newest clip request wins
  private advancing = false; // a playlist is loading its next clip
  private asked = false; // a page asked for a clip that is not in yet
  private shown = new Uint8Array(W * H); // the levels on the screen now
  private from = new Uint8Array(W * H); // the frame a crossfade leaves
  private xf = 0; // crossfade frames still to paint
  private painted = false; // something is on the screen to fade from
  loopsPerClip = 2;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display: block; position: relative; aspect-ratio: 2 / 1; background: rgb(${DARK}); overflow: hidden; contain: content; }
        canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; image-rendering: crisp-edges; }
        .grid { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .3s;
          background-image: linear-gradient(to right, rgb(0 0 0 / .45) 0 1px, transparent 1px),
                            linear-gradient(to bottom, rgb(0 0 0 / .45) 0 1px, transparent 1px);
          background-size: calc(100% / ${W}) calc(100% / ${H}); }
        :host([data-fine]) .grid { opacity: 1; }
      </style>
      <canvas width="${W}" height="${H}" part="canvas"></canvas><div class="grid"></div>`;
    this.canvas = root.querySelector("canvas")!;
    this.g = this.canvas.getContext("2d")!;
    this.img = this.g.createImageData(W, H);
    this.px = new Uint32Array(this.img.data.buffer);
    this.px.fill(PALETTE[0]);
    this.g.putImageData(this.img, 0, 0);
    // show the pixel gaps only when a pixel is big enough to have them
    new ResizeObserver(([e]) => {
      this.toggleAttribute("data-fine", e.contentRect.width / W >= 4);
    }).observe(this);
    if (reduceMotion()) this.playing = false;
    this.addEventListener("click", () => {
      if (reduceMotion()) return;
      this.userPaused = this.playing;
      if (this.playing) this.pause();
      else this.play();
    });
  }

  connectedCallback() {
    screens.add(this);
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(tick);
    }
    const id = this.getAttribute("clip");
    if (id && !this.clip) this.setClip(id);
  }
  disconnectedCallback() {
    screens.delete(this);
  }
  attributeChangedCallback(_n: string, old: string | null, v: string | null) {
    if (v && v !== old && this.isConnected) this.setClip(v);
  }

  get clipId() {
    return this.clip?.id ?? null;
  }

  /** Play one clip: its intro once, then its loop. */
  setClip(id: string) {
    return this.load(id, [], 0, false);
  }

  /** Play several clips in turn, each for loopsPerClip loops. */
  setPlaylist(ids: string[]) {
    return this.load(ids[0], ids.length > 1 ? ids : [], 0, false);
  }

  // The playlist and its place change when the clip lands, not before: until
  // then the old clip and its list play on. While a page's clip is on its way
  // the old list does not step, so it cannot take the page's place.
  private async load(id: string, list: string[], pos: number, advance: boolean) {
    const ticket = ++this.want;
    if (!advance) this.asked = true;
    let clip: Clip | undefined;
    let levels: Uint8Array;
    try {
      const index = await clipIndex();
      this.fps = index.fps;
      clip = index.clips.find((c) => c.id === id);
      if (!clip) throw new Error(`no clip ${id}`);
      levels = await loadLevels(clip);
    } finally {
      if (ticket === this.want) this.asked = false;
    }
    if (ticket !== this.want) return;
    this.playlist = list;
    this.listPos = pos;
    this.clip = clip;
    this.levels = levels;
    this.frame = -1;
    this.acc = 0;
    this.loops = 0;
    this.ended = false;
    const still = !this.playing || reduceMotion();
    if (this.painted && !still) {
      this.from.set(this.shown);
      this.xf = XF;
    }
    // a still screen shows the clip's first looping frame, past the page pop,
    // or the frame STILL names for it
    const rest = STILL[clip.id] ?? clip.loop_start;
    this.paint(still ? Math.min(rest, clip.frames - 1) : 0);
  }

  /** Load clips ahead of time, so a section change shows its first frame at once. */
  static preload(ids: string[]) {
    return clipIndex().then((index) =>
      Promise.all(ids.map((id) => index.clips.find((c) => c.id === id)).filter(Boolean).map((c) => loadLevels(c!))),
    );
  }

  /** Play, unless a click paused the screen or the reader asks for less motion. */
  play() {
    if (this.userPaused || reduceMotion()) return;
    this.playing = true;
    this.last = 0;
  }
  pause() {
    this.playing = false;
  }
  /** The next frame counts its time from now. */
  resetClock() {
    this.last = 0;
    this.acc = 0;
  }

  step(now: number) {
    if (!this.clip || !this.levels) return;
    if (!this.playing) {
      this.last = now;
      return;
    }
    if (!this.last) this.last = now;
    const dt = 1 / this.fps;
    // a stall (a hidden tab, a long task) never fast-forwards: at most one
    // frame is owed, and the clip goes on from where it stood
    this.acc = Math.min(this.acc + (now - this.last) / 1000, dt * 1.5);
    this.last = now;
    if (this.ended || this.acc < dt) return;
    const n = Math.floor(this.acc / dt);
    this.acc -= n * dt;
    let f = this.frame;
    const { frames, loop_start } = this.clip;
    for (let i = 0; i < n; i++) {
      f++;
      if (f >= frames) {
        this.loops++;
        if (this.playlist.length > 1 && this.loops >= this.loopsPerClip && !this.asked) {
          // hold the last frame until the next clip is in: one request, not one each frame
          if (!this.advancing) {
            this.advancing = true;
            const pos = (this.listPos + 1) % this.playlist.length;
            // a clip that fails to load counts as played: this one loops on and the
            // next try waits for another round, never one request a frame
            this.load(this.playlist[pos], this.playlist, pos, true)
              .catch(() => (this.loops = 0))
              .finally(() => (this.advancing = false));
          }
          return;
        }
        f = loop_start < frames ? loop_start : frames - 1;
        if (loop_start >= frames) {
          // a clip with no loop holds its last frame, still playing, so the
          // next clip crossfades from it
          this.ended = true;
          this.paint(f);
          this.dispatchEvent(new Event("ended"));
          return;
        }
      }
    }
    this.paint(f);
  }

  private paint(f: number) {
    if (f === this.frame || !this.levels) return;
    this.frame = f;
    const o = f * W * H;
    const lv = this.levels;
    const px = this.px;
    const sh = this.shown;
    if (this.xf > 0) {
      // the old frame gives way to the new one in level steps
      const k = 1 - this.xf / (XF + 1);
      const from = this.from;
      for (let i = 0; i < W * H; i++) {
        const l = Math.round(from[i] + (lv[o + i] - from[i]) * k);
        sh[i] = l;
        px[i] = PALETTE[l];
      }
      this.xf--;
    } else {
      for (let i = 0; i < W * H; i++) px[i] = PALETTE[(sh[i] = lv[o + i])];
    }
    this.painted = true;
    this.g.putImageData(this.img, 0, 0);
    this.dispatchEvent(new Event("frame"));
  }
}

customElements.define("four-screen", FourScreen);
