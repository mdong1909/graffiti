import type { RenderOptions, RenderResult } from "pele";

import { sanitizeDiagramSvg } from "./diagramSvg.ts";

/**
 * Mermaid fences as diagrams, drawn by Pele (https://pele.run), which turns Mermaid text into an
 * SVG without a DOM.
 *
 * Diagrams are drawn in the browser only, by `<DiagramBlock>` through `pele/lazy`, which loads
 * only the code for that kind of diagram, and only on a page that has one. The server sends the
 * fence's code, which holds its place until the diagram draws and is what a reader sees without
 * scripts. Pele isn't in the Worker: it was the Worker's largest package (about 1.5 MB, parsed
 * on every cold start), for diagrams few pages have, and the composer's preview needs it in the
 * browser anyway.
 */

/** A drawn diagram: Pele's SVG and its size in pixels. */
export type Diagram = { svg: string; width: number; height: number };

/** Fence languages drawn as diagrams. */
export const DIAGRAM_LANGUAGES: ReadonlySet<string> = new Set(["mermaid"]);

/** The tallest a diagram's view gets inline before it pans; taller ones open full screen. */
export const DIAGRAM_MAX_HEIGHT = 480;
/** Room around a diagram inside its view. */
export const DIAGRAM_PADDING = 16;

/**
 * Pele's options for a fence. Links and images are off, so a diagram never makes the page fetch
 * anything or navigate, and it's safe under `remoteContent={false}`. Ids are prefixed with the
 * fence's key, so two diagrams on a page never share a marker. The limits keep a hostile fence
 * from tying up the page.
 */
export function diagramOptions(key: string): RenderOptions {
  return {
    idPrefix: `d${key}-`,
    fontFamily: "Inter, sans-serif",
    fontFamilyMono: "Fira Code, monospace",
    responsive: false,
    links: false,
    images: false,
    limit: 20_000,
    outputLimit: 1_000_000,
    maxEdges: 2000,
  };
}

function toDiagram(result: RenderResult): Diagram | null {
  const svg = sanitizeDiagramSvg(result.svg);
  if (!svg) {
    return null;
  }
  return { svg, width: Math.ceil(result.width), height: Math.ceil(result.height) };
}

/**
 * A fence drawn as a diagram through `pele/lazy`'s `renderAsync`, or `null` when it can't be
 * (not Mermaid Pele knows, a syntax error, or over a limit), so it shows as code.
 */
export async function drawDiagram(
  source: string,
  key: string,
  render: (source: string, options: RenderOptions) => Promise<RenderResult>,
): Promise<Diagram | null> {
  try {
    return toDiagram(await render(source, diagramOptions(key)));
  } catch {
    return null;
  }
}
