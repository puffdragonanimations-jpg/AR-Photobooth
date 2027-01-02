function pbToast(m) {
  var t = document.getElementById("pbToast");
  if (!t) {
    t = document.createElement("div");
    t.id = "pbToast";
    t.style.cssText =
      "position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:99999;background:#060d3d;color:#fff;border:3px solid #fff100;border-radius:14px;padding:12px 14px;font:400 14px/1.35 'Charlevoix Pro',system-ui,sans-serif;text-align:center";
    document.body.appendChild(t);
  }
  t.textContent = m;
  t.style.display = "block";
  clearTimeout(t._h);
  t._h = setTimeout(function () {
    t.style.display = "none";
  }, 6000);
}
const ASSET_VERSION = "42";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(v, 0, 1);
const clamp255 = (v) => clamp(v, 0, 255);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angleDeg = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

function applyTransform(el, state) {
  el.style.left = state.x + "%";
  el.style.top = state.y + "%";
  el.style.transform = `translate(-50%, -50%) scale(${state.scale}) rotate(${state.rotation}deg)`;
}

function getCoverSrcRect(srcW, srcH, dstW, dstH) {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const cropW = dstW / scale;
  const cropH = dstH / scale;
  const sx = (srcW - cropW) / 2;
  const sy = (srcH - cropH) / 2;
  return { sx, sy, sw: cropW, sh: cropH };
}

function isAppleSafari() {
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/Chrome|CriOS|Edg|OPR|Firefox/.test(ua);
  return isIOS || isSafari;
}

const __imgCache = new Map();
function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    if (__imgCache.has(src)) return resolve(__imgCache.get(src));
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      __imgCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    const isBlob = src.startsWith("blob:") || src.startsWith("data:");
    img.src = isBlob ? src : src + (src.includes("?") ? "" : `?v=${encodeURIComponent(ASSET_VERSION)}`);
  });
}

const cameraEl = document.getElementById("camera");
const puffBasesWeighted = ["puff", "puff", "puff", "puff", "puff", "puff", "puff", "puff2", "puff3"];
const chosenBase = puffBasesWeighted[Math.floor(Math.random() * puffBasesWeighted.length)];
// Safari has no VP9 alpha: it shows a single cut-out still instead of the puff video
const puffIsStill = isAppleSafari();
const puffEl = (() => {
  const old = document.getElementById("puff");
  if (!puffIsStill) return old;
  const im = new Image();
  im.id = "puff";
  im.alt = "";
  im.draggable = false;
  im.crossOrigin = "anonymous";
  Object.defineProperty(im, "videoWidth", { get: () => im.naturalWidth });
  Object.defineProperty(im, "videoHeight", { get: () => im.naturalHeight });
  Object.defineProperty(im, "readyState", { get: () => (im.complete && im.naturalWidth ? 4 : 0) });
  im.play = () => Promise.resolve();
  im.load = () => {};
  im.addEventListener("load", () => {
    im.dispatchEvent(new Event("loadedmetadata"));
    im.dispatchEvent(new Event("loadeddata"));
  });
  im.src = `../../shared/img/puff-still.webp?v=${encodeURIComponent(ASSET_VERSION)}`;
  old.replaceWith(im);
  return im;
})();
const stickerLayer = document.getElementById("stickerLayer");

const startBtn = document.getElementById("start");
const flipBtn = document.getElementById("flip");
const mirrorBtn = document.getElementById("mirror");
const stickersBtn = document.getElementById("stickers");
const captureBtn = document.getElementById("capture");
const photoboothToggleBtn = document.getElementById("photoboothToggle");
const timingBtn = document.getElementById("timingBtn");

const countdownOverlay = document.getElementById("countdownOverlay");
const countdownNumber = document.getElementById("countdownNumber");

const filterBtn = document.getElementById("filterBtn");
const filterPanel = document.getElementById("filterPanel");
const filterClose = document.getElementById("filterClose");
const filterListEl = document.getElementById("filterList");

const stickerPanel = document.getElementById("stickerPanel");
const stickerGrid = document.getElementById("stickerGrid");
const stickerClose = document.getElementById("stickerClose");
const stickerRemove = document.getElementById("stickerRemove");
const stickerClear = document.getElementById("stickerClear");

const introOverlay = document.getElementById("introOverlay");
const introVideo = document.getElementById("introVideo");
const exploreBtn = document.getElementById("exploreBtn");
const introClosePuff = document.getElementById("introClosePuff");
const app = document.getElementById("app");

function setIntroSources() {
  const v = `v=${encodeURIComponent(ASSET_VERSION)}`;
  introVideo.innerHTML = `
          <source src="../../shared/video/intro.mp4?${v}" type="video/mp4">
          <source src="intro.webm?${v}" type="video/webm">
        `;
  introVideo.load();
}
setIntroSources();

let introLoopStarted = false;
introVideo.addEventListener("ended", async () => {
  if (!introLoopStarted) {
    introLoopStarted = true;
    exploreBtn.classList.remove("hidden");
    introVideo.loop = true;
    try {
      introVideo.currentTime = 0;
      await introVideo.play();
    } catch (_) {}
  }
});

const tryPlayIntro = async () => {
  try {
    await introVideo.play();
  } catch (_) {}
  window.removeEventListener("pointerdown", tryPlayIntro, true);
};
window.addEventListener("pointerdown", tryPlayIntro, true);

async function closeIntro() {
  introOverlay.classList.add("hidden");
  app.classList.remove("hidden");
  try {
    await puffEl.play();
  } catch (_) {}
  showModePicker();
}
if (/[?&]skipintro=1/.test(location.search)) closeIntro(); // shell already played the intro
introClosePuff.addEventListener("click", closeIntro);
exploreBtn.addEventListener("click", closeIntro);

function srgbToLin(c) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function linToSrgb(c) {
  c = clamp01(c);
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clamp255(v * 255);
}
function lumaLin(rLin, gLin, bLin) {
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}
function applySaturationLin(r, g, b, sat) {
  const y = lumaLin(r, g, b);
  return [y + (r - y) * sat, y + (g - y) * sat, y + (b - y) * sat];
}
function adjustShadowsHighlightsLin(y, shadows, highlights) {
  let out = y;
  if (shadows !== 0) {
    const t = clamp01((0.45 - y) / 0.45);
    out += shadows * t * 0.35;
  }
  if (highlights !== 0) {
    const t = clamp01((y - 0.55) / 0.45);
    out += highlights * t * 0.35;
  }
  return clamp01(out);
}
function applyBrillianceLin(y, brilliance) {
  if (brilliance === 0) return y;
  const k = brilliance * 0.55;
  const s = y * y * (3 - 2 * y);
  return clamp01(y + (s - y) * k);
}
function applyFadeLin(y, fade) {
  if (!fade) return y;
  const lift = fade * 0.1;
  return clamp01(y * (1 - fade * 0.15) + lift);
}
function applyWarmthLin(r, g, b, warmth) {
  if (!warmth) return [r, g, b];
  const w = warmth * 0.1;
  return [r * (1 + w), g, b * (1 - w)];
}

function unsharpMask(imageData, amount = 0.35, radius = 1) {
  const { width: w, height: h, data } = imageData;
  const src = new Uint8ClampedArray(data);
  const idx = (x, y) => (y * w + x) * 4;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const p = idx(xx, yy);
          r += src[p];
          g += src[p + 1];
          b += src[p + 2];
          n++;
        }
      }
      const p = idx(x, y);
      const br = r / n,
        bg = g / n,
        bb = b / n;

      data[p] = clamp255(src[p] + amount * (src[p] - br));
      data[p + 1] = clamp255(src[p + 1] + amount * (src[p + 1] - bg));
      data[p + 2] = clamp255(src[p + 2] + amount * (src[p + 2] - bb));
    }
  }
  return imageData;
}

function noiseReduceLight(imageData, strength = 0.15) {
  if (!strength) return imageData;
  const { width: w, height: h, data } = imageData;
  const src = new Uint8ClampedArray(data);
  const idx = (x, y) => (y * w + x) * 4;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const p = idx(xx, yy);
          r += src[p];
          g += src[p + 1];
          b += src[p + 2];
          n++;
        }
      }
      const p = idx(x, y);
      const br = r / n,
        bg = g / n,
        bb = b / n;

      data[p] = clamp255(src[p] * (1 - strength) + br * strength);
      data[p + 1] = clamp255(src[p + 1] * (1 - strength) + bg * strength);
      data[p + 2] = clamp255(src[p + 2] * (1 - strength) + bb * strength);
    }
  }
  return imageData;
}

function recipe(params) {
  return {
    exposure: (params.exposure || 0) / 100,
    brilliance: (params.brilliance || 0) / 100,
    highlights: (params.highlights || 0) / 100,
    shadows: (params.shadows || 0) / 100,
    brightness: (params.brightness || 0) / 100,
    contrast: (params.contrast || 0) / 100,
    saturation: (params.saturation || 0) / 100,
    warmth: (params.warmth || 0) / 100,
    fade: (params.fade || 0) / 100,
    sharpness: (params.sharpness || 0) / 100,
    noiseReduce: (params.noiseReduce || 0) / 100,
  };
}

const FILTERS = [
  { id: "none", name: "None", recipe: recipe({}) },
  {
    id: "35mm04",
    name: "35mm 04",
    recipe: recipe({
      exposure: -5,
      brilliance: -10,
      highlights: -30,
      shadows: +18,
      brightness: -10,
      contrast: -8,
      saturation: -6,
      warmth: -6,
      fade: +12,
      sharpness: -5,
      noiseReduce: +8,
    }),
  },
  {
    id: "vi4",
    name: "VI4",
    recipe: recipe({
      exposure: +10,
      brilliance: +18,
      highlights: -35,
      shadows: +14,
      brightness: +6,
      contrast: -6,
      saturation: +10,
      warmth: +10,
      fade: +10,
      sharpness: +6,
      noiseReduce: +10,
    }),
  },
  {
    id: "cm1",
    name: "CM1",
    recipe: recipe({
      exposure: +8,
      brilliance: +22,
      highlights: -25,
      shadows: +12,
      brightness: +4,
      contrast: -4,
      saturation: +12,
      warmth: +6,
      fade: +6,
      sharpness: +10,
      noiseReduce: +8,
    }),
  },
  {
    id: "sapa",
    name: "Sapa",
    recipe: recipe({
      exposure: +12,
      brilliance: +10,
      highlights: -22,
      shadows: +18,
      brightness: +8,
      contrast: -10,
      saturation: +6,
      warmth: -10,
      fade: +16,
      sharpness: +6,
      noiseReduce: +10,
    }),
  },
  {
    id: "salt",
    name: "Salt",
    recipe: recipe({
      exposure: +18,
      brilliance: +18,
      highlights: -40,
      shadows: +10,
      brightness: +10,
      contrast: -8,
      saturation: +14,
      warmth: +14,
      fade: +8,
      sharpness: +8,
      noiseReduce: +8,
    }),
  },
  {
    id: "in2",
    name: "IN2",
    recipe: recipe({
      exposure: +10,
      brilliance: +8,
      highlights: -30,
      shadows: +16,
      brightness: +4,
      contrast: -12,
      saturation: -4,
      warmth: -8,
      fade: +18,
      sharpness: +6,
      noiseReduce: +12,
    }),
  },
  {
    id: "fl2",
    name: "FL2",
    recipe: recipe({
      exposure: +14,
      brilliance: +14,
      highlights: -28,
      shadows: +10,
      brightness: +8,
      contrast: -6,
      saturation: +10,
      warmth: +8,
      fade: +10,
      sharpness: +8,
      noiseReduce: +10,
    }),
  },
  {
    id: "bwfilm",
    name: "B&W Film",
    recipe: recipe({
      exposure: +6,
      brilliance: +10,
      highlights: -20,
      shadows: +10,
      brightness: +4,
      contrast: +10,
      saturation: -100,
      fade: +8,
      sharpness: +10,
      noiseReduce: +10,
    }),
  },
];

let currentFilterId = "none";
let currentRecipe = FILTERS[0].recipe;

function recipeToPreviewCss(r) {
  const bright = 1 + r.exposure * 0.55 + r.brightness * 0.35;
  const cont = 1 + r.contrast * 0.6 + r.brilliance * 0.25;
  const sat = 1 + r.saturation * 0.75;
  const hue = r.warmth * -18;
  const sep = clamp01(r.warmth * 0.35 + 0.05);
  return `brightness(${bright.toFixed(3)}) contrast(${cont.toFixed(3)}) saturate(${sat.toFixed(3)}) sepia(${sep.toFixed(
    3,
  )}) hue-rotate(${hue.toFixed(1)}deg)`;
}

function applyCameraFilterPreview() {
  cameraEl.style.filter = recipeToPreviewCss(currentRecipe);
}

function openFilterPanel() {
  filterPanel.classList.add("open");
  filterPanel.setAttribute("aria-hidden", "false");
}
function closeFilterPanel() {
  filterPanel.classList.remove("open");
  filterPanel.setAttribute("aria-hidden", "true");
}

function renderFilters() {
  filterListEl.innerHTML = "";
  FILTERS.forEach((f) => {
    const b = document.createElement("button");
    b.className = "filterItem" + (f.id === currentFilterId ? " active" : "");
    b.type = "button";

    const r = f.recipe;
    const recLine =
      f.id === "none"
        ? "no recipe"
        : `exp ${Math.round(r.exposure * 100)} • hi ${Math.round(
            r.highlights * 100,
          )} • sh ${Math.round(r.shadows * 100)} • sat ${Math.round(r.saturation * 100)}`;

    b.innerHTML = `${f.name}<span class="sub">${recLine}</span>`;

    b.addEventListener("click", () => {
      currentFilterId = f.id;
      currentRecipe = f.recipe;
      applyCameraFilterPreview();
      renderFilters();
      closeFilterPanel();
    });
    filterListEl.appendChild(b);
  });
}
renderFilters();

filterBtn.addEventListener("click", () => {
  if (filterBtn.disabled) return;
  openFilterPanel();
});
filterClose.addEventListener("click", closeFilterPanel);

// idle art: a random Puff sticker centred, 6 floating shapes in fixed slots (no overlap, not messy)
(function () {
  const root = document.getElementById("idleArt");
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const h = document.createElement("img");
  h.className = "hero";
  h.src = "../../shared/img/st" + pick([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12]) + ".webp"; // no st4 (has "2026")
  root.appendChild(h);
  const shapes = ["star_y", "star_o", "star_g", "star_b", "flw_red", "flw_mai", "flw_dao"].sort(
    () => Math.random() - 0.5,
  );
  // [left%, top%, size px, rotation, duration s, delay s]
  const slots = [
    [10, 16, 54, -10, 5.5, 0],
    [86, 14, 62, 12, 6.5, -1.5],
    [6, 52, 46, 8, 6, -3],
    [91, 48, 50, -14, 7, -2],
    [18, 76, 44, 16, 5.8, -4],
    [80, 74, 52, -8, 6.8, -0.8],
  ];
  slots.forEach((sl, i) => {
    const e = document.createElement("img");
    e.className = "fl";
    e.src = "../../shared/img/" + shapes[i] + ".webp";
    e.style.cssText = `left:${sl[0]}%;top:${sl[1]}%;--s:${sl[2]}px;--r:${sl[3]}deg;--d:${sl[4]}s;--dl:${sl[5]}s;margin:-${sl[2] / 2}px 0 0 -${sl[2] / 2}px`;
    root.appendChild(e);
  });
})();

