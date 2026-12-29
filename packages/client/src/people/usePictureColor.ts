import { findPictureColor, NEUTRAL_PICTURE_COLOR } from "@graffiti/shared/people/picture-color.ts";
import { useEffect, useState } from "react";

/** Enough of a picture to find its color in. */
const SIDE = 48;

/** By address, so going back to a page has its color at once. */
const known = new Map<string, string>();

/**
 * The color a picture is mostly in, as `#rrggbb`: neutral until it's read, so no other color shows first. Null when
 * there is no picture, or it can't be read.
 */
export const usePictureColor = (src: string | undefined): string | null => {
  const [read, setRead] = useState<{ src: string; color: string | null } | null>(null);

  useEffect(() => {
    if (!src || known.has(src)) {
      return;
    }

    let isCurrent = true;

    void readColor(src).then((color) => {
      if (color !== null) {
        known.set(src, color);
      }

      if (isCurrent) {
        setRead({ src, color });
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [src]);

  if (!src) {
    return null;
  }

  return read?.src === src ? read.color : (known.get(src) ?? NEUTRAL_PICTURE_COLOR);
};

const readColor = async (src: string) => {
  try {
    const image = new Image();
    image.src = src;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = SIDE;
    canvas.height = SIDE;

    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (!context) {
      return null;
    }

    context.drawImage(image, 0, 0, SIDE, SIDE);

    return findPictureColor(context.getImageData(0, 0, SIDE, SIDE).data);
  } catch {
    // It didn't load, or it's another site's, whose pixels the browser keeps back.
    return null;
  }
};
