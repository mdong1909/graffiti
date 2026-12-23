import type { FeedbackShot, ShotRect } from "./capture.ts";

/** A mark on the screenshot, in the image's own pixels. */
export type ShotMark = ShotRect & { tool: "box" | "highlight" | "redact" };

/** What a redaction is: solid black, in the image and in the editor alike. */
export const REDACTION_COLOR = "#000";

/**
 * Covers `rect` in solid black: every pixel it touches, even in part, since a sliver left at an
 * edge can show what was there. It only fills, and never draws from the image, because anything
 * made from the original, however blurred, keeps some of it.
 */
export function coverInBlack(
  context: Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">,
  rect: ShotRect,
) {
  const x = Math.floor(rect.x);
  const y = Math.floor(rect.y);
  context.fillStyle = REDACTION_COLOR;
  context.fillRect(x, y, Math.ceil(rect.x + rect.w) - x, Math.ceil(rect.y + rect.h) - y);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", () => reject(new Error("The screenshot couldn’t be read.")));
    image.src = url;
  });
}

/** Draws the marks into the image for good, then crops it. */
export async function flattenShot(
  shot: FeedbackShot,
  marks: ReadonlyArray<ShotMark>,
  crop: ShotRect | null,
): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await loadImage(shot.url);
  const full = document.createElement("canvas");
  full.width = shot.width;
  full.height = shot.height;
  const context = full.getContext("2d");
  if (!context) {
    throw new Error("The screenshot couldn’t be drawn.");
  }
  context.drawImage(image, 0, 0);
  const line = Math.max(3, Math.round(shot.width / 400));
  for (const mark of marks) {
    if (mark.tool === "redact") {
      coverInBlack(context, mark);
    } else if (mark.tool === "box") {
      context.strokeStyle = "#fa5252";
      context.lineWidth = line;
      context.strokeRect(mark.x, mark.y, mark.w, mark.h);
    } else {
      context.save();
      context.globalCompositeOperation = "multiply";
      context.fillStyle = "rgb(255 212 59 / 0.42)";
      context.fillRect(mark.x, mark.y, mark.w, mark.h);
      context.restore();
    }
  }
  const area = crop ?? { x: 0, y: 0, w: shot.width, h: shot.height };
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(area.w));
  out.height = Math.max(1, Math.round(area.h));
  out
    .getContext("2d")
    ?.drawImage(full, area.x, area.y, area.w, area.h, 0, 0, out.width, out.height);
  const blob = await new Promise<Blob | null>((resolve) => {
    out.toBlob(resolve, "image/png");
  });
  if (!blob) {
    throw new Error("The screenshot couldn’t be encoded.");
  }
  return { blob, width: out.width, height: out.height };
}