function setPuffSource(base) {
  if (puffIsStill) return;
  const v = `v=${encodeURIComponent(ASSET_VERSION)}`;
  puffEl.innerHTML = `
          <source src="${base}.webm?${v}" type='video/webm; codecs="vp09.00.10.08"'>
          <source src="${base}.webm?${v}" type="video/webm">
        `;
  puffEl.load();
}

puffEl.setAttribute("playsinline", "");
puffEl.setAttribute("webkit-playsinline", "");
puffEl.muted = true;
puffEl.crossOrigin = "anonymous";
setPuffSource(chosenBase);

function lockPuffAspect() {
  const vw = puffEl.videoWidth;
  const vh = puffEl.videoHeight;
  if (vw > 0 && vh > 0) {
    puffEl.style.aspectRatio = `${vw} / ${vh}`;
    puffEl.style.height = "auto";
  }
}
puffEl.addEventListener("loadedmetadata", lockPuffAspect);
puffEl.addEventListener("loadeddata", lockPuffAspect);

let currentFacingMode = "environment";
let stream = null;
let mirrorMode = "auto";

function shouldMirrorPreview() {
  return mirrorMode === "on" || (mirrorMode === "auto" && currentFacingMode === "user");
}

function applyMirrorToPreview() {
  cameraEl.classList.toggle("mirror", shouldMirrorPreview());
  mirrorBtn.textContent = mirrorMode === "auto" ? "Mirror: Auto" : mirrorMode === "on" ? "Mirror: On" : "Mirror: Off";
}

function waitLoadedMetadata(videoEl, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    if (videoEl.readyState >= 1 && videoEl.videoWidth > 0) return resolve();
    const t = setTimeout(() => {
      cleanup();
      reject(new Error("metadata timeout"));
    }, timeoutMs);
    const onMeta = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      clearTimeout(t);
      videoEl.removeEventListener("loadedmetadata", onMeta);
    };
    videoEl.addEventListener("loadedmetadata", onMeta, { once: true });
  });
}

let camLock = Promise.resolve();
function startCamera(loose) {
  /* never open the camera twice at once (that gives NotReadableError) */
  const run = camLock.then(() => startCameraRaw(loose));
  camLock = run.catch(() => {});
  return run;
}
async function startCameraRaw(loose) {
  captureBtn.disabled = true;
  stickersBtn.disabled = true;
  mirrorBtn.disabled = true;
  filterBtn.disabled = true;
  photoboothToggleBtn.disabled = true;
  timingBtn.disabled = true;

  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
    /* phones need a moment to release the camera before it can be opened again */
    await new Promise((r) => setTimeout(r, 350));
  }

  stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: loose
      ? true
      : {
          facingMode: { ideal: currentFacingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
  });

  /* widest lens / lowest zoom the camera offers, so stepping back really shows more */
  try {
    if (boothMode === "puff") {
      const tr = stream.getVideoTracks()[0],
        cp = tr && tr.getCapabilities ? tr.getCapabilities() : null;
      if (cp && cp.zoom && cp.zoom.min != null) await tr.applyConstraints({ advanced: [{ zoom: cp.zoom.min }] });
    }
  } catch (_) {}
  cameraEl.srcObject = stream;

  await waitLoadedMetadata(cameraEl).catch(() => {});
  await cameraEl.play().catch(() => {});

  await waitLoadedMetadata(puffEl).catch(() => {});
  await puffEl.play().catch(() => {});
  lockPuffAspect();

  flipBtn.disabled = false;
  captureBtn.disabled = false;
  stickersBtn.disabled = false;
  mirrorBtn.disabled = false;
  filterBtn.disabled = false;
  photoboothToggleBtn.disabled = false;
  timingBtn.disabled = false;

  applyMirrorToPreview();
  applyCameraFilterPreview();

  document.body.classList.add("ar-on");
  try {
    parent !== window && parent.postMessage({ puff: "ar-on" }, location.origin);
  } catch (e) {}
  startBtn.textContent = "AR Running";
  startBtn.disabled = true;
}

startBtn.addEventListener("click", async () => {
  try {
    await startCamera();
  } catch (e) {
    console.error(e);
    pbToast(
      "Camera is blocked (" +
        ((e && e.name) || "error") +
        "). Open this link in your phone browser (Chrome or Safari), allow the camera, and use HTTPS.",
    );
  }
});

let camFacingSet = false;
function camAlive() {
  return !!(stream && stream.getVideoTracks().some((t) => t.readyState === "live"));
}
/* photobooth = selfie: front camera by default, and bring the camera back if the browser dropped it */
async function pwEnsureCamera() {
  const want = camFacingSet ? currentFacingMode : "user";
  const changed = want !== currentFacingMode;
  currentFacingMode = want;
  if (camAlive() && !changed && !cameraEl.paused) return;
  let err = null;
  for (let t = 0; t < 3; t++) {
    try {
      await startCamera(t === 2);
      return;
    } catch (e) {
      err = e;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  console.error(err);
  pbToast("Camera didn't start. Tap Start AR (and allow the camera).");
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && boothMode === "puff" && document.body.classList.contains("pw-shoot") && !camAlive())
    pwEnsureCamera();
});
flipBtn.addEventListener("click", async () => {
  camFacingSet = true;
  currentFacingMode = currentFacingMode === "environment" ? "user" : "environment";
  startBtn.disabled = false;
  startBtn.textContent = "Restart AR";
  try {
    await startCamera();
  } catch (e) {
    console.error(e);
  }
});

mirrorBtn.addEventListener("click", () => {
  mirrorMode = mirrorMode === "auto" ? "on" : mirrorMode === "on" ? "off" : "auto";
  applyMirrorToPreview();
});

let rKeyDown = false;
window.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") rKeyDown = true;
});
window.addEventListener("keyup", (e) => {
  if (e.key === "r" || e.key === "R") rKeyDown = false;
});

function enableTouchDragPinch(el, state, onUpdate) {
  let mode = null;
  let start = null;

  const getTouch = (t) => ({ x: t.clientX, y: t.clientY });
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ang2 = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

  function toPct(dxPx, dyPx) {
    return { dx: (dxPx / innerWidth) * 100, dy: (dyPx / innerHeight) * 100 };
  }

  function onTouchStart(e) {
    e.preventDefault();
    if (e.touches.length === 1) {
      mode = "drag";
      const t = getTouch(e.touches[0]);
      start = { x: t.x, y: t.y, baseX: state.x, baseY: state.y };
    } else if (e.touches.length === 2) {
      mode = "pinch";
      const a = getTouch(e.touches[0]);
      const b = getTouch(e.touches[1]);
      start = {
        d: dist2(a, b),
        ang: ang2(a, b),
        baseScale: state.scale,
        baseRot: state.rotation,
      };
    }
  }

  function onTouchMove(e) {
    if (!mode || !start) return;
    e.preventDefault();

    if (mode === "drag" && e.touches.length === 1) {
      const t = getTouch(e.touches[0]);
      const { dx, dy } = toPct(t.x - start.x, t.y - start.y);
      state.x = clamp(start.baseX + dx, 0, 100);
      state.y = clamp(start.baseY + dy, 0, 100);
      onUpdate();
    }

    if (mode === "pinch" && e.touches.length === 2) {
      const a = getTouch(e.touches[0]);
      const b = getTouch(e.touches[1]);
      const newD = dist2(a, b);
      const newAng = ang2(a, b);

      const s = newD / Math.max(10, start.d);
      state.scale = clamp(start.baseScale * s, 0.2, 6);
      state.rotation = start.baseRot + (newAng - start.ang);
      onUpdate();
    }
  }

  function onTouchEnd(e) {
    if (e.touches.length === 0) {
      mode = null;
      start = null;
    } else if (e.touches.length === 1) {
      mode = "drag";
      const t = getTouch(e.touches[0]);
      start = { x: t.x, y: t.y, baseX: state.x, baseY: state.y };
    }
  }

  let mouseDown = false;
  let mouseStart = null;

  function onMouseDown(e) {
    e.preventDefault();
    mouseDown = true;
    mouseStart = {
      x: e.clientX,
      y: e.clientY,
      baseX: state.x,
      baseY: state.y,
      baseRot: state.rotation,
    };
    window.addEventListener("mousemove", onMouseMove, { passive: false });
    window.addEventListener("mouseup", onMouseUp, { passive: false });
  }
  function onMouseMove(e) {
    if (!mouseDown || !mouseStart) return;
    e.preventDefault();
    const dx = ((e.clientX - mouseStart.x) / innerWidth) * 100;
    const dy = ((e.clientY - mouseStart.y) / innerHeight) * 100;
    if (rKeyDown) {
      state.rotation = mouseStart.baseRot + dx * 3.0;
    } else {
      state.x = clamp(mouseStart.baseX + dx, 0, 100);
      state.y = clamp(mouseStart.baseY + dy, 0, 100);
    }
    onUpdate();
  }
  function onMouseUp() {
    mouseDown = false;
    mouseStart = null;
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
  }

  function onWheel(e) {
    e.preventDefault();
    const delta = -Math.sign(e.deltaY) * 0.08;
    state.scale = clamp(state.scale * (1 + delta), 0.2, 6);
    onUpdate();
  }

  el.addEventListener("touchstart", onTouchStart, { passive: false });
  el.addEventListener("touchmove", onTouchMove, { passive: false });
  el.addEventListener("touchend", onTouchEnd, { passive: false });
  el.addEventListener("touchcancel", onTouchEnd, { passive: false });
  el.addEventListener("mousedown", onMouseDown, { passive: false });
  el.addEventListener("wheel", onWheel, { passive: false });
}

const puffState = { x: 50, y: 72, scale: 1.55, rotation: 0 };
function updatePuff() {
  applyTransform(puffEl, puffState);
}
updatePuff();
enableTouchDragPinch(puffEl, puffState, updatePuff);

// Stickers
function makeTransformable(el, state, onUpdate) {
  const pointers = new Map();
  let gestureStart = null;
  let dragStart = null;

  el.addEventListener("contextmenu", (e) => e.preventDefault());

  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
      dragStart = {
        x: e.clientX,
        y: e.clientY,
        baseX: state.x,
        baseY: state.y,
        baseRotation: state.rotation,
        w: innerWidth,
        h: innerHeight,
      };
      gestureStart = null;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const a = pts[0],
        b = pts[1];
      gestureStart = {
        distance: dist(a, b),
        angle: angleDeg(a, b),
        scale: state.scale,
        rotation: state.rotation,
      };
      dragStart = null;
    }
  });

  el.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && dragStart) {
      const dx = ((e.clientX - dragStart.x) / dragStart.w) * 100;
      const dy = ((e.clientY - dragStart.y) / dragStart.h) * 100;

      if (e.pointerType === "mouse" && rKeyDown) {
        state.rotation = dragStart.baseRotation + dx * 3.0;
      } else {
        state.x = clamp(dragStart.baseX + dx, 0, 100);
        state.y = clamp(dragStart.baseY + dy, 0, 100);
      }
      onUpdate();
    }

    if (pointers.size === 2 && gestureStart) {
      const pts = Array.from(pointers.values());
      const a = pts[0],
        b = pts[1];
      const newDistance = dist(a, b);
      const newAngle = angleDeg(a, b);

      state.scale = clamp(gestureStart.scale * (newDistance / gestureStart.distance), 0.2, 6);
      state.rotation = gestureStart.rotation + (newAngle - gestureStart.angle);

      onUpdate();
    }
  });

  function endGesture() {
    pointers.clear();
    dragStart = null;
    gestureStart = null;
  }

  el.addEventListener("pointerup", endGesture);
  el.addEventListener("pointercancel", endGesture);

  el.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.92 : 1.08;
      state.scale = clamp(state.scale * factor, 0.2, 6);
      onUpdate();
    },
    { passive: false },
  );
}

let stickersLoaded = false;
const stickerStates = new Map();
let lastStickerEl = null;

function createSticker(src) {
  const el = document.createElement("img");
  el.className = "sticker";
  el.alt = "sticker";
  el.crossOrigin = "anonymous";
  el.src = src;
  el.style.pointerEvents = "auto";
  stickerLayer.appendChild(el);

  const state = { x: 50, y: 40, scale: 1.0, rotation: 0 };
  if (boothMode === "friend") {
    if (innerWidth >= innerHeight) {
      state.x = 75;
      state.y = 50;
    } else {
      state.y = 70;
    }
  }
  stickerStates.set(el, state);

  function update() {
    applyTransform(el, state);
  }
  update();

  makeTransformable(el, state, update);
  lastStickerEl = el;

  stickerRemove.disabled = stickerStates.size === 0;
  stickerClear.disabled = stickerStates.size === 0;
}

function openStickerPanel() {
  stickerPanel.classList.add("open");
  stickerPanel.setAttribute("aria-hidden", "false");
  if (!stickersLoaded) loadStickers();
}
function closeStickerPanel() {
  stickerPanel.classList.remove("open");
  stickerPanel.setAttribute("aria-hidden", "true");
}

stickersBtn.addEventListener("click", () => {
  if (stickersBtn.disabled) return;
  openStickerPanel();
});
stickerClose.addEventListener("click", closeStickerPanel);

stickerRemove.addEventListener("click", () => {
  if (!lastStickerEl) return;
  stickerStates.delete(lastStickerEl);
  lastStickerEl.remove();
  lastStickerEl = Array.from(stickerStates.keys()).pop() || null;

  stickerRemove.disabled = stickerStates.size === 0;
  stickerClear.disabled = stickerStates.size === 0;
});

stickerClear.addEventListener("click", () => {
  for (const el of stickerStates.keys()) el.remove();
  stickerStates.clear();
  lastStickerEl = null;
  stickerRemove.disabled = true;
  stickerClear.disabled = true;
});

