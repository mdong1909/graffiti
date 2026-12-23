/**
 * Diagram SVG checked against an allow-list and rebuilt, before it goes into a page as markup.
 *
 * Pele draws a Mermaid fence as SVG with its labels escaped and links and images off, but the
 * fence is untrusted text from a wiki page, and the SVG is inserted as is (`DiagramBlock`), so
 * this is the boundary. Rather than looking for what's dangerous, it
 * parses the markup and keeps only what it knows: the elements and attributes Pele draws with,
 * paints and `url()` that point inside the diagram (`url(#id)`), and inline styles whose
 * properties are on a list and whose values can't load or run anything. Anything else (another
 * element, an attribute, a comment, an entity it doesn't know, markup it can't parse) means the
 * diagram is refused and the fence shows as code. The result is serialized from what was
 * parsed, never the input, so markup the parser misread can't reach the page.
 */

/** Elements diagrams are drawn with. No `script`, `style`, `foreignObject`, `a`, `image`, or `use`. */
const ELEMENTS: ReadonlySet<string> = new Set([
  "svg",
  "g",
  "defs",
  "title",
  "desc",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "linearGradient",
  "radialGradient",
  "stop",
]);

/** Attributes diagrams are drawn with. No `on…` handlers and no `href`, so nothing navigates. */
const ATTRIBUTES: ReadonlySet<string> = new Set([
  "xmlns",
  "class",
  "id",
  "role",
  "aria-roledescription",
  "aria-label",
  "aria-hidden",
  "aria-labelledby",
  "aria-describedby",
  "viewBox",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "fx",
  "fy",
  "d",
  "points",
  "transform",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "text-anchor",
  "dominant-baseline",
  "baseline-shift",
  "text-decoration",
  "pointer-events",
  "xml:space",
  "offset",
  "stop-color",
  "stop-opacity",
  "gradientUnits",
  "gradientTransform",
  "style",
]);

/** `data-` attributes Pele marks nodes and icons with; their values are only ever text. */
const DATA_ATTRIBUTE = /^data-[a-z][a-z-]*$/;

/** Properties an inline style may set: Pele's theme variables, and how text and shapes look. */
const STYLE_PROPERTIES: ReadonlySet<string> = new Set([
  "color",
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "opacity",
  "rx",
  "ry",
  "font",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "word-spacing",
  "text-transform",
  "text-decoration",
  "direction",
]);

/** Pele's theme variables (`--_fg`, `--pele-bg`), which hold colors, lengths, and fonts. */
const STYLE_VARIABLE = /^--[\w-]+$/;

/**
 * A style value: words, numbers, colors, quotes, and `var(…)` and color functions. No `\`, so a
 * CSS escape can't spell `url`; no `;`, `{`, `}`, `@`, `<`, or `/*`.
 */
const STYLE_VALUE = /^[\w\s#%.,()+'"-]*$/;

/** A reference inside the diagram: `url(#id)`. Any other `url(` loads something. */
const LOCAL_URL = /url\(\s*#[\w-]+\s*\)/g;

const NAMED_ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);

/** Decodes the entities markup may hold, or `null` for one it doesn't know. */
function decode(raw: string): string | null {
  let unknown = false;
  const text = raw.replaceAll(/&(#x[\da-f]+|#\d+|[a-z]+);|&/gi, (match, entity?: string) => {
    if (!entity) {
      unknown = true;
      return match;
    }
    if (entity.startsWith("#")) {
      const code =
        entity[1] === "x" || entity[1] === "X"
          ? Number.parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));
      if (!Number.isInteger(code) || code <= 0 || code > 0x10_ff_ff) {
        unknown = true;
        return match;
      }
      return String.fromCodePoint(code);
    }
    const named = NAMED_ENTITIES.get(entity.toLowerCase());
    if (named === undefined) {
      unknown = true;
      return match;
    }
    return named;
  });
  return unknown ? null : text;
}

/** Escapes text and attribute values alike, as Pele does, so its output comes back unchanged. */
function escapeMarkup(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Whether a value only points inside the diagram: no `url(` but `url(#id)`, and no scheme. */
function staysLocal(value: string): boolean {
  const rest = value.replaceAll(LOCAL_URL, "").toLowerCase();
  return !rest.includes("url(") && !/(?:javascript|data|vbscript)\s*:/.test(rest);
}

function styleAllowed(style: string): boolean {
  return style.split(";").every((declaration) => {
    if (declaration.trim() === "") {
      return true;
    }
    const colon = declaration.indexOf(":");
    if (colon < 0) {
      return false;
    }
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    return (
      (STYLE_PROPERTIES.has(property) || STYLE_VARIABLE.test(property)) &&
      STYLE_VALUE.test(value) &&
      staysLocal(value)
    );
  });
}

function attributeAllowed(name: string, value: string): boolean {
  if (DATA_ATTRIBUTE.test(name)) {
    return true;
  }
  // `fill`, `stroke`, and the rest are read as CSS too, where `\75 rl(` is `url(`: no value
  // Pele writes has a backslash, so none may.
  if (!ATTRIBUTES.has(name) || value.includes("\\") || !staysLocal(value)) {
    return false;
  }
  switch (name) {
    case "xmlns":
      return value === "http://www.w3.org/2000/svg";
    case "id":
    case "aria-labelledby":
    case "aria-describedby":
      return /^[\w-]+$/.test(value);
    case "baseline-shift":
      return value === "sub" || value === "super";
    case "text-decoration":
      return value === "underline";
    case "pointer-events":
      return value === "none";
    case "style":
      return styleAllowed(value);
    default:
      return true;
  }
}

/** One piece of markup: a start tag (maybe self-closing), an end tag, or text. */
const TOKEN =
  /<([A-Za-z][\w:-]*)((?:\s+[^\s"'<>/=]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<\/([A-Za-z][\w:-]*)\s*>|([^<]+)/y;
const ATTRIBUTE = /\s+([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/**
 * The diagram's SVG rebuilt from the elements and attributes it may have, or `null` when it holds
 * anything else or isn't one well-formed `<svg>` element.
 */
export function sanitizeDiagramSvg(svg: string): string | null {
  const input = svg.trim();
  const open: Array<string> = [];
  let output = "";
  let roots = 0;
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < input.length) {
    const match = TOKEN.exec(input);
    if (!match) {
      return null;
    }
    const [, startName, attributes = "", selfClosing, endName, text] = match;
    if (text !== undefined) {
      const decoded = decode(text);
      if (decoded === null || (open.length === 0 && decoded.trim() !== "")) {
        return null;
      }
      output += escapeMarkup(decoded);
      continue;
    }
    if (endName !== undefined) {
      if (open.pop() !== endName) {
        return null;
      }
      output += `</${endName}>`;
      continue;
    }
    const name = startName;
    if (name === undefined || !ELEMENTS.has(name)) {
      return null;
    }
    if (open.length === 0) {
      // One root, and it's the `<svg>`.
      if (name !== "svg" || roots > 0) {
        return null;
      }
      roots++;
    }
    let tag = `<${name}`;
    for (const [, attribute, double, single] of attributes.matchAll(ATTRIBUTE)) {
      const value = decode(double ?? single ?? "");
      if (attribute === undefined || value === null || !attributeAllowed(attribute, value)) {
        return null;
      }
      tag += ` ${attribute}="${escapeMarkup(value)}"`;
    }
    if (selfClosing) {
      output += `${tag}/>`;
    } else {
      output += `${tag}>`;
      open.push(name);
    }
  }
  return open.length === 0 && roots === 1 ? output : null;
}
