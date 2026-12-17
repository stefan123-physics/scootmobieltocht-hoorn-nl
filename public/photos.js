// The photo collage in the panel and the large view. To add a photo: put the file in img/fotos, add a
// line here, its texts in i18n.js ("photo.<id>" and "photo.<id>.alt") and the file to SHELL in sw.js.
import { t } from "./i18n.js";

// Each row fills the full width; photos in a row share one height, so nothing is cropped.
const ROWS = [
  [{ id: "tafel", src: "img/fotos/samen-aan-tafel.webp", w: 738, h: 490 }],
  [
    { id: "slingers", src: "img/fotos/bloemen-en-slingers.webp", w: 737, h: 1600 },
    { id: "terras", src: "img/fotos/op-het-terras.webp", w: 1200, h: 1600 },
    { id: "bloemen", src: "img/fotos/gele-bloemen.webp", w: 721, h: 1600 },
  ],
];
const PHOTOS = ROWS.flat();
const $ = (id) => document.getElementById(id);

const MAX_ZOOM = 4;

// Zooming and panning inside the stage: pinch, wheel, double tap, drag, or the + and - buttons.
// onSwipe(-1 | 1) is called for a sideways swipe while the photo is not zoomed in.
function zoomer(stage, img, onSwipe) {
  let z = 1, x = 0, y = 0;
  const fingers = new Map();
  let start = null, moved = false, pinched = false, lastTap = null;

  const draw = () => {
    const mx = Math.max(0, (img.offsetWidth * z - stage.clientWidth) / 2);
    const my = Math.max(0, (img.offsetHeight * z - stage.clientHeight) / 2);
    x = Math.min(mx, Math.max(-mx, x));
    y = Math.min(my, Math.max(-my, y));
    img.style.transform = z === 1 ? "" : `translate(${x}px, ${y}px) scale(${z})`;
    stage.classList.toggle("zoomed", z > 1);
    $("photoIn").setAttribute("aria-disabled", z >= MAX_ZOOM);
    $("photoOut").setAttribute("aria-disabled", z <= 1);
  };
  // Zoom to `to`, keeping the point (px, py), measured from the middle of the stage, in place.
  const zoom = (to, px = 0, py = 0) => {
    to = Math.min(MAX_ZOOM, Math.max(1, to));
    if (to < 1.02) to = 1;
    x = px - (px - x) * (to / z);
    y = py - (py - y) * (to / z);
    z = to;
    draw();
  };
  const spot = (cx, cy) => { const r = stage.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
  const pair = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const step = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    zoom(z * Math.exp(-Math.max(-150, Math.min(150, step)) * (e.ctrlKey ? 0.01 : 0.002)), ...spot(e.clientX, e.clientY));
  }, { passive: false });

  stage.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    stage.setPointerCapture(e.pointerId);
    if (!fingers.size) { start = { x: e.clientX, y: e.clientY }; moved = pinched = false; }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) pinched = true;
  });
  stage.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) moved = true;
    if (fingers.size === 2) {
      const a = pair();
      f.x = e.clientX; f.y = e.clientY;
      const b = pair();
      x += b.x - a.x; y += b.y - a.y;
      zoom(z * b.d / a.d, ...spot(b.x, b.y));
    } else {
      if (fingers.size === 1 && z > 1) { x += e.clientX - f.x; y += e.clientY - f.y; draw(); }
      f.x = e.clientX; f.y = e.clientY;
    }
  });
  stage.addEventListener("pointerup", (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size || pinched) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (moved) {
      lastTap = null;
      if (z === 1 && e.pointerType !== "mouse" && Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    } else if (lastTap && e.timeStamp - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      lastTap = null;
      zoom(z > 1 ? 1 : 2.5, ...spot(e.clientX, e.clientY));
    } else lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  });
  stage.addEventListener("pointercancel", (e) => { fingers.delete(e.pointerId); lastTap = null; });
  new ResizeObserver(draw).observe(stage); // turning the phone

  return {
    by: (k) => zoom(z * k),
    pan: (dx, dy) => { x += dx; y += dy; draw(); },
    reset: () => { z = 1; x = y = 0; lastTap = null; fingers.clear(); draw(); },
    get on() { return z > 1; },
  };
}

export function setupPhotos() {
  let at = 0;
  const view = zoomer($("photoStage"), $("photoImg"), (d) => show(at + d));

  const show = (i) => {
    at = (i + PHOTOS.length) % PHOTOS.length;
    const p = PHOTOS[at], img = $("photoImg");
    $("photo").style.setProperty("--ratio", p.w / p.h);
    img.width = p.w; img.height = p.h;
    view.reset();
    img.src = p.src;
    img.alt = t(`photo.${p.id}.alt`);
    $("photoCaption").textContent = t(`photo.${p.id}`);
    $("photoCount").textContent = t("photos.count", { n: at + 1, total: PHOTOS.length });
  };

  for (const row of ROWS) {
    const line = document.createElement("div");
    line.className = "photo-row";
    for (const p of row) {
      const b = document.createElement("button");
      b.type = "button";
      b.style.flexGrow = p.w / p.h;
      b.style.aspectRatio = `${p.w} / ${p.h}`;
      b.setAttribute("aria-label", t("photos.open", { name: t(`photo.${p.id}`) }));
      const img = document.createElement("img");
      img.loading = "lazy"; img.decoding = "async";
      img.width = p.w; img.height = p.h;
      img.alt = "";
      img.src = p.src;
      b.append(img);
      b.addEventListener("click", () => { show(PHOTOS.indexOf(p)); $("photo").showModal(); });
      line.append(b);
    }
    $("photoWall").append(line);
  }

  $("photoPrev").addEventListener("click", () => show(at - 1));
  $("photoNext").addEventListener("click", () => show(at + 1));
  $("photo").addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Arrows move around in a zoomed photo; otherwise they go to the previous or next one.
    const dir = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (dir && view.on) { e.preventDefault(); view.pan(dir[0] * 60, dir[1] * 60); }
    else if (dir?.[0]) show(at - dir[0]);
    else if (e.key === "+" || e.key === "=") view.by(1.5);
    else if (e.key === "-") view.by(1 / 1.5);
    else if (e.key === "0") view.reset();
  });
  $("photoIn").addEventListener("click", () => view.by(1.5));
  $("photoOut").addEventListener("click", () => view.by(1 / 1.5));
  // A tap next to the photo closes it.
  $("photo").addEventListener("click", (e) => { if (e.target === $("photo")) $("photo").close(); });
}
