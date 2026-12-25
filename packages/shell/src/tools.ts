import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";

export type SidebarPosition = "top" | "bottom" | "hidden";

/** How far along a tool is when it isn't ready: not built yet, or working but unpolished. */
export type ToolStage = "soon" | "alpha";

/**
 * Copy in a definition: a function that words it each time it's shown, never a string worded as
 * the module loads, before fbtee is set up and in whatever locale was current.
 */
export type ToolCopy = () => string;

export interface AlphaStage {
  /** What's missing or rough, a short sentence each, shown when someone clicks the Alpha badge. */
  reasons: [ToolCopy, ...Array<ToolCopy>];
}

export interface ComingSoon {
  /** What the tool will do, a sentence or two for its page. */
  pitch: ToolCopy;
  /** Where to go in the meantime, if anywhere, and what to call it: "Open the wiki". */
  link?: { url: string; label: ToolCopy } | undefined;
}

/**
 * What every app's tools have. An app extends it with fields of its own (Graffiti's search and
 * notifications) and declares each tool in `src/tools/<slug>/tool.ts`.
 */
export interface BaseTool {
  name: ToolCopy;
  description: ToolCopy;
  /** Entry-point route for tools that have a fixed landing page in the sidebar and search. */
  href?: string | undefined;
  /**
   * @deprecated Ignored. Pass `pageTool` the pattern of the page Void matched (`useShownPage()`,
   * `matchPage(href)`), which follows rewrites like `/~username`, and delete this.
   */
  match?: ((pathname: string) => boolean) | undefined;
  /**
   * Its home is a list that stays beside whatever is open from it (`SplitView`), so the header
   * shows a way back to it only on a phone, where the two take turns.
   */
  listBeside?: boolean | undefined;
  icon: Icon;
  /** The tool's color, a Mantine color name, for its tile, header icon, and active sidebar entry. */
  color?: ToolColor | undefined;
  keywords?: Array<string> | undefined;
  /** Optional sort order in the sidebar and search; ties break alphabetically by name. */
  order?: number | undefined;
  /** Where this tool appears in the sidebar. Defaults to `"top"` when `href` is set. */
  sidebar?: SidebarPosition | undefined;
  /** Not built yet: shown everywhere tools are, marked Soon, after the tools that work. */
  comingSoon?: ComingSoon | undefined;
  /**
   * Works, but isn't polished: shown in its usual place, marked Alpha, with its reasons, or `true` for only the word.
   */
  alpha?: AlphaStage | true | undefined;
}

/** A tool's stage, or null once it's ready. Coming soon wins if a tool sets both. */
export function toolStage(tool: Pick<BaseTool, "comingSoon" | "alpha">): ToolStage | null {
  if (tool.comingSoon) {
    return "soon";
  }
  return tool.alpha ? "alpha" : null;
}

/**
 * Tools that aren't built yet after every tool that is, then by `order`, then by name in the
 * reader's language. It words each name, so sort when a list is shown, never as a module loads.
 */
export function compareTools(a: BaseTool, b: BaseTool): number {
  return (
    Number(Boolean(a.comingSoon)) - Number(Boolean(b.comingSoon)) ||
    (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY) ||
    a.name().localeCompare(b.name())
  );
}

/** The folder a `tool.ts` sits in, from its glob key: `./wiki/tool.ts` is `wiki`. */
export function toolSlug(path: string): string {
  return path.split("/").at(-2) ?? path;
}

/**
 * Tools whose name, description, or keywords contain `query`. When it is blank, every tool but
 * those hidden from the sidebar, which only turn up when searched for.
 */
export function searchTools<T extends BaseTool>(tools: ReadonlyArray<T>, query: string): Array<T> {
  const q = query.trim().toLowerCase();
  if (!q) {
    return tools.filter((tool) => tool.sidebar !== "hidden");
  }
  return tools.filter((tool) =>
    [tool.name(), tool.description(), ...(tool.keywords ?? [])].some((text) =>
      text.toLowerCase().includes(q),
    ),
  );
}

/**
 * The tool a page belongs to, or null on the homepage: the first whose `href` is the page's path
 * or a parent of it. Pass the pattern of the page Void matched (`useShownPage()?.pattern`,
 * `matchPage(href)?.pattern`), so a rewritten address like `/~username` finds the tool its page
 * file sits under.
 */
export function pageTool<T extends BaseTool>(tools: ReadonlyArray<T>, pathname: string): T | null {
  if (pathname === "/" || pathname === "") {
    return null;
  }
  return (
    tools.find(
      (tool) =>
        tool.href !== undefined && (pathname === tool.href || pathname.startsWith(`${tool.href}/`)),
    ) ?? null
  );
}

/** One tool and the folder it was found in. */
export interface ToolEntry<T> {
  id: string;
  tool: T;
}

/**
 * Every tool an app found with `import.meta.glob("./*\/tool.ts", { eager: true, import: "default" })`,
 * in order, each with its folder's name.
 */
export function toolEntries<T extends BaseTool>(modules: Record<string, T>): Array<ToolEntry<T>> {
  return Object.entries(modules)
    .map(([path, tool]) => ({ id: toolSlug(path), tool }))
    .sort((a, b) => compareTools(a.tool, b.tool));
}
