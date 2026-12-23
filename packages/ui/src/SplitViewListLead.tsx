import { createContext } from "react";
import type { ReactNode } from "react";

/**
 * What leads every `SplitView` list column inside it, above the list and scrolling with it, set
 * by an app around a page rather than by each page: what's new from the tool, say. Nothing by
 * default.
 */
export const SplitViewListLead = createContext<ReactNode>(null);
