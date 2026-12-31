// Розмалювати сплячого котика: екран малювання (фломастери + стирачка), дзеркало та відмальовка штрихів.
import { INK, drawCat, drawFace, on } from "./paint.js";
import { O, S, clip } from "./brush.js";

export const PENS = ["#140c1c", "#ff3b5c", "#2ee6ff", "#ffd740", "#4cd964", "#ff7ae0"];

/** Кумедний стартовий малюнок для демо, щоб гравець одразу бачив себе розмальованим. */
export const SAMPLE_DOODLE = [
  { c: "#2ee6ff", w: 9, p: [[-80, 70], [-74, 48], [-50, 38], [-22, 46], [-12, 70], [-24, 96], [-52, 102], [-76, 90], [-80, 70]] },
  { c: "#2ee6ff", w: 9, p: [[12, 70], [22, 46], [50, 38], [74, 48], [80, 70], [76, 90], [52, 102], [24, 96], [12, 70]] },
  { c: "#2ee6ff", w: 9, p: [[-10, 70], [10, 70]] },
  { c: "#ff3b5c", w: 11, p: [[-10, 128], [-46, 118], [-82, 130], [-104, 150], [-94, 164], [-80, 152]] },
  { c: "#ff3b5c", w: 11, p: [[10, 128], [46, 118], [82, 130], [104, 150], [94, 164], [80, 152]] },
  { c: "#ffd740", w: 10, p: [[0, 22], [-18, 4], [-10, -10], [0, 2], [10, -10], [18, 4], [0, 22]] },
];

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

