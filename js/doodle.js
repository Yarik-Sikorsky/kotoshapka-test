// Розмалювати сплячого котика: екран малювання (вертикальний барабан фломастерів як у шахедах + окрема гумка), дзеркало та відмальовка штрихів.
import { INK, catSide, drawCat, drawFace, on } from "./paint.js";
import { B, O, S, clip, path, put } from "./brush.js";

export const PENS = [
  { name: "Фіолетовий", col: "#8b5cf6" },
  { name: "Блакитний", col: "#2ee6ff" },
  { name: "Зелений", col: "#4cd964" },
  { name: "Чорний", col: "#140c1c" }, // початковий вибір по центру
  { name: "Червоний", col: "#ff3b5c" },
  { name: "Жовтий", col: "#ffd740" },
  { name: "Рожевий", col: "#ff7ae0" },
];
const MID_PEN = 3;

/** Кумедний стартовий малюнок для демо, щоб гравець одразу бачив себе розмальованим. */
export const SAMPLE_DOODLE = [
  { c: "#2ee6ff", w: 9, p: [[-80, 70], [-74, 48], [-50, 38], [-22, 46], [-12, 70], [-24, 96], [-52, 102], [-76, 90], [-80, 70]] },
  { c: "#2ee6ff", w: 9, p: [[12, 70], [22, 46], [50, 38], [74, 48], [80, 70], [76, 90], [52, 102], [24, 96], [12, 70]] },
  { c: "#2ee6ff", w: 9, p: [[-10, 70], [10, 70]] },
  { c: "#ff3b5c", w: 11, p: [[-10, 128], [-46, 118], [-82, 130], [-104, 150], [-94, 164], [-80, 152]] },
  { c: "#ff3b5c", w: 11, p: [[10, 128], [46, 118], [82, 130], [104, 150], [94, 164], [80, 152]] },
  { c: "#ffd740", w: 10, p: [[0, 22], [-18, 4], [-10, -10], [0, 2], [10, -10], [18, 4], [0, 22]] },
];

const svg = (markup) => {
  const s = document.createElement("span");
  s.className = "d-ico";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = markup;
  return s;
};

const ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_CLOSE = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
const ICON_UNDO = '<svg viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ICON_MARKER = '<svg viewBox="0 0 24 24"><path d="M15.5 4.5l4 4L9 19l-5 1 1-5L15.5 4.5z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M13 7l4 4" stroke="currentColor" stroke-width="2.4"/></svg>';

const eraserSvg = () => `<svg viewBox="0 0 40 48">
  <rect x="6" y="6" width="28" height="36" rx="7" fill="#ff9fb8" stroke="#0f0e0f" stroke-width="2.6"/>
  <path d="M6 25h28v10a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7V25z" fill="#68a8ff" stroke="#0f0e0f" stroke-width="2.6"/>
  <path d="M12 12v8" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
</svg>`;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function drawMarker(g, x, y, s, col, ang = -0.45) {
  put(g, x, y, s, () => {
    S(g, "M-7,-12 L0,-28 L7,-12 Z", col, 3.2);
    B(g, -11, -13, 22, 42, "#ffffff", 3.2, 5);
    B(g, -8.5, -3, 17, 22, col, 0, 2);
    path(g, "M-7,-8 H7", null, 2.4, INK);
  }, ang);
}

/** Малює штрихи фломастера на обличчі кота (у локальних координатах кота). */
export function drawDoodle(g, strokes, alpha = 1) {
  if (!strokes?.length || alpha <= 0.01) return;
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, alpha));
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const s of strokes) {
    if (!s?.p?.length) continue;
    g.strokeStyle = s.c;
    g.lineWidth = s.w || 10;
    g.beginPath();
    g.moveTo(s.p[0][0], s.p[0][1]);
    if (s.p.length === 1) {
      g.lineTo(s.p[0][0] + 0.1, s.p[0][1] + 0.1);
    } else {
      for (let i = 1; i < s.p.length; i++) g.lineTo(s.p[i][0], s.p[i][1]);
    }
    g.stroke();
  }
  g.restore();
}

