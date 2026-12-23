import { Badge } from "@graffiti/ui/Badge";
import { usePlaceholder } from "@graffiti/ui/loading/Placeholder";
import { useContext, useEffect } from "react";
import type { ReactNode } from "react";
import type { RouteUrl } from "void/routes";

import { Section } from "../Section.tsx";
import type { SectionSource } from "../services/SourceLink.tsx";
import { HomeNewPanels, HomePanelSection, homePanelSectionId } from "./panelSection.ts";

import classes from "./HomeSection.module.css";

/**
 * A homepage panel: Graffiti's `Section`, with its heading, its link to the whole thing (`href`
 * or `onClick`, rather than a separate "See all"), its `source`, its spacing, and its card. The
 * panel renders only what goes in the card: by default the card pads it by the theme's
 * `--graffiti-card-padding`; `card="flush"` lets content that reaches the card's edges (a
 * `RowList`, an `EmptyNote`, parts divided by hairlines) fill it, its parts divided like a
 * `Section`'s card; `card={false}` draws no card, for content that is cards of its own (tiles)
 * or a `Notice` in the card's place. On the board
 * its id is the panel's (`homePanelSectionId`), the same while it loads, once it's in, and if it
 * fails; `id` is only for one drawn elsewhere. It marks itself as a navigation area under that
 * id, so links followed from it count toward the panel. A panel the board marks new
 * (`HomeNewPanels`) shows New after its heading, with why it's there as the tip, and tells the
 * board once it's been on screen for `SEEN_AFTER_MS`; the mark stays for the rest of the visit.
 */
export function HomeSection({
  id,
  title,
  href,
  onClick,
  source,
  card = "padded",
  className,
  children,
}: {
  id?: string | undefined;
  title: string;
  href?: RouteUrl | undefined;
  onClick?: (() => void) | undefined;
  source?: SectionSource | undefined;
  /** How the panel's content sits in its card: padded, reaching its edges, or with no card. */
  card?: "padded" | "flush" | false | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  const panel = useContext(HomePanelSection);
  const sectionId = panel ? homePanelSectionId(panel) : id;
  const fresh = useContext(HomeNewPanels);
  const isNew = panel !== null && fresh !== null && fresh.panels.has(panel);
  const seen = fresh?.seen;
  const placeholder = usePlaceholder();
  useEffect(() => {
    const element = isNew && sectionId ? document.getElementById(sectionId) : null;
    if (!element || !panel || !seen) {
      return;
    }
    return whenOnScreen(element, SEEN_AFTER_MS, () => seen(panel));
  }, [isNew, sectionId, panel, seen]);
  return (
    <Section
      id={sectionId}
      title={title}
      href={href}
      onClick={onClick}
      source={source}
      badge={
        isNew && (
          <Badge size="xs" tone="info" tip={fresh.tip}>
            New
          </Badge>
        )
      }
      card={card !== false}
      className={className}
      data-nav-source={sectionId}
      data-placeholder={placeholder || undefined}
    >
      {card === "padded" ? <div className={classes.padded}>{children}</div> : children}
    </Section>
  );
}

/** How long a new panel is on screen before it counts as seen. */
const SEEN_AFTER_MS = 2000;

/**
 * Calls `then` once `element` has been on screen for `ms`: half of it in view, or half the window
 * for one taller than that. Returns what stops watching.
 */
function whenOnScreen(element: Element, ms: number, then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new IntersectionObserver(
    ([entry]) => {
      const shown =
        entry !== undefined &&
        entry.intersectionRect.height >=
          Math.min(entry.boundingClientRect.height, window.innerHeight) / 2;
      if (!shown) {
        clearTimeout(timer);
        timer = undefined;
      } else if (timer === undefined) {
        timer = setTimeout(() => {
          observer.disconnect();
          then();
        }, ms);
      }
    },
    { threshold: Array.from({ length: 11 }, (_, step) => step / 10) },
  );
  observer.observe(element);
  return () => {
    observer.disconnect();
    clearTimeout(timer);
  };
}