/** Створює повноекранні вікна «Розмалювати сплячого» та «Дзеркало». */
export function createDoodle(h, { onSave, onWash }) {
  const root = h("div", { className: "doodle-layer", hidden: true });
  document.body.appendChild(root);
  const close = () => { root.hidden = true; root.replaceChildren(); };

  function openPaint(cat, existing = []) {
    let strokes = existing.map((s) => ({ c: s.c, w: s.w, p: s.p.map(([x, y]) => [x, y]) }));
    let color = PENS[1], erasing = false, cur = null;

    const canvas = h("canvas", { className: "doodle-canvas" });
    const CW = 360, CH = 380, CX = CW / 2, CY = 92, SC = 0.92;
    canvas.width = CW * 2; canvas.height = CH * 2;
    const g = canvas.getContext("2d");

    const redraw = () => {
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
    };

    const toCat = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * CW;
      const y = ((e.clientY - r.top) / r.height) * CH;
      return [Math.round((x - CX) / SC), Math.round((y - CY) / SC)];
    };

    const eraseAt = (pt) => {
      const before = strokes.length;
      strokes = strokes.filter((s) => !s.p.some(([x, y]) => Math.hypot(x - pt[0], y - pt[1]) < 26));
      if (strokes.length !== before) redraw();
    };

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      const pt = toCat(e);
      if (erasing) { cur = "erase"; eraseAt(pt); return; }
      cur = { c: color, w: 10, p: [pt] };
      strokes.push(cur);
      redraw();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!cur) return;
      e.preventDefault();
      const pt = toCat(e);
      if (cur === "erase") return eraseAt(pt);
      const last = cur.p[cur.p.length - 1];
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 4 && cur.p.length < 180) {
        cur.p.push(pt);
        redraw();
      }
    });
    const endDraw = () => { cur = null; };
    canvas.addEventListener("pointerup", endDraw);
    canvas.addEventListener("pointercancel", endDraw);

    const penBtns = PENS.map((c, i) => {
      const b = h("button", {
        type: "button",
        className: "doodle-pen",
        ariaLabel: `Колір ${i + 1}`,
        ariaPressed: String(c === color),
        onclick: () => { erasing = false; color = c; syncTools(); }
      }, h("span", { style: `background:${c}` }));
      return b;
    });
    const eraseBtn = h("button", {
      type: "button",
      className: "doodle-erase",
      ariaPressed: "false",
      onclick: () => { erasing = true; syncTools(); }
    }, "Стерти");

    const syncTools = () => {
      penBtns.forEach((b, i) => { b.ariaPressed = String(!erasing && PENS[i] === color); });
      eraseBtn.ariaPressed = String(erasing);
    };

    const back = h("button", { type: "button", className: "doodle-round doodle-left", ariaLabel: "Назад", onclick: close }, "←");
    const undo = h("button", { type: "button", className: "doodle-sub", onclick: () => { strokes.pop(); redraw(); } }, "↩ Крок");
    const done = h("button", { type: "button", className: "doodle-main", onclick: () => { onSave(cat.id, strokes); close(); } }, "Готово!");

    root.className = "doodle-layer doodle-paint";
    root.replaceChildren(
      h("div", { className: "doodle-top" },
        back,
        h("div", { className: "doodle-head" },
          h("b", { textContent: `${cat.name} спить` }),
          h("small", { textContent: "Малюй пальцем по мордочці!" })
        )
      ),
      h("div", { className: "doodle-stage" }, canvas),
      h("div", { className: "doodle-sheet" },
        h("div", { className: "doodle-tools" }, ...penBtns, eraseBtn),
        h("div", { className: "doodle-actions" }, undo, done)
      )
    );
    root.hidden = false;
    redraw();
  }

  function openMirror(cat, strokes) {
    const canvas = h("canvas", { className: "doodle-mirror-canvas" });
    const CW = 300, CH = 350, MX = CW / 2, MY = CH / 2, RX = 114, RY = 148;
    canvas.width = CW * 2; canvas.height = CH * 2;
    const g = canvas.getContext("2d");
    g.scale(2, 2);
    O(g, MX, MY + 7, RX + 16, RY + 16, "rgba(0,0,0,0.18)");
    O(g, MX, MY, RX + 14, RY + 14, "#ffc93c", 6, INK);
    O(g, MX, MY, RX, RY, "#d9f2ff", 4, INK);
    clip(g, () => { g.beginPath(); g.ellipse(MX, MY, RX - 2, RY - 2, 0, 0, Math.PI * 2); }, () => {
      on(g, 29, () => {
        g.save(); g.translate(MX, MY - 48); g.scale(0.8, 0.8);
        drawCat(cat.look);
        drawFace(cat.look, { mood: "wide", look: [0, 0] });
        drawDoodle(g, strokes, 1);
        g.restore();
      });
      S(g, `M${MX - 85},${MY - 100} L${MX - 38},${MY - 140} L${MX - 10},${MY - 140} L${MX - 85},${MY - 68}Z`, "rgba(255,255,255,0.34)");
      S(g, `M${MX + 30},${MY + 120} L${MX + 92},${MY + 50} L${MX + 106},${MY + 68} L${MX + 48},${MY + 132}Z`, "rgba(255,255,255,0.26)");
    });

    const xBtn = h("button", { type: "button", className: "doodle-round doodle-right", ariaLabel: "Закрити", onclick: close }, "✕");
    const wash = h("button", { type: "button", className: "doodle-main", onclick: () => { close(); onWash(); } }, "🧼 Вмитися");
    const keep = h("button", { type: "button", className: "doodle-sub doodle-wide", onclick: close }, "Залишити на пам'ять");

    root.className = "doodle-layer doodle-mirror";
    root.replaceChildren(
      h("div", { className: "doodle-top" },
        h("div", { className: "doodle-head" }, h("b", { textContent: "Поки ти спав…" })),
        xBtn
      ),
      h("div", { className: "doodle-stage" }, canvas),
      h("div", { className: "doodle-sheet" },
        h("h3", { textContent: "Друзі тебе розмалювали!" }),
        h("p", { textContent: "Дочекайся, поки хтось засне, і розмалюй його у відповідь 🖍️" }),
        wash,
        keep
      )
    );
    root.hidden = false;
  }

  return { openPaint, openMirror, close };
}
