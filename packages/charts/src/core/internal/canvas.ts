import type { Icon } from "@phosphor-icons/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefCallback, RefObject } from "react";

import type { ChartPictures } from "./draw.ts";

/**
 * Bumps when the color scheme, the theme's base, or the status colors change, so a canvas reads its
 * tokens again and redraws.
 */
export function useThemeVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const observer = new MutationObserver(() => setVersion((current) => current + 1));
    for (const element of [document.documentElement, document.body]) {
      observer.observe(element, {
        attributes: true,
        attributeFilter: [
          "data-mantine-color-scheme",
          "data-graffiti-base",
          "data-graffiti-status",
          "class",
          "style",
        ],
      });
    }
    return () => observer.disconnect();
  }, []);
  return version;
}

/**
 * The screen's pixel density, kept current as the window moves to another display or the browser
 * zooms, so a canvas stays as sharp as the text beside it. 1 on the server.
 */
export function usePixelRatio(): number {
  const [ratio, setRatio] = useState(1);
  useEffect(() => {
    let query: MediaQueryList | null = null;
    const listen = () => {
      setRatio(window.devicePixelRatio || 1);
      query?.removeEventListener("change", listen);
      // A query for the current density fires once when it changes; then listen for the next.
      query = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      query.addEventListener("change", listen);
    };
    listen();
    return () => query?.removeEventListener("change", listen);
  }, []);
  return ratio;
}

/** An element's width, kept current as it resizes; 0 until it's measured. */
export function useElementWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/**
 * An element's height with its padding and border, kept current as it resizes; 0 until it's
 * measured and while nothing is attached. A callback ref, so an element that comes and goes is
 * measured each time it's attached.
 */
export function useElementHeight<T extends HTMLElement>(): [RefCallback<T>, number] {
  const [height, setHeight] = useState(0);
  const ref = useCallback((element: T | null) => {
    if (element === null) {
      return;
    }
    setHeight(element.offsetHeight);
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => {
      observer.disconnect();
      setHeight(0);
    };
  }, []);
  return [ref, height];
}

const iconIds = new WeakMap<Icon, number>();
let nextIconId = 0;

/** A number naming an icon component, for the hidden element that renders it. */
export function iconId(icon: Icon): number {
  let id = iconIds.get(icon);
  if (id === undefined) {
    id = nextIconId;
    nextIconId += 1;
    iconIds.set(icon, id);
  }
  return id;
}

const photos = new Map<string, HTMLImageElement>();

/**
 * Icons and photos as images for a canvas. Icons are read from the hidden glyphs the host renders
 * (`[data-chart-glyph]` inside `host`), colored, and loaded as SVG images; each image asks for a
 * redraw once it loads.
 */
export function chartPictures(host: HTMLElement | null, onLoad: () => void): ChartPictures {
  const icons = new Map<string, HTMLImageElement>();
  const ready = (image: HTMLImageElement) => {
    if (image.complete && image.naturalWidth > 0) {
      return image;
    }
    image.addEventListener("load", onLoad, { once: true });
    return null;
  };
  return {
    icon(icon, color) {
      const key = `${iconId(icon)}|${color}`;
      let image = icons.get(key);
      if (!image) {
        const svg = host?.querySelector(`[data-chart-glyph="${iconId(icon)}"]`)?.outerHTML;
        if (!svg) {
          return null;
        }
        const named = svg.includes("xmlns=")
          ? svg
          : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
        image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(named.replaceAll("currentColor", color))}`;
        icons.set(key, image);
      }
      return ready(image);
    },
    photo(src) {
      let image = photos.get(src);
      if (!image) {
        image = new Image();
        image.src = src;
        photos.set(src, image);
      }
      return ready(image);
    },
  };
}

/** Sizes a canvas for `width` by `height` CSS pixels at `ratio`, and returns its context scaled to CSS pixels. */
export function prepareCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  ratio: number,
): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}
