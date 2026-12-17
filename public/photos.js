// The photo collage in the panel and the large view. To add a photo: put the file in img/fotos, add a
// line here, its texts in i18n.js ("photo.<id>" and "photo.<id>.alt") and the file to SHELL in sw.js.
import { t } from "./i18n.js";

// Each row fills the full width; photos in a row share one height, so nothing is cropped.
const ROWS = [
  [{ id: "tafel", src: "img/fotos/samen-aan-tafel.webp", w: 738, h: 490 }],
  [
    { id: "slingers", src: "img/fotos/bloemen-en-slingers.webp", w: 737, h: 1600 },
    { id: "terras", src: "img/fotos/op-het-terras.webp", w: 1200, h: 1600 },
    { id: "rozen", src: "img/fotos/gele-rozen.webp", w: 721, h: 1600 },
  ],
];
const PHOTOS = ROWS.flat();
const $ = (id) => document.getElementById(id);

export function setupPhotos() {
  let at = 0;

  const show = (i) => {
    at = (i + PHOTOS.length) % PHOTOS.length;
    const p = PHOTOS[at], img = $("photoImg");
    img.width = p.w; img.height = p.h;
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
    if (e.key === "ArrowLeft") show(at - 1);
    else if (e.key === "ArrowRight") show(at + 1);
  });
  // A tap next to the photo closes it.
  $("photo").addEventListener("click", (e) => { if (e.target === $("photo")) $("photo").close(); });
}