async function loadStickers() {
  try {
    // Shared sticker library (same manifest the AR Tết tab uses)
    const base = new URL("../../shared/", location.href);
    const res = await fetch(new URL("assets.json", base) + `?v=${encodeURIComponent(ASSET_VERSION)}`);
    const data = await res.json();
    const list = data.items.filter((i) => i.kind === "sticker");
    stickersLoaded = true;

    stickerGrid.innerHTML = "";
    list.forEach((item) => {
      const cell = document.createElement("button");
      cell.className = "stickerItem";
      cell.type = "button";
      cell.style.border = "0";
      cell.style.cursor = "pointer";

      const img = document.createElement("img");
      img.loading = "lazy";
      img.alt = item.name || item.id || "sticker";
      img.src = new URL(encodeURI(item.src), base) + `?v=${encodeURIComponent(ASSET_VERSION)}`;
      img.crossOrigin = "anonymous";

      cell.appendChild(img);
      cell.addEventListener("click", () => {
        createSticker(img.src);
        closeStickerPanel();
      });
      stickerGrid.appendChild(cell);
    });
  } catch (e) {
    console.error(e);
    stickerGrid.innerHTML = `<div style="color:#fff;font:400 12px "Charlevoix Pro",system-ui,sans-serif;opacity:.9">
              Could not load shared/assets.json.
            </div>`;
  }
}

// Timing
let timingSeconds = 0;
timingBtn.addEventListener("click", () => {
  if (timingBtn.disabled) return;
  timingSeconds++;
  if (timingSeconds > 3) timingSeconds = 0;
  timingBtn.classList.toggle("on", timingSeconds > 0);
  timingBtn.textContent = timingSeconds === 0 ? "Timing: OFF" : `Timing: ${timingSeconds}s`;
});

async function runCountdownCustom(seconds) {
  // 3s → Ready, / set, / goat!   2s → set, / goat!   1s → goat!
  const words = ["Ready,", "set,", "goat!"].slice(-seconds);
  countdownOverlay.classList.add("show");
  countdownOverlay.setAttribute("aria-hidden", "false");
  for (let i = 0; i < words.length; i++) {
    countdownNumber.textContent = words[i];
    await new Promise((r) => setTimeout(r, i === words.length - 1 ? 700 : 900));
  }
  countdownOverlay.classList.remove("show");
  countdownOverlay.setAttribute("aria-hidden", "true");
}

// Filter apply to export
function applyRecipeToImageData(imageData, r) {
  const d = imageData.data;

  const sat = 1 + r.saturation * 0.9;
  const exposureGain = Math.pow(2, r.exposure);
  const brightnessGain = 1 + r.brightness * 0.35;
  const contrastGain = 1 + r.contrast * 0.6;

  for (let i = 0; i < d.length; i += 4) {
    let rLin = srgbToLin(d[i]);
    let gLin = srgbToLin(d[i + 1]);
    let bLin = srgbToLin(d[i + 2]);

    [rLin, gLin, bLin] = applyWarmthLin(rLin, gLin, bLin, r.warmth);

    rLin *= exposureGain * brightnessGain;
    gLin *= exposureGain * brightnessGain;
    bLin *= exposureGain * brightnessGain;

    let y = lumaLin(rLin, gLin, bLin);
    y = applyBrillianceLin(y, r.brilliance);
    y = adjustShadowsHighlightsLin(y, r.shadows, r.highlights);

    const y0 = Math.max(1e-6, lumaLin(rLin, gLin, bLin));
    const sc = y / y0;
    rLin *= sc;
    gLin *= sc;
    bLin *= sc;

    [rLin, gLin, bLin] = applySaturationLin(rLin, gLin, bLin, sat);

    const pivot = 0.18;
    rLin = (rLin - pivot) * contrastGain + pivot;
    gLin = (gLin - pivot) * contrastGain + pivot;
    bLin = (bLin - pivot) * contrastGain + pivot;

    const yFade = applyFadeLin(lumaLin(rLin, gLin, bLin), r.fade);
    const yNow = Math.max(1e-6, lumaLin(rLin, gLin, bLin));
    const s2 = yFade / yNow;
    rLin *= s2;
    gLin *= s2;
    bLin *= s2;

    d[i] = linToSrgb(rLin);
    d[i + 1] = linToSrgb(gLin);
    d[i + 2] = linToSrgb(bLin);
  }

  if (r.noiseReduce > 0.01) noiseReduceLight(imageData, clamp01(r.noiseReduce * 0.35));
  if (r.sharpness > 0.01) unsharpMask(imageData, clamp01(r.sharpness * 0.55), 1);
  return imageData;
}

function getCaptureRect() {
  // Prefer the actual rendered #camera box (matches preview)
  let r = cameraEl.getBoundingClientRect();

  // If layout is not ready / returns 0 (happens on some mobile edge cases), fallback:
  let w = r.width;
  let h = r.height;
  let left = r.left;
  let top = r.top;

  const vv = window.visualViewport;

  // On iOS Safari, visualViewport can shift/scale during UI bar changes
  // We keep everything in CSS px, but use visualViewport as a sanity fallback.
  const fallbackW = document.documentElement.clientWidth || window.innerWidth;
  const fallbackH = document.documentElement.clientHeight || window.innerHeight;

  if (!w || !h) {
    w = vv?.width || fallbackW;
    h = vv?.height || fallbackH;
    left = 0;
    top = 0;
  }

  return { left, top, width: w, height: h };
}

function elementCenterRelativeToRect(el, baseRect, dpr) {
  const r = el.getBoundingClientRect();
  return {
    cx: (r.left - baseRect.left + r.width / 2) * dpr,
    cy: (r.top - baseRect.top + r.height / 2) * dpr,
  };
}

// ✅ Cross-platform capture: everything positioned relative to camera rect
function captureToBlob(cb) {
  if (!stream || !cameraEl.videoWidth || !cameraEl.videoHeight) {
    pbToast("Tap Start AR first.");
    return;
  }

  // 2 frames = more stable on Android + iOS when UI bars animate
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const vv = window.visualViewport;
      const scale = vv?.scale || 1;

      // If user pinch-zoomed page, scale affects perceived pixels; include it.
      const rawDpr = (window.devicePixelRatio || 1) * scale;
      const dpr = Math.max(1, Math.min(3, rawDpr));

      const capRect = getCaptureRect();
      const W = Math.round(capRect.width * dpr);
      const H = Math.round(capRect.height * dpr);

      const out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      const ctx = out.getContext("2d", { willReadFrequently: true });

      const mirrorCameraOnly = shouldMirrorPreview();

      // Draw camera exactly like CSS object-fit: cover into the camera rect size
      const camSrcW = cameraEl.videoWidth;
      const camSrcH = cameraEl.videoHeight;
      const crop = getCoverSrcRect(camSrcW, camSrcH, W, H);

      ctx.save();
      if (mirrorCameraOnly) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(cameraEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);
      ctx.restore();

      // Apply export filter (preview uses CSS filter, export uses pixels)
      if (currentFilterId !== "none") {
        const imgData = ctx.getImageData(0, 0, W, H);
        applyRecipeToImageData(imgData, currentRecipe);
        ctx.putImageData(imgData, 0, 0);
      }

      // Puff: measure relative to camera rect to prevent drift
      if (boothMode !== "friend") {
        const puffCenter = elementCenterRelativeToRect(puffEl, capRect, dpr);

        // ✅ use layout size (pre-transform) to avoid double-scaling
        const baseW = puffEl.offsetWidth * dpr;
        const baseH = puffEl.offsetHeight * dpr;

        const drawW = baseW * puffState.scale;
        const drawH = baseH * puffState.scale;

        ctx.save();
        ctx.translate(puffCenter.cx, puffCenter.cy);
        ctx.rotate((puffState.rotation * Math.PI) / 180);
        ctx.drawImage(puffEl, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      // Stickers: same rule
      for (const [el, st] of stickerStates.entries()) {
        if (!el.complete || !el.naturalWidth) continue;

        const c = elementCenterRelativeToRect(el, capRect, dpr);

        // ✅ use layout size (pre-transform) to avoid double-scaling
        const bw = el.offsetWidth * dpr;
        const bh = el.offsetHeight * dpr;

        const w = bw * st.scale;
        const h = bh * st.scale;

        ctx.save();
        ctx.translate(c.cx, c.cy);
        ctx.rotate((st.rotation * Math.PI) / 180);
        ctx.drawImage(el, -w / 2, -h / 2, w, h);
        ctx.restore();
      }

      out.toBlob((blob) => cb(blob), "image/jpeg", 0.92);
    });
  });
}

function nextCaptureFilename() {
  const key = "puff_capture_counter";
  let current = 1;
  try {
    current = parseInt(localStorage.getItem(key) || "0", 10) + 1;
    localStorage.setItem(key, String(current));
  } catch (e) {
    current = Date.now() % 100000;
  }
  return `Puff Dragon_Selfie with Puff_${current}.jpg`;
}

function openDownloadWindow(blob) {
  const win = window.open("about:blank", "_blank");
  if (!win) {
    pbToast("Popup blocked. Please allow popups for this site.");
    return;
  }
  const filename = nextCaptureFilename();
  const url = URL.createObjectURL(blob);

  win.document.write(`
          <title>${filename}</title>
          <div style="margin:0;background:#000;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;">
            <img src="${url}" style="max-width:100%;height:auto;display:block;" />
            <a
              href="${url}"
              download="${filename}"
              style="display:inline-block;padding:10px 14px;border-radius:12px;background:#fff100;color:#060d3d;font:400 14px "Charlevoix Pro",system-ui,sans-serif;text-decoration:none"
            >
              Download (${filename})
            </a>
          </div>
        `);
  win.document.close();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

/* ===== Result screen (replaces the old popup) ===== */
const resultOverlay = document.getElementById("resultOverlay");
let resultUrl = null;
function showResult(blob) {
  const filename = nextCaptureFilename();
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = URL.createObjectURL(blob);
  document.getElementById("resultImg").src = resultUrl;
  document.getElementById("resultName").textContent = filename;
  const dl = document.getElementById("resultDl");
  dl.href = resultUrl;
  dl.setAttribute("download", filename);
  resultOverlay.querySelectorAll("#resultPuff,.rflo").forEach((n) => n.remove());
  const stage = document.getElementById("resultStage");
  const heroes = [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12];
  const pk = heroes[Math.floor(Math.random() * heroes.length)];
  const pf = document.createElement("img");
  pf.id = "resultPuff";
  pf.alt = "";
  pf.src = `../../shared/img/st${pk}.webp`;
  document.getElementById("resultCard").appendChild(pf);
  resultOverlay.classList.add("show");
  resultOverlay.setAttribute("aria-hidden", "false");
}
document.getElementById("resultAgain").addEventListener("click", () => {
  resultOverlay.classList.remove("show");
  resultOverlay.setAttribute("aria-hidden", "true");
});

// Photobooth captured panel
let photoboothOn = false;

const capturedPanel = document.getElementById("capturedPanel");
const capturedHeader = document.getElementById("capturedHeader");
const capturedList = document.getElementById("capturedList");
const cueBtn = document.getElementById("cueBtn");
const clearCapturedBtn = document.getElementById("clearCapturedBtn");

const capturedItems = [];

function setPhotoboothMode(on) {
  photoboothOn = on;
  photoboothToggleBtn.textContent = on ? "Photobooth: ON" : "Photobooth: OFF";
  photoboothToggleBtn.classList.toggle("on", on);

  if (on) {
    capturedPanel.classList.remove("hidden");
    capturedPanel.setAttribute("aria-hidden", "false");
  } else {
    capturedPanel.classList.add("hidden");
    capturedPanel.setAttribute("aria-hidden", "true");
  }
  updateCapturedUI();
}

photoboothToggleBtn.addEventListener("click", () => {
  if (photoboothToggleBtn.disabled) return;
  setPhotoboothMode(!photoboothOn);
});

function updateCapturedUI() {
  capturedList.innerHTML = "";
  capturedItems.forEach((it) => {
    const cell = document.createElement("div");
    cell.className = "capThumb";
    const img = document.createElement("img");
    img.src = it.url;
    img.alt = "capture";
    cell.appendChild(img);
    capturedList.appendChild(cell);
  });
  cueBtn.disabled = capturedItems.length === 0;
}

clearCapturedBtn.addEventListener("click", () => {
  for (const it of capturedItems) URL.revokeObjectURL(it.url);
  capturedItems.length = 0;
  updateCapturedUI();
});

(function enableDragPanel() {
  let dragging = false;
  let start = null;

  capturedHeader.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dragging = true;
    capturedHeader.setPointerCapture?.(e.pointerId);
    const rect = capturedPanel.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top };
    capturedHeader.style.cursor = "grabbing";
  });

  window.addEventListener(
    "pointermove",
    (e) => {
      if (!dragging || !start) return;
      e.preventDefault();
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;

      const newLeft = clamp(start.left + dx, 6, innerWidth - capturedPanel.offsetWidth - 6);
      const newTop = clamp(start.top + dy, 6, innerHeight - capturedPanel.offsetHeight - 6);

      capturedPanel.style.left = newLeft + "px";
      capturedPanel.style.top = newTop + "px";
      capturedPanel.style.right = "auto";
    },
    { passive: false },
  );

  window.addEventListener("pointerup", () => {
    dragging = false;
    start = null;
    capturedHeader.style.cursor = "grab";
  });
})();

captureBtn.addEventListener("click", async () => {
  if (captureBtn.disabled) return;
  if (boothMode === "puff") {
    pwShoot();
    return;
  }

  if (timingSeconds > 0) {
    await runCountdownCustom(timingSeconds);
  }

  if (!photoboothOn) {
    captureToBlob((blob) => {
      if (!blob) {
        pbToast("Capture failed. Try again.");
        return;
      }
      showResult(blob);
    });
    return;
  }

  captureToBlob((blob) => {
    if (!blob) {
      pbToast("Capture failed. Try again.");
      return;
    }
    const url = URL.createObjectURL(blob);
    capturedItems.push({ blob, url, pose: boothMode === "friend" ? poseIdx % POSE_COUNT : -1 });
    if (boothMode === "friend") {
      poseIdx = (poseIdx + 1) % POSE_COUNT;
      showPose();
    }
    updateCapturedUI();
  });
});

// =========================
// BUILDER OVERLAY
// =========================
const builderOverlay = document.getElementById("builderOverlay");
const builderCloseBtn = document.getElementById("builderCloseBtn");
const stripCanvas = document.getElementById("stripCanvas");
const stripCtx = stripCanvas.getContext("2d");

const frameColorRow = document.getElementById("frameColorRow");
const layoutRow = document.getElementById("layoutRow");
const fitModeRow = document.getElementById("fitModeRow");
const slotRow = document.getElementById("slotRow");
const photoPickGrid = document.getElementById("photoPickGrid");
const exportStripBtn = document.getElementById("exportStripBtn");

const builderHideBtn = document.getElementById("builderHideBtn");
const builderOpenBtn = document.getElementById("builderOpenBtn");
const builderShell = document.getElementById("builderShell");
const builderStageWrap = document.getElementById("builderStageWrap");

cueBtn.addEventListener("click", () => openBuilder());
builderCloseBtn.addEventListener("click", () => closeBuilder());
builderOverlay.addEventListener("pointerdown", (e) => {
  if (e.target === builderOverlay) closeBuilder();
});