/** Створює повноекранні вікна «Розмалювати сплячого» та «Дзеркало» у фірмовому стилі Котошапки. */
export function createDoodle(h, { onSave, onWash }) {
  const root = h("div", { className: "doodle-layer", hidden: true });
  document.body.appendChild(root);
  let raf = 0;
  const close = () => { cancelAnimationFrame(raf); raf = 0; root.hidden = true; root.replaceChildren(); };

  function openPaint(cat, existing = []) {
    close();
    let strokes = existing.map((s) => ({ c: s.c, w: s.w, p: s.p.map(([x, y]) => [x, y]) }));
    let chosen = MID_PEN, scroll = MID_PEN, erasing = false, cur = null, pick = null;
    let labelUntil = performance.now() + 2600;

    const canvas = h("canvas", { className: "doodle-canvas-full" });
    const CW = 390, CH = 520;
    // Автоматичний масштаб під усі 12 фігур котиків (зокрема пухких, кульок і качків), щоб не обрізало ні зліва, ні під барабаном справа
    const half = Math.max(150, catSide(cat.look.size, 180), catSide(cat.look.size, 280), catSide(cat.look.size, 360));
    const SC = Math.min(0.82, 134 / (half + 16));
    const CX = 154, CY = cat.look.hat ? 148 : 126;
    const LIST_Y = 224, STEP = 74;
    canvas.width = CW * 2; canvas.height = CH * 2;
    const g = canvas.getContext("2d");

    const choose = (i) => {
      chosen = clamp(Math.round(i), 0, PENS.length - 1);
      erasing = false;
      labelUntil = performance.now() + 1800;
      syncTools();
    };

    const toScene = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * CW, ((e.clientY - r.top) / r.height) * CH];
    };
    const toCat = ([sx, sy]) => [Math.round((sx - CX) / SC), Math.round((sy - CY) / SC)];

    const eraseAt = (pt) => {
      const before = strokes.length;
      strokes = strokes.filter((s) => !s.p.some(([x, y]) => Math.hypot(x - pt[0], y - pt[1]) < 26));
      if (strokes.length !== before) syncTools();
    };

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      const sp = toScene(e);
      // Права зона: прокручування барабана фломастерів (як у шахедах!)
      if (sp[0] > CW - 96) {
        pick = { id: e.pointerId, y0: sp[1], from: scroll, moved: 0 };
        labelUntil = performance.now() + 2000;
        return;
      }
      const pt = toCat(sp);
      if (erasing) { cur = "erase"; eraseAt(pt); return; }
      cur = { c: PENS[chosen].col, w: 10, p: [pt] };
      strokes.push(cur);
      syncTools();
    });

    canvas.addEventListener("pointermove", (e) => {
      const sp = toScene(e);
      if (pick?.id === e.pointerId) {
        e.preventDefault();
        const d = sp[1] - pick.y0;
        pick.moved = Math.max(pick.moved, Math.abs(d));
        if (pick.moved > 6) {
          scroll = clamp(pick.from - d / STEP, -0.35, PENS.length - 0.65);
          erasing = false;
          labelUntil = performance.now() + 1800;
          syncTools();
        }
        return;
      }
      if (!cur) return;
      e.preventDefault();
      const pt = toCat(sp);
      if (cur === "erase") return eraseAt(pt);
      const last = cur.p[cur.p.length - 1];
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 4 && cur.p.length < 180) cur.p.push(pt);
    });

    const endPtr = (e) => {
      if (pick?.id === e.pointerId) {
        const sp = toScene(e);
        const i = pick.moved > 6 ? Math.round(scroll) : Math.round(chosen + (sp[1] - LIST_Y) / STEP);
        pick = null;
        choose(i);
        return;
      }
      cur = null;
    };
    canvas.addEventListener("pointerup", endPtr);
    canvas.addEventListener("pointercancel", endPtr);
    canvas.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) > 3) choose(chosen + Math.sign(e.deltaY));
    }, { passive: true });

    const eraseBtn = h("button", {
      type: "button",
      className: "d-erase-btn",
      ariaLabel: "Стирачка",
      ariaPressed: "false",
      onclick: () => { erasing = !erasing; syncTools(); }
    }, svg(eraserSvg()));

    const undoBtn = h("button", {
      type: "button",
      className: "d-undo",
      ariaLabel: "Крок назад",
      onclick: () => { strokes.pop(); syncTools(); }
    }, svg(ICON_UNDO), h("span", { textContent: "Крок" }));

    const doneBtn = h("button", {
      type: "button",
      className: "main",
      textContent: "Готово",
      onclick: () => { onSave(cat.id, strokes); close(); }
    });

    const back = h("button", { type: "button", className: "d-circle d-left", ariaLabel: "Назад", onclick: close }, svg(ICON_BACK));

    const syncTools = () => {
      eraseBtn.ariaPressed = String(erasing);
      undoBtn.disabled = !strokes.length;
    };

    const drawFrame = (now) => {
      if (!pick) scroll += (chosen - scroll) * 0.22;
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, CW, CH);
      on(g, 29, () => {
        g.save();
        g.translate(CX, CY);
        g.scale(SC, SC);
        drawCat(cat.look);
        drawFace(cat.look, { blink: true, look: [0, 0] });
        drawDoodle(g, strokes, 1);
        g.restore();
      });

      // Вертикальний барабан фломастерів справа (1-в-1 стиль вибору зброї в шахедах!)
      const dimWheel = erasing ? 0.45 : 1;
      const items = PENS.map((p, i) => ({ p, i, d: i - scroll })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
      for (const { p, d } of items) {
        const f = Math.abs(d), main = clamp(1 - f);
        const alpha = (f <= 1 ? 1 : f < 2 ? 1 - (f - 1) * 0.42 : clamp(0.58 - (f - 2) * 0.45)) * dimWheel;
        if (alpha < 0.04) continue;
        const r = main > 0.5 ? 38 : f <= 1.2 ? 28 : 21;
        const x = CW - (main > 0.5 ? 48 : 38);
        const y = LIST_Y + Math.sign(d) * (f <= 1 ? f * STEP : STEP + (f - 1) * 60);
        g.save();
        g.globalAlpha = alpha;
        const active = main > 0.5 && !erasing;
        O(g, x, y, r, r, active ? "#ffc93c" : "rgba(255,255,255,0.92)", active ? 5.5 : 0, INK);
        drawMarker(g, x, y, r / 33, p.col, -0.45);
        if (active && (pick || now < labelUntil)) {
          g.font = "700 14px Rubik,Arial";
          const tw = g.measureText(p.name).width + 22;
          B(g, x - r - 10 - tw, y - 16, tw, 32, "#ffffff", 0, 16);
          g.fillStyle = INK; g.textAlign = "center";
          g.fillText(p.name, x - r - 10 - tw / 2, y + 5);
        }
        g.restore();
      }
      raf = requestAnimationFrame(drawFrame);
    };

    root.className = "doodle-layer doodle-paint";
    root.replaceChildren(
      h("div", { className: "d-top" },
        back,
        h("div", { className: "d-head" },
          h("h2", { textContent: `${cat.name} спить` }),
          h("p", { textContent: "Малюй пальцем · гортай кольори справа" })
        )
      ),
      h("div", { className: "d-stage" }, canvas),
      h("div", { className: "d-card d-paint-bar" },
        eraseBtn,
        h("div", { className: "duo" }, undoBtn, doneBtn)
      )
    );
    root.hidden = false;
    syncTools();
    raf = requestAnimationFrame(drawFrame);
  }

  function openMirror(cat, strokes) {
    close();
    const canvas = h("canvas", { className: "doodle-mirror-canvas" });
    const CW = 300, CH = 344, MX = CW / 2, MY = CH / 2, RX = 114, RY = 146;
    canvas.width = CW * 2; canvas.height = CH * 2;
    const g = canvas.getContext("2d");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderMirror = (now) => {
      const t = now / 1000;
      const blink = !calm && Math.sin(t * 1.1) > 0.96;
      const glance = calm ? 0 : Math.sin(t * 1.4) * 0.35;
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, CW, CH);
      O(g, MX, MY + 8, RX + 16, RY + 16, "rgba(15,14,15,0.18)");
      O(g, MX, MY, RX + 14, RY + 14, "#ffc93c", 6, INK);
      O(g, MX, MY, RX, RY, "#d9f2ff", 4, INK);
      clip(g, () => { g.beginPath(); g.ellipse(MX, MY, RX - 2, RY - 2, 0, 0, Math.PI * 2); }, () => {
        on(g, 29, () => {
          g.save();
          g.translate(MX, MY - 46 + (calm ? 0 : Math.sin(t * 2.2) * 2));
          g.scale(0.8, 0.8);
          drawCat(cat.look);
          drawFace(cat.look, { mood: "wide", blink, look: [glance, 0] });
          drawDoodle(g, strokes, 1);
          g.restore();
        });
        S(g, `M${MX - 85},${MY - 100} L${MX - 38},${MY - 140} L${MX - 10},${MY - 140} L${MX - 85},${MY - 68}Z`, "rgba(255,255,255,0.34)");
        S(g, `M${MX + 30},${MY + 120} L${MX + 92},${MY + 50} L${MX + 106},${MY + 68} L${MX + 48},${MY + 132}Z`, "rgba(255,255,255,0.26)");
      });
      const sp = calm ? 1 : 0.65 + 0.35 * Math.sin(t * 3.5);
      g.save(); g.globalAlpha = sp;
      S(g, "M42,88 l4,-10 l4,10 l10,4 l-10,4 l-4,10 l-4,-10 l-10,-4Z", "#fff");
      S(g, "M256,258 l3.5,-8 l3.5,8 l8,3.5 l-8,3.5 l-3.5,8 l-3.5,-8 l-8,-3.5Z", "#fff");
      g.restore();
      if (!calm) raf = requestAnimationFrame(renderMirror);
    };

    const xBtn = h("button", { type: "button", className: "d-circle d-right", ariaLabel: "Закрити", onclick: close }, svg(ICON_CLOSE));
    const wash = h("button", { type: "button", className: "main", textContent: "Вмитися", onclick: () => { close(); onWash(); } });
    const keep = h("button", { type: "button", className: "link", textContent: "Залишити на пам'ять", onclick: close });

    root.className = "doodle-layer doodle-mirror";
    root.replaceChildren(
      h("div", { className: "d-top" },
        h("div", { className: "d-head" }, h("h2", { textContent: "Поки ти спав…" })),
        xBtn
      ),
      h("div", { className: "d-stage" }, canvas),
      h("div", { className: "d-card d-mirror-card" },
        h("h3", { textContent: "Друзі тебе розмалювали!" }),
        h("p", { className: "hint", textContent: "Дочекайся, поки хтось засне, і розмалюй його у відповідь." }),
        wash,
        keep
      )
    );
    root.hidden = false;
    raf = requestAnimationFrame(renderMirror);
  }

  return { openPaint, openMirror, close };
}
