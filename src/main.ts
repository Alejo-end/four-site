import "@fontsource-variable/hanken-grotesk";
import "./style.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "./four-screen";
import { FourScreen } from "./four-screen";
import type { FourDevice } from "./four-device";
import { PAGES, VOICES, AUTOMATA, IDEAS } from "./pages";
import { startSketches } from "./sketches";
import { pixelize } from "./pixelfont";

gsap.registerPlugin(ScrollTrigger);
// a phone's address bar shows and hides as you scroll: do not recompute every trigger for it
ScrollTrigger.config({ ignoreMobileResize: true });

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const desktop = matchMedia("(min-width: 960px)");
if (reduce) document.documentElement.classList.add("reduce");
// work that can wait for the browser to be idle
const idle = (f: () => void) =>
  ((window as any).requestIdleCallback ? (window as any).requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 200));

// ---- the guide, built from the page list -------------------------------
const pagesEl = document.querySelector<HTMLElement>("#pages")!;
for (const p of PAGES) {
  const a = document.createElement("article");
  a.className = "page";
  a.id = p.id;
  a.dataset.clips = p.clips.join(" ");
  const keys = p.keys
    .map(
      (k) => `<div class="k" role="listitem"><span class="key">${k.key}</span><span class="word" data-px>${k.word}</span><span class="says">${k.says}</span></div>`,
    )
    .join("");
  a.innerHTML = `
    <h2><span data-px>${p.name}</span></h2>
    <p class="does">${p.does}</p>
    <div class="footer" role="list" aria-label="Keys and encoders on ${p.name}">${keys}</div>
    ${p.shift ? `<p class="shift">${p.shift}</p>` : ""}
    ${p.picture ? `<p class="picture">${p.picture}</p>` : ""}`;
  pagesEl.appendChild(a);
}
// the machines: each one shows its own screen while it is in view
for (const [list, host] of [[VOICES, "#voices"], [AUTOMATA, "#automata"]] as const) {
  const el = document.querySelector(host)!;
  for (const m of list) {
    const a = document.createElement("article");
    a.className = "machine";
    a.id = m.id;
    a.dataset.clips = m.clips.join(" ");
    a.innerHTML = `<h4><span data-px>${m.name}</span></h4><p>${m.text}</p>`;
    el.appendChild(a);
  }
}
// the ideas, each with a small sketch drawn like four's screen
const ideasEl = document.querySelector("#ideas")!;
for (const idea of IDEAS) {
  const a = document.createElement("article");
  a.className = "idea";
  a.id = idea.id;
  a.innerHTML = `<canvas data-sketch="${idea.sketch}" aria-hidden="true"></canvas><h3>${idea.title}</h3><p>${idea.text}</p>`;
  ideasEl.appendChild(a);
}
startSketches();

// a focus button for the desktop layout, where the 2D screen is hidden
const intro = document.querySelector(".guide-intro")!;
const deskFocus = document.createElement("button");
deskFocus.type = "button";
deskFocus.className = "focus-btn focus-desk";
deskFocus.textContent = "Focus on the screen";
intro.appendChild(deskFocus);
pixelize();

// ---- the screen and the case ---------------------------------------------
const screen = document.querySelector<FourScreen>("#screen")!;
// The case is three.js, most of the script: it loads in its own chunk, so the
// words, the scroll and the guide are up before it is parsed. Until the
// element is defined its progress and shift wait here (a property set on the
// element before then would hide the class's own setter).
const deviceEl = document.querySelector<HTMLElement>("four-device")!;
deviceEl.addEventListener("nowebgl", () => document.documentElement.classList.add("no-webgl"));
let device: FourDevice | null = null;
const want = { progress: 0, shift: 0 };
const setProgress = (v: number) => {
  want.progress = v;
  if (device) device.progress = v;
};
const setShift = (v: number) => {
  want.shift = v;
  if (device) device.shift = v;
};
// the chunk is preloaded from the page's head (vite.config.ts). If it cannot
// load, the poster stands in for the case, as without WebGL
const deviceReady = import("./four-device")
  .then(async () => {
    await customElements.whenDefined("four-device");
    device = deviceEl as FourDevice;
    device.screen = screen.canvas;
    device.progress = want.progress;
    device.shift = want.shift;
    return device.ready;
  })
  .catch(() => document.documentElement.classList.add("no-webgl"));
screen.addEventListener("frame", () => device?.screenChanged());