const FRAME_COLORS = [
  { id: "red", name: "Imperial Red", value: "#fa213f", logo: "../../shared/img/logo-on-red.webp" },
  { id: "blue", name: "Dark Blue", value: "#060d3d", logo: "../../shared/img/logo-on-navy.webp" },
  { id: "grey", name: "Bright Grey", value: "#e8eef1", logo: "../../shared/img/logo-on-light.webp" },
  { id: "white", name: "White", value: "#ffffff", logo: "../../shared/img/logo-on-light.webp" },
  { id: "black", name: "Pure Black", value: "#000000", logo: "../../shared/img/logo-on-navy.webp" },
];

const LAYOUTS = [
  { id: "L1", name: "Layout 1 (3 horizontal strip)" },
  { id: "L2", name: "Layout 2 (3 vertical strip)" },
  { id: "L3", name: "Layout 3 (4 grid 2x2)" },
  { id: "L4", name: "Layout 4 (2 horizontal, left bar)" },
  { id: "L5", name: "Layout 5 (2 horizontal, center bar)" },
  { id: "L6", name: "Layout 6 (4x6 landscape, 2 stacked + right bar)" },
  { id: "L7", name: "Layout 7 (4x6 landscape, 1 photo)" },

  /* NEW */
  { id: "L8", name: "Layout 8 (2 vertical strip)" },
  { id: "L9", name: "Layout 9 (2 horizontal strip)" },
  { id: "L10", name: "Layout 10 (Instax Mini 3:4)" },
  { id: "L11", name: "Layout 11 (Instax Square 1:1)" },
  { id: "L12", name: "Layout 12 (4 vertical strip, logo top)" },
  { id: "L13", name: "Layout 13 (1 big + 3 small, logo beside)" },
  { id: "L14", name: "Layout 14 (3 photos, logo in corner)" },
  /* PAIR layouts: pose card beside your photo */
  { id: "P1", name: "Pair 1 (4 poses)", pair: true },
  { id: "P2", name: "Pair 2 (3 poses, tall)", pair: true },
  { id: "P3", name: "Pair 3 (2 poses, stacked columns)", pair: true },
  { id: "P4", name: "Pair 4 (1 pose, big card)", pair: true },
];

const LAYOUT_PREVIEW = {
  L1: [
    36,
    12,
    [
      [2, 2, 10, 6],
      [13, 2, 10, 6],
      [24, 2, 10, 6],
    ],
  ],
  L2: [
    12,
    36,
    [
      [2, 6, 8, 8],
      [2, 15, 8, 8],
      [2, 24, 8, 8],
    ],
  ],
  L3: [
    24,
    36,
    [
      [2, 6, 9, 12],
      [13, 6, 9, 12],
      [2, 20, 9, 12],
      [13, 20, 9, 12],
    ],
  ],
  L4: [
    36,
    12,
    [
      [12, 2, 11, 8],
      [24, 2, 10, 8],
    ],
  ],
  L5: [
    36,
    12,
    [
      [2, 2, 13, 8],
      [21, 2, 13, 8],
    ],
  ],
  L6: [
    27,
    18,
    [
      [2, 2, 17, 6],
      [2, 9, 17, 6],
    ],
  ],
  L7: [27, 18, [[2, 2, 23, 14]]],
  L8: [
    12,
    36,
    [
      [2, 6, 8, 12],
      [2, 19, 8, 12],
    ],
  ],
  L9: [
    36,
    12,
    [
      [2, 2, 15, 6],
      [19, 2, 15, 6],
    ],
  ],
  L10: [18, 24, [[2, 2, 14, 16]]],
  L11: [24, 24, [[2, 2, 20, 17]]],
  L12: [
    12,
    42,
    [
      [2, 6, 8, 8],
      [2, 15, 8, 8],
      [2, 24, 8, 8],
      [2, 33, 8, 8],
    ],
  ],
  L13: [
    27,
    18,
    [
      [2, 2, 16, 9],
      [2, 12, 7, 4],
      [10, 12, 7, 4],
      [18, 12, 7, 4],
    ],
  ],
  L14: [
    27,
    18,
    [
      [2, 2, 11, 7],
      [14, 2, 11, 7],
      [2, 10, 11, 6],
    ],
  ],
  P1: [
    24,
    32,
    [
      [2, 2, 10, 6],
      [12, 2, 10, 6],
      [2, 8, 10, 6],
      [12, 8, 10, 6],
      [2, 14, 10, 6],
      [12, 14, 10, 6],
      [2, 20, 10, 6],
      [12, 20, 10, 6],
    ],
  ],
  P2: [
    20,
    30,
    [
      [2, 2, 6, 8],
      [8, 2, 10, 8],
      [2, 11, 6, 8],
      [8, 11, 10, 8],
      [2, 20, 6, 8],
      [8, 20, 10, 8],
    ],
  ],
  P3: [
    24,
    24,
    [
      [2, 2, 10, 9],
      [12, 2, 10, 9],
      [2, 12, 10, 9],
      [12, 12, 10, 9],
    ],
  ],
  P4: [
    18,
    24,
    [
      [2, 2, 14, 9],
      [2, 12, 14, 9],
    ],
  ],
};
function layoutPreviewSVG(id) {
  const p = LAYOUT_PREVIEW[id];
  if (!p) return "";
  const [w, h, slots] = p;
  const k = (22 / Math.max(w, h)) * 1.0;
  const col = getFrameColor().value;
  const rects = slots
    .map(([x, y, rw, rh]) => `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" rx="1" fill="#8d93a8"/>`)
    .join("");
  return `<svg width="${Math.round(w * k)}" height="${Math.round(h * k)}" viewBox="0 0 ${w} ${h}" style="flex:none;border-radius:2px;box-shadow:0 0 0 1px rgba(255,255,255,.35)"><rect width="${w}" height="${h}" fill="${col}"/>${rects}</svg>`;
}

let builderState = {
  frameColorId: "blue",
  layoutId: "L2",
  fitMode: "smart",
  slotToCapture: [],
  slotTransforms: [],
};

let activeSlot = 0;

// ===== PHOTOBOOTH MODES =====
let boothMode = null; // 'puff' | 'friend' | 'classic'
let poseIdx = 0;
const POSE_COUNT = 6;
const POSE_IMGS = [];
function makePosePlaceholder(n) {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 600;
  const x = c.getContext("2d");
  x.fillStyle = ["#ffd6dc", "#fff7b0", "#cfeeff"][n % 3];
  x.fillRect(0, 0, 600, 600);
  x.fillStyle = "#fa213f";
  x.beginPath();
  x.arc(210, 330, 120, 0, 7);
  x.fill();
  x.fillStyle = "#01b7ff";
  x.beginPath();
  x.arc(400, 330, 105, 0, 7);
  x.fill();
  x.fillStyle = "#060d3d";
  x.textAlign = "center";
  x.font = "700 54px sans-serif";
  x.fillText("POSE " + (n + 1), 300, 110);
  x.font = "400 26px sans-serif";
  x.fillText("Puff + friend image coming soon", 300, 520);
  return c.toDataURL("image/png");
}
for (let n = 0; n < POSE_COUNT; n++) {
  const im = new Image();
  im.crossOrigin = "anonymous";
  im.dataset.ph = makePosePlaceholder(n);
  im.onerror = () => {
    im.onerror = null;
    im.src = im.dataset.ph;
  };
  im.src = `../../shared/img/pose${n + 1}.webp`; // drop pose1..6.webp here to replace the placeholders
  POSE_IMGS.push(im);
}
function showPose() {
  const im = POSE_IMGS[poseIdx % POSE_COUNT];
  document.getElementById("poseImg").src = im.src;
  document.getElementById("poseLabel").textContent = "Pose " + ((poseIdx % POSE_COUNT) + 1);
}
document.getElementById("posePrev").addEventListener("click", () => {
  poseIdx = (poseIdx + POSE_COUNT - 1) % POSE_COUNT;
  showPose();
});
document.getElementById("poseNext").addEventListener("click", () => {
  poseIdx = (poseIdx + 1) % POSE_COUNT;
  showPose();
});
const modeOverlay = document.getElementById("modeOverlay");
function showModePicker() {
  if (typeof modeStage === "function") modeStage(false);
  modeOverlay.classList.add("show");
  modeOverlay.setAttribute("aria-hidden", "false");
}
let puffSide = "left";
function applyPuffSide() {
  puffState.x = puffSide === "left" ? 24 : 76;
  puffState.scale = 1.15;
  puffState.y = 74;
  puffState.rotation = 0;
  updatePuff();
  document.getElementById("puffSideBtn").textContent = "Puff: " + (puffSide === "left" ? "Left" : "Right");
}
document.getElementById("puffSideBtn").addEventListener("click", () => {
  puffSide = puffSide === "left" ? "right" : "left";
  applyPuffSide();
});
let shootKind = "strip";
function setBoothMode(m) {
  boothMode = m;
  document.body.classList.remove("mode-puff", "mode-friend", "mode-classic");
  document.body.classList.add("mode-" + m, "mode-set");
  modeOverlay.classList.remove("show");
  modeOverlay.setAttribute("aria-hidden", "true");
  for (const it of capturedItems) URL.revokeObjectURL(it.url);
  capturedItems.length = 0;
  updateCapturedUI();
  puffEl.style.display = m === "friend" || m === "puff" ? "none" : "";
  document.body.classList.remove("pw-shoot", "pw-edit", "pw-pick");
  pwCloseWizard();
  const pairNow = String(builderState.layoutId).startsWith("P");
  if (m === "friend") {
    builderState.layoutId = shootKind === "single" ? "P4" : "P1";
    poseIdx = 0;
    showPose();
  } else if (pairNow) builderState.layoutId = "L2";
  builderState.slotToCapture = [];
  setPhotoboothMode(m !== "classic" || shootKind === "strip");
  if (m === "puff") {
    const one = shootKind === "single";
    const wideScreen = innerWidth >= 900 && matchMedia("(pointer:fine)").matches;
    pw.layoutId = one ? (wideScreen ? "L11" : "L10") : pw.layoutId === "L10" || pw.layoutId === "L7" ? "L8" : pw.layoutId;
    pw.poses = [];
    pw.flips = [];
    pw.active = 0;
    pwFillPoses();
    pwOpenWizard(one ? 2 : 1);
  }
  document.body.classList.remove("hud-hidden");
  armHud();
}

// friend mode: hide controls after 3s idle; hamburger shows them again
let hudTimer = null;
function hudPanelOpen() {
  return (
    document.getElementById("stickerPanel")?.classList.contains("open") ||
    document.getElementById("filterPanel")?.classList.contains("open") ||
    document.body.classList.contains("panel-open")
  );
}
function armHud() {
  clearTimeout(hudTimer);
  if (boothMode !== "friend") {
    document.body.classList.remove("hud-hidden");
    return;
  }
  hudTimer = setTimeout(() => {
    if (!hudPanelOpen()) document.body.classList.add("hud-hidden");
    else armHud();
  }, 3000);
}
function showHud() {
  document.body.classList.remove("hud-hidden");
  armHud();
}
document.getElementById("hudBtn").addEventListener("click", () => {
  if (document.body.classList.contains("hud-hidden")) showHud();
  else {
    document.body.classList.add("hud-hidden");
    clearTimeout(hudTimer);
  }
});
["pointerdown", "keydown"].forEach((ev) =>
  document.addEventListener(
    ev,
    () => {
      if (boothMode === "friend" && !document.body.classList.contains("hud-hidden")) armHud();
    },
    true,
  ),
);
const modeSub = document.getElementById("modeSub"),
  modeCardsEl = document.getElementById("modeCards"),
  modeBackBtn = document.getElementById("modeSubBack");
// stage A = Single photo / Photobooth strip, stage B = With Puff / With a friend / Freestyle
function modeStage(b) {
  modeSub.hidden = b;
  modeCardsEl.hidden = !b;
  modeBackBtn.hidden = !b;
  modeOverlay.querySelector("h2").textContent = b ? "Pick your style" : "Pick your photobooth";
}
modeSub.querySelectorAll(".modeCard").forEach((b) =>
  b.addEventListener("click", () => {
    shootKind = b.dataset.photobooth === "1" ? "strip" : "single";
    modeStage(true);
  }),
);
modeCardsEl
  .querySelectorAll(".modeCard")
  .forEach((b) => b.addEventListener("click", () => setBoothMode(b.dataset.mode)));
modeBackBtn.addEventListener("click", () => modeStage(false));
document.getElementById("modeBtn").addEventListener("click", showModePicker);

let builderControlsHidden = false;
function setBuilderControlsHidden(hidden) {
  builderControlsHidden = hidden;
  builderShell.classList.toggle("controlsHidden", hidden);
  builderOpenBtn.classList.toggle("hidden", !hidden);
  builderHideBtn.textContent = hidden ? "Show" : "Hide";
}
builderHideBtn.addEventListener("click", () => setBuilderControlsHidden(!builderControlsHidden));
builderOpenBtn.addEventListener("click", () => setBuilderControlsHidden(false));

const logoImgCache = new Map();
async function getLogoImage() {
  const c = FRAME_COLORS.find((x) => x.id === builderState.frameColorId) || FRAME_COLORS[1];
  const src = c.logo;
  if (logoImgCache.has(src)) return logoImgCache.get(src);
  const img = await loadImage(src);
  logoImgCache.set(src, img);
  return img;
}

function getFrameColor() {
  const c = FRAME_COLORS.find((x) => x.id === builderState.frameColorId) || FRAME_COLORS[1];
  return c.value;
}

function syncCanvasToLayout() {
  // Classic strips
  if (builderState.layoutId === "L1") {
    stripCanvas.width = 1200;
    stripCanvas.height = 400;
    return;
  }
  if (builderState.layoutId === "L2") {
    stripCanvas.width = 400;
    stripCanvas.height = 1200;
    return;
  }
  if (builderState.layoutId === "L3") {
    stripCanvas.width = 900;
    stripCanvas.height = 1350;
    return;
  }
  if (builderState.layoutId === "L4" || builderState.layoutId === "L5") {
    stripCanvas.width = 1200;
    stripCanvas.height = 400;
    return;
  }

  // Landscape 4x6
  if (builderState.layoutId === "L6" || builderState.layoutId === "L7") {
    stripCanvas.width = 1350;
    stripCanvas.height = 900;
    return;
  }

  // NEW layouts
  if (builderState.layoutId === "L8") {
    // Vertical strip (2 photos)
    stripCanvas.width = 400;
    stripCanvas.height = 1200;
    return;
  }
  if (builderState.layoutId === "L9") {
    // Horizontal strip (2 photos)
    stripCanvas.width = 1200;
    stripCanvas.height = 400;
    return;
  }
  if (builderState.layoutId === "L10") {
    // Instax Mini-ish portrait 3:4
    stripCanvas.width = 900;
    stripCanvas.height = 1200;
    return;
  }
  if (builderState.layoutId === "L12") {
    stripCanvas.width = 400;
    stripCanvas.height = 1500;
    return;
  }
  if (builderState.layoutId === "L13" || builderState.layoutId === "L14") {
    stripCanvas.width = 1350;
    stripCanvas.height = 900;
    return;
  }
  if (builderState.layoutId === "P1") {
    stripCanvas.width = 1200;
    stripCanvas.height = 1600;
    return;
  }
  if (builderState.layoutId === "P2") {
    stripCanvas.width = 1000;
    stripCanvas.height = 1500;
    return;
  }
  if (builderState.layoutId === "P3") {
    stripCanvas.width = 1200;
    stripCanvas.height = 1200;
    return;
  }
  if (builderState.layoutId === "P4") {
    stripCanvas.width = 900;
    stripCanvas.height = 1200;
    return;
  }
  if (builderState.layoutId === "L11") {
    // Square
    stripCanvas.width = 1000;
    stripCanvas.height = 1000;
    return;
  }
}

