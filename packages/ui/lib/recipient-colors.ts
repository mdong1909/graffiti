import { colord } from "colord";

export type TRecipientColor = "readOnly" | (typeof AVAILABLE_RECIPIENT_COLORS)[number];

/** Colour strings for drawing a recipient's fields on the canvas. */
type RecipientCanvasColors = {
  baseRing: string;
  baseRingHover: string;
  baseTextHover: string;
};

export const DEFAULT_RECT_BACKGROUND = "rgba(255, 255, 255, 0.95)";

const AVAILABLE_RECIPIENT_COLORS = ["green", "blue", "purple", "orange", "yellow", "pink"] as const;

// Kept in step with `--recipient-hsl` in `recipient-colors.module.css`.
const RECIPIENT_COLOR_HSL: Record<(typeof AVAILABLE_RECIPIENT_COLORS)[number], string> = {
  green: "hsl(100 48% 55%)",
  blue: "hsl(212 56% 50%)",
  purple: "hsl(266 100% 64%)",
  orange: "hsl(36 92% 54%)",
  yellow: "hsl(51 100% 43%)",
  pink: "hsl(313 65% 57%)",
};

const READ_ONLY_RING = "rgba(176, 176, 176, 1)";

export const getRecipientColor = (index: number) => {
  return AVAILABLE_RECIPIENT_COLORS[Math.max(index, 0) % AVAILABLE_RECIPIENT_COLORS.length];
};

export const resolveRecipientColor = (colorOrIndex: TRecipientColor | number): TRecipientColor => {
  return typeof colorOrIndex === "number" ? getRecipientColor(colorOrIndex) : colorOrIndex;
};

export const getRecipientCanvasColors = (
  colorOrIndex: TRecipientColor | number,
): RecipientCanvasColors => {
  const color = resolveRecipientColor(colorOrIndex);

  if (color === "readOnly") {
    return {
      baseRing: READ_ONLY_RING,
      baseRingHover: READ_ONLY_RING,
      baseTextHover: READ_ONLY_RING,
    };
  }

  const ring = colord(RECIPIENT_COLOR_HSL[color]);

  return {
    baseRing: ring.toRgbString(),
    baseRingHover: ring.alpha(0.3).toRgbString(),
    baseTextHover: ring.toRgbString(),
  };
};