// ---- smooth scroll -------------------------------------------------------
if (!reduce) {
  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ---- the stage: explode, assemble, turn, power on ------------------------
let powered = false;
// the guide page in the middle of the view, once the guide is reached
let activePage: HTMLElement | null = null;
function power(on: boolean) {
  if (on === powered) return;
  powered = on;
  // the opening plays on the way down to the guide, never over a page of it.
  // With reduced motion the screen shows the take, still
  if (on && !activePage) {
    screen.setClip(reduce ? "take" : "intro").then(() => screen.play(), () => {});
    idle(() => FourScreen.preload(["take"]).catch(() => {}));
  }
}
screen.addEventListener("ended", () => {
  // after the opening, the stage shows a take being recorded
  if (powered && !activePage) screen.setClip("take").then(() => screen.play(), () => {});
});

if (reduce) {
  setProgress(1);
  power(true);
} else {
  ScrollTrigger.create({
    trigger: "#stage",
    start: "top top",
    end: "bottom bottom",
    onUpdate: (st) => {
      setProgress(st.progress);
      power(st.progress > 0.8);
    },
  });
  // the words of the stage, placed on the same 0..1 as the case
  const tl = gsap.timeline({ scrollTrigger: { trigger: "#stage", start: "top top", end: "bottom bottom", scrub: true } });
  tl.to(".hero-copy", { autoAlpha: 0, y: -24, duration: 0.07, ease: "power1.in" }, 0.03)
    .fromTo(".note-device", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.06 }, 0.6)
    .to(".note-device", { autoAlpha: 0, y: -24, duration: 0.06 }, 0.75)
    .fromTo(".note-on", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.84)
    .to(".note-on", { autoAlpha: 0, duration: 0.04 }, 0.95)
    .set({}, {}, 1);
}

// ---- after the stage: the case moves aside (desktop) or gives way (phone) ----
ScrollTrigger.create({
  trigger: "#start",
  start: "top bottom",
  end: "top 20%",
  onUpdate: (st) => {
    if (desktop.matches) {
      setShift(st.progress);
      deviceEl.style.opacity = "1";
    } else {
      setShift(0);
      deviceEl.style.opacity = String(1 - st.progress);
    }
  },
});
// past the guide, the case fades for the install section
ScrollTrigger.create({
  trigger: "#inside",
  start: "top 80%",
  end: "top 20%",
  onUpdate: (st) => {
    if (desktop.matches) deviceEl.style.opacity = String(1 - st.progress * 0.8);
  },
});

// the page in the middle of the view sets the clip
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      if (el === activePage) continue;
      activePage?.removeAttribute("aria-current");
      activePage = el;
      el.setAttribute("aria-current", "true");
      const clips = el.dataset.clips!.split(" ");
      screen.setPlaylist(clips)?.then(() => screen.play(), () => {});
      focusScreen.setPlaylist(clips)?.catch(() => {});
      // decode the clips of the pages on both sides while this one is read,
      // so a switch either way has nothing to wait for
      for (const sib of [el.nextElementSibling, el.previousElementSibling]) {
        const ids = (sib as HTMLElement | null)?.dataset.clips;
        if (ids) idle(() => FourScreen.preload(ids.split(" ")).catch(() => {}));
      }
    }
  },
  { rootMargin: "-45% 0px -50% 0px" },
);
document.querySelectorAll(".page, .machine").forEach((el) => io.observe(el));

// ---- focus mode: the screen alone ----------------------------------------
const dialog = document.querySelector<HTMLDialogElement>("#focus")!;
const focusScreen = document.querySelector<FourScreen>("#focus-screen")!;
focusScreen.pause(); // it plays only while the dialog is open
document.querySelectorAll(".focus-btn").forEach((b) =>
  b.addEventListener("click", async () => {
    const clip = screen.clipId ?? "take";
    const page = activePage?.dataset.clips?.split(" ");
    // a clip that fails to load leaves the screen on what it had: the dialog opens anyway
    await (page ? focusScreen.setPlaylist(page) : focusScreen.setClip(clip)).catch(() => {});
    focusScreen.play();
    dialog.showModal();
    if (document.fullscreenEnabled && !document.fullscreenElement) dialog.requestFullscreen?.().catch(() => {});
  }),
);
const closeFocus = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  dialog.close();
  focusScreen.pause();
};
dialog.querySelector(".close")!.addEventListener("click", closeFocus);
dialog.addEventListener("cancel", closeFocus);

// ---- install line --------------------------------------------------------
const copy = document.querySelector<HTMLButtonElement>("#copy")!;
copy.addEventListener("click", async () => {
  const line = document.querySelector("#install-line")!.textContent!.trim();
  try {
    await navigator.clipboard.writeText(line);
    copy.textContent = "Copied";
  } catch {
    getSelection()?.selectAllChildren(document.querySelector("#install-line")!);
    copy.textContent = "Selected";
  }
  setTimeout(() => (copy.textContent = "Copy"), 1800);
});

// clips: the opening and the take as soon as the case is in, the rest one at a
// time while the browser is idle, and only once the guide comes near, so the
// first scroll of the page never waits on a decode
deviceReady.then(() => idle(() => FourScreen.preload(["intro", "take"]).catch(() => {})));
const later = [...new Set([...PAGES, ...VOICES, ...AUTOMATA].flatMap((p) => p.clips))];
const nearGuide = new IntersectionObserver(
  ([e]) => {
    if (!e.isIntersecting) return;
    nearGuide.disconnect();
    const next = () => {
      const id = later.shift();
      if (id) idle(() => FourScreen.preload([id]).catch(() => {}).finally(next));
    };
    next();
  },
  { rootMargin: "150% 0px" },
);
nearGuide.observe(document.querySelector("#guide")!);
desktop.addEventListener("change", () => ScrollTrigger.refresh());