function slotsNeeded() {
  if (builderState.layoutId === "P1") return 4;
  if (builderState.layoutId === "P2") return 3;
  if (builderState.layoutId === "P3") return 2;
  if (builderState.layoutId === "P4") return 1;
  if (builderState.layoutId === "L3") return 4;
  if (builderState.layoutId === "L4" || builderState.layoutId === "L5") return 2;
  if (builderState.layoutId === "L6") return 2;
  if (builderState.layoutId === "L7") return 1;

  /* NEW */
  if (builderState.layoutId === "L8") return 2;
  if (builderState.layoutId === "L9") return 2;
  if (builderState.layoutId === "L10") return 1;
  if (builderState.layoutId === "L11") return 1;
  if (builderState.layoutId === "L12") return 4;
  if (builderState.layoutId === "L13") return 4;
  if (builderState.layoutId === "L14") return 3;

  return 3;
}

function ensureSlotMapping() {
  const n = slotsNeeded();

  const arr = builderState.slotToCapture || [];
  const next = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) next[i] = arr[i] ?? i;
  for (let i = 0; i < n; i++) {
    if (next[i] >= capturedItems.length) next[i] = -1;
  }
  builderState.slotToCapture = next;

  const tArr = builderState.slotTransforms || [];
  const tNext = new Array(n).fill(null).map((_, i) => {
    const prev = tArr[i];
    return {
      scaleMul: prev?.scaleMul ?? (boothMode === "puff" ? PW_ZOOM0 : 1),
      offsetX: prev?.offsetX ?? 0, // px in canvas-space
      offsetY: prev?.offsetY ?? 0, // px in canvas-space
    };
  });
  builderState.slotTransforms = tNext;

  activeSlot = clamp(activeSlot, 0, n - 1);
}

function renderBuilderUI() {
  frameColorRow.innerHTML = "";
  FRAME_COLORS.forEach((c) => {
    const p = document.createElement("div");
    p.className = "pill" + (builderState.frameColorId === c.id ? " active" : "");
    p.textContent = c.name;
    p.addEventListener("click", async () => {
      builderState.frameColorId = c.id;
      renderBuilderUI();
      await drawStrip({ forExport: false });
    });
    frameColorRow.appendChild(p);
  });

  layoutRow.innerHTML = "";
  LAYOUTS.filter(
    (l) =>
      (boothMode === "friend") === !!l.pair &&
      !(boothMode === "friend" && (l.id === "P4") !== (shootKind === "single")),
  ).forEach((l) => {
    const p = document.createElement("div");
    p.className = "pill" + (builderState.layoutId === l.id ? " active" : "");
    p.style.display = "inline-flex";
    p.style.alignItems = "center";
    p.style.gap = "8px";
    p.innerHTML = layoutPreviewSVG(l.id) + `<span>${l.name}</span>`;
    p.addEventListener("click", async () => {
      builderState.layoutId = l.id;
      syncCanvasToLayout();
      ensureSlotMapping();
      renderBuilderUI();
      await drawStrip({ forExport: false });
      builderStageWrap.scrollTop = 0;
    });
    layoutRow.appendChild(p);
  });

  fitModeRow.innerHTML = "";
  [
    { id: "contain", label: "Contain (keep original ratio)" },
    { id: "smart", label: "Smart (auto zoom to fill)" },
    { id: "manual", label: "Manual (pan / zoom)" },
  ].forEach((m) => {
    const p = document.createElement("div");
    p.className = "pill" + (builderState.fitMode === m.id ? " active" : "");
    p.textContent = m.label;
    p.addEventListener("click", async () => {
      builderState.fitMode = m.id;

      /* ✅ important: enable pinch/drag only in manual mode.
               If not manual, allow normal scroll on mobile over the canvas. */
      stripCanvas.style.touchAction = m.id === "manual" ? "none" : "pan-y";

      renderBuilderUI();
      await drawStrip({ forExport: false });
    });
    fitModeRow.appendChild(p);
  });

  slotRow.innerHTML = "";
  const nSlots = slotsNeeded();
  for (let i = 0; i < nSlots; i++) {
    const p = document.createElement("div");
    p.className = "pill" + (activeSlot === i ? " active" : "");
    p.textContent = `Slot ${i + 1}`;
    p.addEventListener("click", () => {
      activeSlot = i;
      renderBuilderUI();
      drawStrip({ forExport: false });
    });
    slotRow.appendChild(p);
  }

  photoPickGrid.innerHTML = "";
  capturedItems.forEach((it, idx) => {
    const cell = document.createElement("button");
    cell.className = "pickThumb";
    cell.type = "button";
    cell.style.border = "0";
    cell.style.padding = "0";
    const img = document.createElement("img");
    img.src = it.url;
    img.alt = "pick";
    cell.appendChild(img);

    cell.addEventListener("click", async () => {
      builderState.slotToCapture[activeSlot] = idx;
      const n = slotsNeeded();
      activeSlot = (activeSlot + 1) % n;
      renderBuilderUI();
      await drawStrip({ forExport: false });
    });

    photoPickGrid.appendChild(cell);
  });
  if (boothMode === "puff" && document.body.classList.contains("pw-edit")) pwRenderEditor();
}

function openBuilder() {
  if (capturedItems.length === 0) return;
  builderOverlay.classList.remove("hidden");
  builderOverlay.setAttribute("aria-hidden", "false");
  setBuilderControlsHidden(false);

  syncCanvasToLayout();
  ensureSlotMapping();

  /* ensure correct default touchAction */
  stripCanvas.style.touchAction = builderState.fitMode === "manual" ? "none" : "pan-y";

  renderBuilderUI();
  drawStrip({ forExport: false });
  builderStageWrap.scrollTop = 0;
}

function closeBuilder() {
  builderOverlay.classList.add("hidden");
  builderOverlay.setAttribute("aria-hidden", "true");
  endManualGesture();
}

function drawCover(ctx, img, rx, ry, rw, rh) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const s = Math.max(rw / iw, rh / ih);
  const dw = iw * s;
  const dh = ih * s;
  const dx = rx + (rw - dw) / 2;
  const dy = ry + (rh - dh) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function drawContain(ctx, img, rx, ry, rw, rh) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const s = Math.min(rw / iw, rh / ih);
  const dw = iw * s;
  const dh = ih * s;
  const dx = rx + (rw - dw) / 2;
  const dy = ry + (rh - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawSmart(ctx, img, rx, ry, rw, rh) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const imgAR = iw / ih;
  const slotAR = rw / rh;
  const ratio = imgAR / slotAR;
  const closeEnough = ratio > 0.82 && ratio < 1.22;
  /* Smart = auto zoom so the photo always fills the frame */
  drawCover(ctx, img, rx, ry, rw, rh);
}

function drawManual(ctx, img, rx, ry, rw, rh, tr, box = null) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  // zoom 1 = the Puff-frame area of the photo (box) fills the slot; zoom out until the whole photo covers the slot
  const bx = box || { x: 0, y: 0, w: 1, h: 1 };
  const base = Math.max(rw / (iw * bx.w), rh / (ih * bx.h));
  const coverAll = Math.max(rw / iw, rh / ih);
  const minMul = Math.min(1, coverAll / base);
  const maxMul = 3.0;
  tr.scaleMul = clamp(tr.scaleMul || 1, minMul, maxMul);
  tr.minMul = minMul;

  const s = base * tr.scaleMul;
  const drawW = iw * s,
    drawH = ih * s;
  // box centre sits on the slot centre, then the person's drag is added
  let dx = rx + rw / 2 - (bx.x + bx.w / 2) * drawW + (tr.offsetX || 0);
  let dy = ry + rh / 2 - (bx.y + bx.h / 2) * drawH + (tr.offsetY || 0);
  // the photo never leaves the slot
  const cx = clamp(dx, rx + rw - drawW, rx),
    cy = clamp(dy, ry + rh - drawH, ry);
  tr.offsetX = (tr.offsetX || 0) + (cx - dx);
  tr.offsetY = (tr.offsetY || 0) + (cy - dy);
  dx = cx;
  dy = cy;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function getLayoutSlots() {
  const W = stripCanvas.width;
  const H = stripCanvas.height;

  const minSide = Math.min(W, H);
  const outer = Math.round(minSide * 0.06);

  const topBar = Math.round(minSide * 0.16);
  const bottomBar = Math.round(minSide * 0.1);

  const gap = Math.max(6, Math.round(minSide * 0.012));

  const contentX = outer;
  const contentY = outer + topBar;
  const contentW = W - outer * 2;
  const contentH = H - outer - bottomBar - contentY;

  const topBarRect = { x: outer, y: outer, w: contentW, h: topBar };
  const botBarRect = { x: outer, y: H - outer - bottomBar, w: contentW, h: bottomBar };

  if (builderState.layoutId[0] === "P") {
    const id = builderState.layoutId;
    const refs = [],
      sl = [],
      pf = [];
    let o,
      bb,
      logoRect,
      topBar = { x: 0, y: 0, w: W, h: 0 };
    const gp = Math.max(8, Math.round(minSide * 0.014));
    if (id === "P1") {
      o = Math.round(W * 0.04);
      const tb = Math.round(H * 0.09);
      bb = Math.round(H * 0.11);
      const rows = 4,
        y0 = o + tb;
      const rowH = Math.floor((H - y0 - bb - gp * (rows - 1)) / rows);
      const colW = Math.floor((W - o * 2 - gp) / 2);
      for (let r = 0; r < rows; r++) {
        const y = y0 + r * (rowH + gp);
        refs.push({ x: o, y, w: colW, h: rowH });
        sl.push({ x: o + colW + gp, y, w: colW, h: rowH });
      }
      pf.push(
        [1, 0.17, (o + tb / 2) / H, 0.13, -10],
        [2, 0.5, (o + tb / 2 - 6) / H, 0.16, 4],
        [3, 0.83, (o + tb / 2) / H, 0.13, 10],
        [6, 0.12, 1 - bb / 2 / H, 0.13, -8],
        [7, 0.88, 1 - bb / 2 / H, 0.13, 8],
      );
    } else if (id === "P2") {
      o = Math.round(W * 0.04);
      bb = Math.round(H * 0.13);
      const rows = 3,
        y0 = o;
      const rowH = Math.floor((H - y0 - bb - gp * (rows - 1)) / rows);
      const inner = W - o * 2 - gp,
        pw = Math.floor(inner * 0.4),
        yw = inner - pw;
      for (let r = 0; r < rows; r++) {
        const y = y0 + r * (rowH + gp);
        refs.push({ x: o, y, w: pw, h: rowH });
        sl.push({ x: o + pw + gp, y, w: yw, h: rowH });
      }
      pf.push([2, 0.9, 0.045, 0.17, 12], [5, 0.11, 1 - bb / 2 / H, 0.14, -8], [9, 0.89, 1 - bb / 2 / H, 0.14, 8]);
    } else if (id === "P3") {
      o = Math.round(W * 0.04);
      bb = Math.round(H * 0.14);
      const colW = Math.floor((W - o * 2 - gp) / 2);
      const ch = H - o - bb - o;
      const half = Math.floor((ch - gp) / 2);
      for (let c = 0; c < 2; c++) {
        const x = o + c * (colW + gp);
        refs.push({ x, y: o, w: colW, h: half });
        sl.push({ x, y: o + half + gp, w: colW, h: half });
      }
      pf.push([3, 0.5, o / H + 0.01, 0.16, 0], [8, 0.1, 1 - bb / 2 / H, 0.13, -8], [11, 0.9, 1 - bb / 2 / H, 0.13, 8]);
    } else {
      o = Math.round(W * 0.045);
      bb = Math.round(H * 0.14);
      const ch = H - o - bb - o;
      const hh = Math.floor((ch - gp) / 2);
      refs.push({ x: o, y: o, w: W - o * 2, h: hh });
      sl.push({ x: o, y: o + hh + gp, w: W - o * 2, h: hh });
      const mid = (o + hh + gp / 2) / H;
      pf.push(
        [2, 0.07, mid, 0.17, -12],
        [10, 0.93, mid, 0.17, 12],
        [6, 0.12, 1 - bb / 2 / H, 0.12, -8],
        [1, 0.88, 1 - bb / 2 / H, 0.12, 8],
      );
    }
    logoRect = { x: W * 0.28, y: H - bb, w: W * 0.44, h: bb - o * 0.6 };
    return {
      topBar,
      botBar: { x: o, y: H - bb, w: W - o * 2, h: bb },
      logoRect,
      refs,
      slots: sl,
      puffs: []
        .concat(pf.length ? [] : [])
        .map(([sid, fx, fy, fs, rot]) => ({ id: sid, cx: fx * W, cy: fy * H, size: fs * minSide * 1.0, rot })),
    };
  }

  if (builderState.layoutId === "L1") {
    const slotW = Math.floor((contentW - gap * 2) / 3);
    const slotH = contentH;
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: slotW, h: slotH },
        { x: contentX + slotW + gap, y: contentY, w: slotW, h: slotH },
        { x: contentX + (slotW + gap) * 2, y: contentY, w: slotW, h: slotH },
      ],
    };
  }

  if (builderState.layoutId === "L2") {
    const slotH = Math.floor((contentH - gap * 2) / 3);
    const slotW = contentW;
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: slotW, h: slotH },
        { x: contentX, y: contentY + slotH + gap, w: slotW, h: slotH },
        { x: contentX, y: contentY + (slotH + gap) * 2, w: slotW, h: slotH },
      ],
    };
  }

  if (builderState.layoutId === "L3") {
    const slotW = Math.floor((contentW - gap) / 2);
    const slotH = Math.floor((contentH - gap) / 2);
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: slotW, h: slotH },
        { x: contentX + slotW + gap, y: contentY, w: slotW, h: slotH },
        { x: contentX, y: contentY + slotH + gap, w: slotW, h: slotH },
        { x: contentX + slotW + gap, y: contentY + slotH + gap, w: slotW, h: slotH },
      ],
    };
  }

  if (builderState.layoutId === "L4") {
    const barW = Math.floor(contentW * 0.22);
    const photosW = contentW - barW - gap;
    const slotW = Math.floor((photosW - gap) / 2);
    const slotH = contentH;
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX + barW + gap, y: contentY, w: slotW, h: slotH },
        { x: contentX + barW + gap + slotW + gap, y: contentY, w: slotW, h: slotH },
      ],
    };
  }

  if (builderState.layoutId === "L5") {
    const barW = Math.floor(contentW * 0.24);
    const slotW = Math.floor((contentW - barW - gap * 2) / 2);
    const slotH = contentH;
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: slotW, h: slotH },
        { x: contentX + slotW + gap + barW + gap, y: contentY, w: slotW, h: slotH },
      ],
    };
  }

  if (builderState.layoutId === "L6") {
    const rightW = Math.floor(contentW * 0.4);
    const leftW = contentW - rightW - gap;
    const slotH = Math.floor((contentH - gap) / 2);
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: leftW, h: slotH },
        { x: contentX, y: contentY + slotH + gap, w: leftW, h: slotH },
      ],
    };
  }

  if (builderState.layoutId === "L7") {
    const inset = Math.round(minSide * 0.04);
    const slotX = contentX + inset;
    const slotY = contentY + inset;
    const slotW = contentW - inset * 2;
    const slotH = contentH - inset * 2;
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [{ x: slotX, y: slotY, w: slotW, h: slotH }],
    };
  }

  /* =========================
           L8 — Vertical 2 Photo Strip
        ========================= */
  if (builderState.layoutId === "L8") {
    const gap2 = Math.floor(minSide * 0.04);
    const slotH = Math.floor((contentH - gap2) / 2);

    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: contentW, h: slotH },
        { x: contentX, y: contentY + slotH + gap2, w: contentW, h: slotH },
      ],
    };
  }

  /* =========================
           L9 — Horizontal 2 Photo
        ========================= */
  if (builderState.layoutId === "L9") {
    const gap2 = Math.floor(minSide * 0.04);
    const slotW = Math.floor((contentW - gap2) / 2);

    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        { x: contentX, y: contentY, w: slotW, h: contentH },
        { x: contentX + slotW + gap2, y: contentY, w: slotW, h: contentH },
      ],
    };
  }

  /* =========================
           L10 — Instax Mini (3:4)
           (kept inside content area; height clamped if needed)
        ========================= */
  if (builderState.layoutId === "L10") {
    const inset2 = Math.round(minSide * 0.08);
    let slotX = contentX + inset2;
    let slotY = contentY + inset2;
    let slotW = contentW - inset2 * 2;

    // target 3:4 portrait
    let slotH = Math.floor(slotW * (4 / 3));

    // If too tall, clamp by height and recompute width to preserve ratio
    const maxH = contentH - inset2 * 2;
    if (slotH > maxH) {
      slotH = maxH;
      slotW = Math.floor(slotH * (3 / 4));
      slotX = contentX + Math.floor((contentW - slotW) / 2);
    }

    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [{ x: slotX, y: slotY, w: slotW, h: slotH }],
    };
  }

  /* =========================
           L11 — Instax Square (1:1)
        ========================= */
  if (builderState.layoutId === "L11") {
    const inset2 = Math.round(minSide * 0.08);
    const side = Math.max(10, Math.min(contentW, contentH) - inset2 * 2);

    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [
        {
          x: contentX + Math.floor((contentW - side) / 2),
          y: contentY + Math.floor((contentH - side) / 2),
          w: side,
          h: side,
        },
      ],
    };
  }

  /* L12 - 4 vertical strip, logo on top */
  if (builderState.layoutId === "L12") {
    const g4 = Math.max(6, Math.round(minSide * 0.02));
    const sh = Math.floor((contentH - g4 * 3) / 4);
    return {
      topBar: topBarRect,
      botBar: botBarRect,
      slots: [0, 1, 2, 3].map((i) => ({ x: contentX, y: contentY + (sh + g4) * i, w: contentW, h: sh })),
    };
  }

  /* L13 / L14 - logo sits in the empty cell */
  if (builderState.layoutId === "L13" || builderState.layoutId === "L14") {
    const cw = W - outer * 2;
    const ch = H - outer * 2;
    const nobar = { x: outer, y: outer, w: cw, h: 0 };
    if (builderState.layoutId === "L13") {
      const sh = Math.round(ch * 0.28);
      const bh = ch - sh - gap;
      const bw = Math.round(cw * 0.64);
      const smW = Math.floor((cw - gap * 2) / 3);
      const y2 = outer + bh + gap;
      return {
        topBar: nobar,
        botBar: nobar,
        logoRect: { x: outer + bw + gap, y: outer, w: cw - bw - gap, h: bh },
        slots: [
          { x: outer, y: outer, w: bw, h: bh },
          { x: outer, y: y2, w: smW, h: sh },
          { x: outer + smW + gap, y: y2, w: smW, h: sh },
          { x: outer + (smW + gap) * 2, y: y2, w: smW, h: sh },
        ],
      };
    }
    const sw = Math.floor((cw - gap) / 2);
    const sh2 = Math.floor((ch - gap) / 2);
    const y2 = outer + sh2 + gap;
    return {
      topBar: nobar,
      botBar: nobar,
      logoRect: { x: outer + sw + gap, y: y2, w: sw, h: sh2 },
      slots: [
        { x: outer, y: outer, w: sw, h: sh2 },
        { x: outer + sw + gap, y: outer, w: sw, h: sh2 },
        { x: outer, y: y2, w: sw, h: sh2 },
      ],
    };
  }

  return { topBar: topBarRect, botBar: botBarRect, slots: [] };
}

