// Draggable separators between the three panes; widths are remembered on this computer.
import { t } from "./i18n.ts";

const KEY = "termlotse.panes";
const LIMITS = { left: { min: 220, max: 560, normal: 330 }, right: { min: 280, max: 720, normal: 420 } };
type Side = keyof typeof LIMITS;
const STEP = 24;
const MIN_CENTER = 340;

const widths: Record<Side, number> = { left: LIMITS.left.normal, right: LIMITS.right.normal };

export function setupPanes(root: HTMLElement): void {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Record<Side, unknown>>;
    for (const side of ["left", "right"] as const) if (typeof saved[side] === "number") widths[side] = saved[side];
  } catch {
    // damaged entry: keep the normal widths
  }
  const separators = [...root.querySelectorAll<HTMLElement>("[data-side]")];
  const apply = (side: Side, wanted: number) => {
    const { min, max } = LIMITS[side];
    const other = widths[side === "left" ? "right" : "left"];
    const room = root.clientWidth ? root.clientWidth - other - MIN_CENTER : max;
    widths[side] = Math.round(Math.max(min, Math.min(max, room, wanted)));
    root.style.setProperty(`--${side}`, `${widths[side]}px`);
    separators.find((s) => s.dataset.side === side)!.setAttribute("aria-valuenow", String(widths[side]));
  };
  const store = () => localStorage.setItem(KEY, JSON.stringify(widths));
  for (const sep of separators) {
    const side = sep.dataset.side as Side;
    sep.setAttribute("aria-valuemin", String(LIMITS[side].min));
    sep.setAttribute("aria-valuemax", String(LIMITS[side].max));
    sep.addEventListener("pointerdown", (e) => {
      sep.setPointerCapture(e.pointerId);
      const [x, before] = [e.clientX, widths[side]];
      const move = (m: PointerEvent) => apply(side, before + (side === "left" ? m.clientX - x : x - m.clientX));
      sep.addEventListener("pointermove", move);
      sep.addEventListener("lostpointercapture", () => {
        sep.removeEventListener("pointermove", move);
        store();
      }, { once: true });
    });
    sep.addEventListener("keydown", (e) => {
      const by = { ArrowLeft: -STEP, ArrowRight: STEP }[e.key];
      if (by === undefined && e.key !== "Home") return;
      e.preventDefault();
      apply(side, by === undefined ? LIMITS[side].normal : widths[side] + (side === "left" ? by : -by));
      store();
    });
    apply(side, widths[side]);
  }
}

export function labelPanes(root: HTMLElement): void {
  for (const sep of root.querySelectorAll<HTMLElement>("[data-side]")) {
    sep.setAttribute("aria-label", sep.dataset.side === "left" ? t("Breite der linken Spalte", "Width of the left column") : t("Breite der Details", "Width of the details"));
    sep.title = t("Ziehen oder Pfeiltasten; Pos1 setzt zurück", "Drag or use the arrow keys; Home resets");
  }
}
