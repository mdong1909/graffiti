import { createContext, use } from "react";
import type { ReactNode } from "react";

const InsideLinkContext = createContext(false);

/**
 * Marks what it wraps as already inside a link or control, so a part that links on its own (a
 * person's avatar) stays plain there instead of nesting one link in another. `ListRow`'s link and
 * `InlineReference`'s mark wrap their content in it; an app's own shared links (a tile, a name)
 * do the same.
 */
export function InsideLink({ children }: { children: ReactNode }) {
  return <InsideLinkContext value>{children}</InsideLinkContext>;
}

/** Whether this renders inside an `InsideLink`, where it mustn't be a link of its own. */
export function useInsideLink(): boolean {
  return use(InsideLinkContext);
}