async function drawStrip({ forExport } = { forExport: false }) {
  ensureSlotMapping();

  const selectedIdxs = builderState.slotToCapture.slice();
  const imgs = await Promise.all(
    selectedIdxs.map((ci) => (ci >= 0 ? loadImage(capturedItems[ci]?.url || "") : Promise.resolve(null))),
  );

  const frameColor = getFrameColor();
  const layout = getLayoutSlots();

  stripCtx.clearRect(0, 0, stripCanvas.width, stripCanvas.height);
  stripCtx.fillStyle = frameColor;
  stripCtx.fillRect(0, 0, stripCanvas.width, stripCanvas.height);

  for (let i = 0; i < layout.slots.length; i++) {
    const slot = layout.slots[i];
    const img = imgs[i];

    stripCtx.fillStyle = frameColor;
    stripCtx.fillRect(slot.x, slot.y, slot.w, slot.h);

    if (img) {
      const mode = builderState.fitMode || "smart";
      if (mode === "contain") drawContain(stripCtx, img, slot.x, slot.y, slot.w, slot.h);
      else if (mode === "cover") drawCover(stripCtx, img, slot.x, slot.y, slot.w, slot.h);
      else if (mode === "manual")
        drawManual(stripCtx, img, slot.x, slot.y, slot.w, slot.h, builderState.slotTransforms[i], capturedItems[selectedIdxs[i]]?.box || null);
      else drawSmart(stripCtx, img, slot.x, slot.y, slot.w, slot.h);
    }
  }

  if (document.body.classList.contains("pw-edit")) {
    const zr = document.getElementById("pwZoom"),
      m = builderState.slotTransforms[activeSlot]?.minMul;
    if (zr && m) zr.min = m.toFixed(2);
  }
  if (boothMode === "puff" && pw.poses.length) {
    for (let i = 0; i < layout.slots.length; i++) {
      const sl = layout.slots[i],
        cit = capturedItems[selectedIdxs[i]],
        pi = cit && cit.ppose != null ? cit.ppose : pw.poses[i];
      if (pi == null) continue;
      const pim = pwImg(pi);
      if (!(pim.complete && pim.naturalWidth)) {
        await new Promise((r) => {
          pim.onload = r;
          pim.onerror = r;
        });
      }
      if (!pim.naturalWidth) continue;
      const b = pwPuffBox(sl.w, sl.h, pi);
      stripCtx.save();
      stripCtx.beginPath();
      stripCtx.rect(sl.x, sl.y, sl.w, sl.h);
      stripCtx.clip();
      if (cit && cit.ppose != null ? cit.pflip : pwIsFlipped(i)) {
        stripCtx.translate(sl.x + b.x + b.w, sl.y + b.y);
        stripCtx.scale(-1, 1);
        stripCtx.drawImage(pim, 0, 0, b.w, b.h);
      } else stripCtx.drawImage(pim, sl.x + b.x, sl.y + b.y, b.w, b.h);
      stripCtx.restore();
    }
  }

  if (layout.refs) {
    for (let i = 0; i < layout.refs.length; i++) {
      const it = capturedItems[selectedIdxs[i]];
      const pi = it && it.pose >= 0 ? it.pose : i;
      const pim = POSE_IMGS[pi % POSE_COUNT];
      const r = layout.refs[i];
      stripCtx.fillStyle = frameColor;
      stripCtx.fillRect(r.x, r.y, r.w, r.h);
      if (pim && pim.complete && pim.naturalWidth) drawCover(stripCtx, pim, r.x, r.y, r.w, r.h);
    }
  }

  if (boothMode === "puff" && layout.slots.length) {
    /* date line in the bottom margin, like a real photobooth strip */
    const W = stripCanvas.width,
      H = stripCanvas.height;
    const lowest = Math.max(...layout.slots.map((s) => s.y + s.h));
    const free = H - lowest;
    const hex = (frameColor || "#000").replace("#", "");
    const lum =
      (0.299 * parseInt(hex.slice(0, 2), 16) + 0.587 * parseInt(hex.slice(2, 4), 16) + 0.114 * parseInt(hex.slice(4, 6), 16)) /
      255;
    const fs = Math.min(free * 0.32, W * 0.034);
    if (free > 28 && fs >= 9) {
      const d = new Date(),
        p2 = (x) => String(x).padStart(2, "0");
      stripCtx.save();
      stripCtx.fillStyle = lum > 0.6 ? "#060d3d" : "#ffffff";
      stripCtx.globalAlpha = 0.9;
      stripCtx.textAlign = "center";
      stripCtx.textBaseline = "middle";
      stripCtx.font = `700 ${fs}px "Charlevoix Pro", system-ui, sans-serif`;
      stripCtx.fillText(`PUFF DRAGON · ${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`, W / 2, lowest + free / 2);
      stripCtx.restore();
    }
  }
  const logoImg = await getLogoImage();
  if (logoImg) {
    const top = layout.logoRect || layout.topBar;
    const maxW = top.w * (layout.logoRect ? 0.5 : 0.36);
    const maxH = top.h * (layout.logoRect ? 0.55 : 0.6);

    const iw = logoImg.naturalWidth || logoImg.width;
    const ih = logoImg.naturalHeight || logoImg.height;
    if (iw && ih) {
      const s = Math.min(maxW / iw, maxH / ih);
      const w = iw * s;
      const h = ih * s;
      const x = top.x + (top.w - w) / 2;
      const y = top.y + (top.h - h) / 2;
      stripCtx.drawImage(logoImg, x, y, w, h);
    }
  }
  if (layout.puffs) {
    for (const pu of layout.puffs) {
      try {
        const si = await loadImage(`../../shared/img/st${pu.id}.webp`);
        if (!si) continue;
        const iw = si.naturalWidth || si.width,
          ih = si.naturalHeight || si.height;
        if (!iw || !ih) continue;
        const k = pu.size / Math.max(iw, ih);
        stripCtx.save();
        stripCtx.translate(pu.cx, pu.cy);
        stripCtx.rotate((pu.rot * Math.PI) / 180);
        stripCtx.drawImage(si, (-iw * k) / 2, (-ih * k) / 2, iw * k, ih * k);
        stripCtx.restore();
      } catch (_) {}
    }
  }
}

exportStripBtn.addEventListener("click", async () => {
  await drawStrip({ forExport: true });

  stripCanvas.toBlob(
    (blob) => {
      if (!blob) {
        pbToast("Export failed. Try again.");
        return;
      }
      showResult(blob);
    },
    "image/jpeg",
    0.92,
  );
});

// =========================
// ✅ MANUAL MODE INTERACTION ON CANVAS (tap slot + pan/zoom inside)
// =========================
const manualPointers = new Map();
let manualDragStart = null;
let manualGestureStart = null;

function canvasPointFromClient(clientX, clientY) {
  const rect = stripCanvas.getBoundingClientRect();
  const xN = (clientX - rect.left) / Math.max(1, rect.width);
  const yN = (clientY - rect.top) / Math.max(1, rect.height);
  return {
    x: clamp(xN, 0, 1) * stripCanvas.width,
    y: clamp(yN, 0, 1) * stripCanvas.height,
  };
}

function hitTestSlot(canvasPt) {
  const layout = getLayoutSlots();
  for (let i = 0; i < layout.slots.length; i++) {
    const s = layout.slots[i];
    if (canvasPt.x >= s.x && canvasPt.x <= s.x + s.w && canvasPt.y >= s.y && canvasPt.y <= s.y + s.h) return i;
  }
  return -1;
}

function endManualGesture() {
  manualPointers.clear();
  manualDragStart = null;
  manualGestureStart = null;
}

stripCanvas.addEventListener("pointerdown", async (e) => {
  if (builderOverlay.classList.contains("hidden")) return;
  if (builderState.fitMode !== "manual") return;

  // Only handle direct manipulation when manual
  e.preventDefault();
  stripCanvas.setPointerCapture?.(e.pointerId);

  manualPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  const pt = canvasPointFromClient(e.clientX, e.clientY);
  const slotIdx = hitTestSlot(pt);

  // If tap inside a slot: activate it
  if (slotIdx >= 0) {
    activeSlot = slotIdx;
    renderBuilderUI();
  }

  ensureSlotMapping();

  if (manualPointers.size === 1) {
    manualGestureStart = null;
    manualDragStart = {
      slot: activeSlot,
      startClientX: e.clientX,
      startClientY: e.clientY,
      baseOffX: builderState.slotTransforms[activeSlot]?.offsetX || 0,
      baseOffY: builderState.slotTransforms[activeSlot]?.offsetY || 0,
    };
  } else if (manualPointers.size === 2) {
    const pts = Array.from(manualPointers.values());
    const a = pts[0],
      b = pts[1];
    manualDragStart = null;
    manualGestureStart = {
      slot: activeSlot,
      dist: dist(a, b),
      baseScaleMul: builderState.slotTransforms[activeSlot]?.scaleMul || 1,
    };
  }

  await drawStrip({ forExport: false });
});

stripCanvas.addEventListener("pointermove", async (e) => {
  if (!manualPointers.has(e.pointerId)) return;
  if (builderState.fitMode !== "manual") return;

  e.preventDefault();
  manualPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  ensureSlotMapping();

  if (manualPointers.size === 1 && manualDragStart) {
    const slot = manualDragStart.slot;
    const tr = builderState.slotTransforms[slot];
    if (!tr) return;

    // Convert screen movement into canvas px movement (respect canvas CSS scale)
    const rect = stripCanvas.getBoundingClientRect();
    const dxClient = e.clientX - manualDragStart.startClientX;
    const dyClient = e.clientY - manualDragStart.startClientY;

    const dxCanvas = (dxClient / Math.max(1, rect.width)) * stripCanvas.width;
    const dyCanvas = (dyClient / Math.max(1, rect.height)) * stripCanvas.height;

    tr.offsetX = manualDragStart.baseOffX + dxCanvas;
    tr.offsetY = manualDragStart.baseOffY + dyCanvas;

    await drawStrip({ forExport: false });
  }

  if (manualPointers.size === 2 && manualGestureStart) {
    const slot = manualGestureStart.slot;
    const tr = builderState.slotTransforms[slot];
    if (!tr) return;

    const pts = Array.from(manualPointers.values());
    const a = pts[0],
      b = pts[1];
    const newD = dist(a, b);
    const s = newD / Math.max(10, manualGestureStart.dist);

    tr.scaleMul = manualGestureStart.baseScaleMul * s;

    await drawStrip({ forExport: false });
  }
});

stripCanvas.addEventListener("pointerup", () => {
  endManualGesture();
});
stripCanvas.addEventListener("pointercancel", () => {
  endManualGesture();
});

// Also support wheel zoom on desktop in manual mode
stripCanvas.addEventListener(
  "wheel",
  async (e) => {
    if (builderOverlay.classList.contains("hidden")) return;
    if (builderState.fitMode !== "manual") return;
    e.preventDefault();

    ensureSlotMapping();
    const tr = builderState.slotTransforms[activeSlot];
    if (!tr) return;

    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    tr.scaleMul = (tr.scaleMul || 1) * factor;

    await drawStrip({ forExport: false });
  },
  { passive: false },
);

setPhotoboothMode(false);
applyCameraFilterPreview();

// =========================================================
// PHOTO WITH PUFF (mode 1): layout -> Puff poses -> shoot -> zoom + frame colour
// =========================================================
const PW_META = [
  [727, 756, ""],
  [760, 753, ""],
  [654, 756, "L"],
  [680, 756, "R"],
  [670, 756, ""],
  [730, 756, ""],
  [632, 756, ""],
  [687, 756, ""],
  [612, 756, "L"],
  [677, 756, ""],
  [675, 756, ""],
  [715, 756, ""],
  [685, 756, "L"],
  [638, 756, "R"],
  [720, 756, ""],
  [706, 756, ""],
  [668, 756, ""],
  [730, 756, ""],
  [760, 702, ""],
  [696, 756, ""],
  [760, 749, ""],
  [675, 756, ""],
  [717, 756, ""],
  [760, 751, ""],
  [760, 721, ""],
  [674, 756, ""],
  [729, 756, ""],
  [672, 756, ""],
  [760, 747, ""],
]; // [w,h,cut edge] per pose (cut edge = image touches that side)
const PW_LAYOUTS = [
  { id: "L10", name: "1 cut" },
  { id: "L1", name: "3 horizontal" },
  { id: "L2", name: "3 vertical" },
  { id: "L3", name: "4 grid" },
  { id: "L4", name: "2 horiz · left bar" },
  { id: "L5", name: "2 horiz · centre bar" },
  { id: "L6", name: "2 stacked + bar" },
  { id: "L7", name: "1 photo 4x6" },
  { id: "L8", name: "2 vertical" },
  { id: "L9", name: "2 horizontal" },
  { id: "L11", name: "Square 1:1" },
  { id: "L12", name: "4 vertical · logo" },
  { id: "L13", name: "1 big + 3 small" },
  { id: "L14", name: "3 photos · logo" },
];
const pw = {
  xposes: [],
  extra: 0,
  pickMap: null,
  pick: [],
  layoutId: "L10",
  side: "left",
  poses: [],
  flips: [],
  step: 1,
  active: 0,
  cur: 0,
  retake: -1,
  busy: false,
  aspects: [],
  // Puff size: phones get a smaller Puff by default so there is room to pose next to it
  size: matchMedia("(pointer:coarse)").matches || innerWidth < 700 ? 1 : 1,
};
/* start the editor zoomed OUT: you look smaller next to Puff, like a real photobooth */
const PW_ZOOM0 = 0.78;
const PW_SIZES = [
  ["S", 0.55],
  ["M", 0.75],
  ["L", 1],
];
function pwSizeLabel() {
  let best = 0;
  PW_SIZES.forEach((s, i) => {
    if (Math.abs(s[1] - pw.size) < Math.abs(PW_SIZES[best][1] - pw.size)) best = i;
  });
  return best;
}
function pwCycleSize() {
  pw.size = PW_SIZES[(pwSizeLabel() + 1) % PW_SIZES.length][1];
  document.querySelectorAll(".pwSizeBtn").forEach((b) => (b.textContent = "Puff size: " + PW_SIZES[pwSizeLabel()][0]));
}
const pwImgs = new Map();
function pwSrc(i) {
  return `../../shared/img/puff/pw${String(i + 1).padStart(2, "0")}.webp`;
}
function pwImg(i) {
  if (!pwImgs.has(i)) {
    const im = new Image();
    im.src = pwSrc(i);
    pwImgs.set(i, im);
  }
  return pwImgs.get(i);
}
function pwFlipCalc(poseIdx, userFlip) {
  const m = PW_META[poseIdx] || ["", "", ""];
  const base = m[2] === "L" ? pw.side === "right" : m[2] === "R" ? pw.side === "left" : false;
  return base !== !!userFlip;
}
function pwIsFlipped(slot) {
  if (pw.poses[slot] == null) return false;
  return pwFlipCalc(pw.poses[slot], pw.flips[slot]);
}
/* shots: the first n follow the chosen poses, extra shots get spare poses */
function pwShot(k) {
  const n = pw.poses.length;
  if (k < n) return { pose: pw.poses[k], flip: pwIsFlipped(k) };
  const p = pw.xposes[k - n];
  return { pose: p, flip: p == null ? false : pwFlipCalc(p, false) };
}
function pwExtraCount() {
  const n = pw.poses.length,
    a = pw.aspects || [];
  if (/^P/.test(pw.layoutId) || !n) return 0;
  return a.every((x) => Math.abs(x - a[0]) < 0.02) ? 2 : 0;
}
// one rule for preview, thumbnails and export: where Puff sits inside a slot of size sw x sh
function pwPuffBox(sw, sh, poseIdx) {
  const m = PW_META[poseIdx];
  const asp = m[0] / m[1];
  /* landscape-ish cut (Photoism style, ~5:4): Puff is big and stands left of
     centre so the two of you sit together in the middle of the picture */
  const wide = sw / sh > 0.7;
  let h = sh * (wide ? 0.84 : 0.74) * pw.size,
    w = h * asp;
  const maxW = sw * (wide ? 0.46 : 0.62) * pw.size;
  if (w > maxW) {
    w = maxW;
    h = w / asp;
  }
  const off = wide && !m[2] ? Math.max(0, sw * 0.3 - w / 2) : 0;
  return { w, h, x: pw.side === "left" ? off : sw - w - off, y: sh - h };
}
function pwSlotRects(layoutId) {
  const keep = builderState.layoutId;
  builderState.layoutId = layoutId;
  syncCanvasToLayout();
  const L = getLayoutSlots();
  const out = {
    w: stripCanvas.width,
    h: stripCanvas.height,
    slots: L.slots.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h })),
  };
  builderState.layoutId = keep;
  return out;
}
function pwSlotAspects(layoutId) {
  return pwSlotRects(layoutId).slots.map((s) => s.w / s.h);
}
function pwN() {
  const k = builderState.layoutId;
  builderState.layoutId = pw.layoutId;
  const n = slotsNeeded();
  builderState.layoutId = k;
  return n;
}
function pwRandom() {
  pwFillPoses();
  const pool = PW_META.map((_, i) => i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  pw.poses = pw.poses.map((_, i) => pool[i % pool.length]);
  pw.flips = [];
  pw.active = 0;
  pwRenderWizard();
}
function pwRandomBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pwChip rnd";
  b.textContent = "Random Puffs";
  b.addEventListener("click", pwRandom);
  return b;
}
function pwFillPoses() {
  const n = pwN();
  const next = [];
  for (let i = 0; i < n; i++) next[i] = pw.poses[i] ?? null;
  pw.poses = next;
  pw.flips = pw.flips.slice(0, n);
  pw.aspects = pwSlotAspects(pw.layoutId);
  pw.active = Math.min(pw.active, n - 1);
}

// mini frame with Puff in every cut (used in the wizard to fill the screen and show the result)
function pwFrameEl(maxW, maxH, clickable) {
  pwFillPoses();
  const R = pwSlotRects(pw.layoutId);
  const k = Math.min(maxW / R.w, maxH / R.h);
  const el = document.createElement("div");
  el.className = "pwFrame";
  el.style.cssText = `position:relative;width:${R.w * k}px;height:${R.h * k}px;background:#060d3d;border-radius:6px;box-shadow:6px 6px 0 rgba(6,13,61,.55);flex:none`;
  R.slots.forEach((sl, i) => {
    const c = document.createElement(clickable ? "button" : "div");
    if (clickable) c.type = "button";
    c.style.cssText = `position:absolute;left:${sl.x * k}px;top:${sl.y * k}px;width:${sl.w * k}px;height:${sl.h * k}px;background:#fff;overflow:hidden;padding:0;border:0;${clickable && pw.active === i ? "outline:4px solid #fff100;outline-offset:-4px;z-index:2;" : ""}`;
    if (pw.poses[i] != null) {
      const b = pwPuffBox(sl.w * k, sl.h * k, pw.poses[i]);
      const im = document.createElement("img");
      im.src = pwSrc(pw.poses[i]);
      im.alt = "";
      im.style.cssText =
        `position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;` +
        (pwIsFlipped(i) ? "transform:scaleX(-1)" : "");
      c.appendChild(im);
    }
    const you = document.createElement("span");
    you.textContent = "you";
    you.style.cssText = `position:absolute;${pw.side === "left" ? "right" : "left"}:0;bottom:6%;width:${100 - 66}%;text-align:center;font:700 ${Math.max(10, sl.w * k * 0.09)}px "Charlevoix Pro",system-ui,sans-serif;color:rgba(6,13,61,.35)`;
    c.appendChild(you);
    if (clickable)
      c.addEventListener("click", () => {
        pw.active = i;
        pwRenderWizard();
      });
    el.appendChild(c);
  });
  return el;
}
const pwWizard = document.getElementById("pwWizard");
const pwBody = document.getElementById("pwBody");
function pwOpenWizard(step) {
  pw.step = step || 1;
  document.body.classList.remove("pw-shoot", "pw-edit", "pw-pick");
  closeBuilder();
  pwWizard.classList.add("show");
  pwWizard.setAttribute("aria-hidden", "false");
  pwRenderWizard();
}
function pwCloseWizard() {
  pwWizard.classList.remove("show");
  pwWizard.setAttribute("aria-hidden", "true");
}
function pwThumbBox(host, slot, wpx) {
  const a = pw.aspects[slot] || 1;
  host.style.width = wpx + "px";
  host.style.height = Math.round(wpx / a) + "px";
  if (pw.poses[slot] == null) return;
  const b = pwPuffBox(wpx, wpx / a, pw.poses[slot]);
  const im = document.createElement("img");
  im.src = pwSrc(pw.poses[slot]);
  im.alt = "";
  im.style.cssText =
    `left:${b.x}px;width:${b.w}px;height:${b.h}px;` + (pwIsFlipped(slot) ? "transform:scaleX(-1)" : "");
  host.appendChild(im);
}
function pwRenderWizard() {
  document.getElementById("pwSteps").style.display = shootKind === "single" ? "none" : "";
  const steps = document.querySelectorAll("#pwSteps i");
  steps.forEach((el, i) => el.classList.toggle("on", i < pw.step));
  const back = document.getElementById("pwBack"),
    next = document.getElementById("pwNext");
  pwBody.innerHTML = "";
  if (pw.step === 1) {
    document.getElementById("pwTitle").textContent = "Choose your layout";
    back.textContent = "Mode";
    next.textContent = "Next";
    const g = document.createElement("div");
    g.id = "pwLayouts";
    /* no flat cuts: keep portrait / near-square ones (<= 4:3) like Photoism */
    PW_LAYOUTS.filter((l) => l.id !== "L10" && (Math.max(...pwSlotAspects(l.id)) <= 1.35 || l.id === pw.layoutId)).forEach((l, ix) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pwLay" + (pw.layoutId === l.id ? " sel" : "");
      const pv = document.createElement("div");
      pv.className = "pv";
      {
        const [lw, lh, ls] = LAYOUT_PREVIEW[l.id];
        const k = (innerWidth >= 900 ? 120 : 60) / Math.max(lw, lh);
        pv.innerHTML =
          `<svg width="${Math.round(lw * k)}" height="${Math.round(lh * k)}" viewBox="0 0 ${lw} ${lh}"><rect width="${lw}" height="${lh}" rx="1" fill="#060d3d"/>` +
          ls
            .map(([x, y, rw, rh]) => `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" rx="0.6" fill="#fff100"/>`)
            .join("") +
          `</svg>`;
      }
      b.appendChild(pv);
      const t = document.createElement("span");
      t.textContent = (l.id === "L10" ? "" : ix + 1 + " · ") + l.name;
      t.style.cssText = "font-size:13px;line-height:1.1;text-align:center";
      b.appendChild(t);
      b.addEventListener("click", () => {
        pw.layoutId = l.id;
        pw.poses = [];
        pw.flips = [];
        pw.active = 0;
        pwFillPoses();
        pwRenderWizard();
      });
      g.appendChild(b);
    });
    pwFillPoses();
    const wrap = document.createElement("div");
    wrap.id = "pwSplit";
    const pvWrap = document.createElement("div");
    pvWrap.id = "pwPrev";
    const wide = innerWidth >= 900;
    pvWrap.style.flexDirection = "column";
    pvWrap.style.gap = "12px";
    pvWrap.appendChild(
      pwFrameEl(
        wide ? Math.min(420, innerWidth * 0.3) : Math.min(innerWidth * 0.5, 230),
        wide ? innerHeight - 320 : Math.max(150, innerHeight - 520),
        false,
      ),
    );
    wrap.appendChild(g);
    wrap.appendChild(pvWrap);
    pwBody.appendChild(wrap);
  } else {
    pwFillPoses();
    document.getElementById("pwTitle").textContent = "Pick Puff's poses";
    back.textContent = shootKind === "single" ? "Mode" : "Back";
    next.textContent = "Start shooting";
    const side = document.createElement("div");
    side.id = "pwSide";
    side.innerHTML = "Puff on";
    ["left", "right"].forEach((sd) => {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "pwChip" + (pw.side === sd ? " on" : "");
      c.textContent = sd === "left" ? "Left" : "Right";
      c.addEventListener("click", () => {
        pw.side = sd;
        pwRenderWizard();
      });
      side.appendChild(c);
    });
    const fl = document.createElement("button");
    fl.type = "button";
    fl.className = "pwChip";
    fl.textContent = "Flip Puff";
    fl.addEventListener("click", () => {
      pw.flips[pw.active] = !pw.flips[pw.active];
      pwRenderWizard();
    });
    side.appendChild(fl);
    const sz = document.createElement("button");
    sz.type = "button";
    sz.className = "pwChip pwSizeBtn";
    sz.textContent = "Puff size: " + PW_SIZES[pwSizeLabel()][0];
    sz.addEventListener("click", () => {
      pwCycleSize();
      pwRenderWizard();
    });
    side.appendChild(sz);
    side.appendChild(pwRandomBtn());
    const wide = innerWidth >= 900;
    const n = pw.poses.length;
    const left = document.createElement("div");
    left.id = "pwLeft";
    left.appendChild(side);
    if (wide) {
      const fr = document.createElement("div");
      fr.id = "pwPrev";
      fr.appendChild(pwFrameEl(Math.min(380, innerWidth * 0.28), innerHeight - 330, true));
      left.appendChild(fr);
    } else {
      const cuts = document.createElement("div");
      cuts.id = "pwCuts";
      for (let i = 0; i < n; i++) {
        const c = document.createElement("button");
        c.type = "button";
        c.className = "pwCut" + (pw.active === i ? " on" : "");
        pwThumbBox(c, i, n >= 4 ? 52 : 70);
        c.style.boxSizing = "border-box";
        const lb = document.createElement("b");
        lb.textContent = String(i + 1);
        c.appendChild(lb);
        c.addEventListener("click", () => {
          pw.active = i;
          pwRenderWizard();
        });
        cuts.appendChild(c);
      }
      left.appendChild(cuts);
    }
    const grid = document.createElement("div");
    grid.id = "pwPoseGrid";
    PW_META.forEach((m, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pwPose" + (pw.poses[pw.active] === i ? " on" : "");
      const im = document.createElement("img");
      im.src = pwSrc(i);
      im.alt = "";
      im.loading = "lazy";
      b.appendChild(im);
      b.addEventListener("click", () => {
        pw.poses[pw.active] = i;
        pw.flips[pw.active] = false;
        if (pw.active < n - 1) pw.active++;
        pwRenderWizard();
      });
      grid.appendChild(b);
    });
    const wrap = document.createElement("div");
    wrap.id = "pwSplit";
    wrap.className = "s2";
    wrap.appendChild(left);
    wrap.appendChild(grid);
    pwBody.appendChild(wrap);
  }
}
document.getElementById("pwBack").addEventListener("click", () => {
  if (pw.step === 2 && shootKind !== "single") {
    pw.step = 1;
    pwRenderWizard();
  } else {
    pwCloseWizard();
    showModePicker();
  }
});
document.getElementById("pwNext").addEventListener("click", () => {
  if (pw.step === 1) {
    pwFillPoses();
    pw.step = 2;
    pwRenderWizard();
  } else pwStartShoot();
});

// ---------- shooting ----------
const pwVF = document.getElementById("pwVF");
const pwPuffOv = document.getElementById("pwPuffOv");
function pwStartShoot() {
  pwCloseWizard();
  for (const it of capturedItems) URL.revokeObjectURL(it.url);
  capturedItems.length = 0;
  pw.cur = 0;
  pw.retake = -1;
  pw.pickMap = null;
  pw.extra = pwExtraCount();
  pw.xposes = [];
  {
    const used = new Set(pw.poses),
      pool = PW_META.map((_, i) => i).filter((i) => !used.has(i));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < pw.extra; i++) pw.xposes.push(pool[i % pool.length]);
  }
  builderState.layoutId = pw.layoutId;
  builderState.fitMode = "manual";
  builderState.slotToCapture = [];
  builderState.slotTransforms = [];
  document.body.classList.add("pw-shoot");
  document.body.classList.remove("pw-edit");
  pwUpdateShoot();
  pwEnsureCamera();
}
function pwUpdateShoot() {
  document.querySelectorAll(".pwSizeBtn").forEach((b) => (b.textContent = "Puff size: " + PW_SIZES[pwSizeLabel()][0]));
  const n = pw.poses.length,
    T = n + (pw.extra || 0);
  document.getElementById("pwCutLbl").textContent =
    `Shot ${Math.min(pw.cur + 1, T)} / ${T}` + (pw.retake >= 0 ? " · retake" : "");
  pwLayoutVF();
}
function pwLayoutVF() {
  if (!document.body.classList.contains("pw-shoot")) return;
  const i = Math.min(pw.cur, pw.poses.length + (pw.extra || 0) - 1);
  const a = pw.aspects[Math.min(i, pw.poses.length - 1)] || 0.75;
  const sh = pwShot(i);
  const topPad = 56,
    botPad = 168,
    side = 14;
  // desktop: keep the guide smaller than the camera view - the space around it is captured too and can be zoomed out to later
  const roomy = innerWidth >= 900 && matchMedia("(pointer:fine)").matches ? 0.94 : 1;
  const aw = (innerWidth - side * 2) * roomy,
    ah = (innerHeight - topPad - botPad) * roomy;
  let w = aw,
    h = w / a;
  if (h > ah) {
    h = ah;
    w = h * a;
  }
  pwVF.style.width = w + "px";
  pwVF.style.height = h + "px";
  pwVF.style.left = (innerWidth - w) / 2 + "px";
  pwVF.style.top = topPad + ((innerHeight - topPad - botPad) - h) / 2 + "px";
  if (sh.pose == null) {
    pwPuffOv.removeAttribute("src");
    pwPuffOv.style.display = "none";
    return;
  }
  pwPuffOv.style.display = "";
  const b = pwPuffBox(w, h, sh.pose);
  pwPuffOv.src = pwSrc(sh.pose);
  pwPuffOv.style.cssText =
    `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;` + (sh.flip ? "transform:scaleX(-1)" : "");
}
addEventListener("resize", pwLayoutVF);
document.getElementById("pwPoses").addEventListener("click", () => pwOpenWizard(2));
document.getElementById("pwShootSize").addEventListener("click", () => {
  pwCycleSize();
  pwLayoutVF();
});

function pwCapture(cb) {
  // normal photo: the WHOLE camera view is kept. The frame is decided later, in the editor (drag / zoom there).
  const capRect = getCaptureRect();
  const vf = pwVF.getBoundingClientRect();
  const dpr = Math.max(1, Math.min(3, (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1)));
  const k = Math.min(1, 1920 / Math.max(capRect.width * dpr, capRect.height * dpr));
  const W = Math.round(capRect.width * dpr * k),
    H = Math.round(capRect.height * dpr * k);
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const octx = out.getContext("2d", { willReadFrequently: true });
  const crop = getCoverSrcRect(cameraEl.videoWidth, cameraEl.videoHeight, W, H);
  octx.save();
  if (shouldMirrorPreview()) {
    octx.translate(W, 0);
    octx.scale(-1, 1);
  }
  octx.drawImage(cameraEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);
  octx.restore();
  if (currentFilterId !== "none") {
    const d = octx.getImageData(0, 0, W, H);
    applyRecipeToImageData(d, currentRecipe);
    octx.putImageData(d, 0, 0);
  }
  // where the (invisible) Puff frame sits inside the photo, as fractions: the editor starts from this crop
  const box = {
    x: (vf.left - capRect.left) / capRect.width,
    y: (vf.top - capRect.top) / capRect.height,
    w: vf.width / capRect.width,
    h: vf.height / capRect.height,
  };
  out.toBlob((b) => cb(b, box), "image/jpeg", 0.92);
}
async function pwShoot() {
  if (pw.busy) return;
  if (!stream || !cameraEl.videoWidth) {
    pbToast("Tap Start AR first.");
    return;
  }
  pw.busy = true;
  try {
    if (timingSeconds > 0) await runCountdownCustom(timingSeconds);
    let box = null;
    const blob = await new Promise((r) => pwCapture((b, bx) => ((box = bx), r(b))));
    if (!blob) {
      pbToast("Capture failed. Try again.");
      return;
    }
    const i = pw.cur;
    if (capturedItems[i]) URL.revokeObjectURL(capturedItems[i].url);
    const sh = pwShot(i),
      vfr = pwVF.getBoundingClientRect();
    const pb = sh.pose != null ? pwPuffBox(vfr.width, vfr.height, sh.pose) : null;
    capturedItems[i] = {
      blob,
      url: URL.createObjectURL(blob),
      pose: -1,
      box,
      ppose: sh.pose,
      pflip: sh.flip,
      pb: pb && { x: pb.x / vfr.width, y: pb.y / vfr.height, w: pb.w / vfr.width, h: pb.h / vfr.height },
    };
    const n = pw.poses.length,
      T = n + (pw.extra || 0);
    if (pw.retake >= 0) {
      pw.retake = -1;
      const pos = pw.pickMap ? pw.pickMap.indexOf(i) : i;
      pwOpenEditor(Math.max(0, pos));
    } else {
      pw.cur++;
      if (pw.cur >= T) {
        if (pw.extra) pwOpenPick();
        else pwOpenEditor(0);
      } else pwUpdateShoot();
    }
  } finally {
    pw.busy = false;
  }
}

// ---------- pick your best shots (extra shots are taken on purpose) ----------
const pwPickEl = document.getElementById("pwPick");
function pwOpenPick() {
  const n = pw.poses.length;
  pw.pick = [];
  document.body.classList.remove("pw-shoot");
  document.body.classList.add("pw-pick");
  const grid = document.getElementById("pwPickGrid");
  grid.innerHTML = "";
  const a = pw.aspects[0] || 0.75;
  capturedItems.forEach((it, k) => {
    const t = document.createElement("button");
    t.type = "button";
    t.className = "pwThumb";
    t.style.height = "0";
    t.style.paddingTop = (100 / a).toFixed(2) + "%";
    const bx = it.box || { x: 0, y: 0, w: 1, h: 1 };
    const im = document.createElement("img");
    im.src = it.url;
    im.alt = "";
    im.style.cssText = `width:${100 / bx.w}%;height:${100 / bx.h}%;left:${(-bx.x / bx.w) * 100}%;top:${(-bx.y / bx.h) * 100}%`;
    t.appendChild(im);
    if (it.ppose != null && it.pb) {
      const p = document.createElement("img");
      p.src = pwSrc(it.ppose);
      p.alt = "";
      p.className = "pp";
      p.style.cssText =
        `left:${it.pb.x * 100}%;top:${it.pb.y * 100}%;width:${it.pb.w * 100}%;height:${it.pb.h * 100}%;` +
        (it.pflip ? "transform:scaleX(-1)" : "");
      t.appendChild(p);
    }
    const bd = document.createElement("span");
    bd.className = "bd";
    t.appendChild(bd);
    t.addEventListener("click", () => {
      const at = pw.pick.indexOf(k);
      if (at >= 0) pw.pick.splice(at, 1);
      else if (pw.pick.length < n) pw.pick.push(k);
      pwPickRefresh();
    });
    grid.appendChild(t);
  });
  pwPickRefresh();
}
function pwPickRefresh() {
  const n = pw.poses.length;
  document.querySelectorAll("#pwPickGrid .pwThumb").forEach((t, k) => {
    const at = pw.pick.indexOf(k);
    t.classList.toggle("on", at >= 0);
    t.querySelector(".bd").textContent = at >= 0 ? String(at + 1) : "";
  });
  document.getElementById("pwPickTitle").textContent = `Pick your ${n} best shot${n > 1 ? "s" : ""} · ${pw.pick.length}/${n}`;
  const go = document.getElementById("pwPickGo"),
    left = n - pw.pick.length;
  go.disabled = left !== 0;
  go.textContent = left === 0 ? "Continue ›" : `Pick ${left} more`;
}
document.getElementById("pwPickGo").addEventListener("click", () => {
  if (pw.pick.length !== pw.poses.length) return;
  pw.pickMap = pw.pick.slice();
  document.body.classList.remove("pw-pick");
  builderState.slotTransforms = [];
  pwOpenEditor(0);
});
document.getElementById("pwPickAgain").addEventListener("click", () => {
  document.body.classList.remove("pw-pick");
  pwStartShoot();
});

// ---------- editing: zoom the person, pick the frame colour ----------
function pwOpenEditor(slot) {
  const n = pw.poses.length;
  document.body.classList.add("pw-edit");
  document.body.classList.remove("pw-shoot");
  builderState.layoutId = pw.layoutId;
  builderState.fitMode = "manual";
  builderState.slotToCapture = pw.pickMap ? pw.pickMap.slice() : Array.from({ length: n }, (_, i) => i);
  if (!builderState.slotTransforms || builderState.slotTransforms.length !== n) builderState.slotTransforms = [];
  activeSlot = slot || 0;
  openBuilder();
}
function pwRenderEditor() {
  const row = document.getElementById("pwEditCuts");
  row.innerHTML = "";
  const n = pw.poses.length;
  for (let i = 0; i < n; i++) {
    const p = document.createElement("div");
    p.className = "pill" + (activeSlot === i ? " active" : "");
    p.textContent = `Cut ${i + 1}`;
    p.addEventListener("click", () => {
      activeSlot = i;
      renderBuilderUI();
      drawStrip({ forExport: false });
    });
    row.appendChild(p);
  }
  const tr = builderState.slotTransforms[activeSlot];
  const z = document.getElementById("pwZoom");
  z.min = "0.3";
  z.value = tr ? tr.scaleMul || PW_ZOOM0 : PW_ZOOM0;
}
document.getElementById("pwZoom").addEventListener("input", (e) => {
  ensureSlotMapping();
  builderState.slotTransforms[activeSlot].scaleMul = parseFloat(e.target.value);
  drawStrip({ forExport: false });
});
document.getElementById("pwReset").addEventListener("click", () => {
  ensureSlotMapping();
  Object.assign(builderState.slotTransforms[activeSlot], { scaleMul: PW_ZOOM0, offsetX: 0, offsetY: 0 });
  renderBuilderUI();
  drawStrip({ forExport: false });
});
document.getElementById("pwRetake").addEventListener("click", () => {
  pwEnsureCamera();
  const shotIdx = builderState.slotToCapture[activeSlot] ?? activeSlot;
  pw.retake = shotIdx;
  pw.cur = shotIdx;
  closeBuilder();
  document.body.classList.remove("pw-edit");
  document.body.classList.add("pw-shoot");
  pwUpdateShoot();
});
document.getElementById("pwRestart").addEventListener("click", () => pwOpenWizard(1));
document.getElementById("resultAgain").addEventListener("click", () => {
  if (boothMode === "puff" && document.body.classList.contains("pw-edit")) {
    /* stay in editor so they can tweak and save again */
  }
});
