import type { HiddenTools } from "../../shared/hidden-tools.ts";
import { HOME_PANEL_IDS, panelsIn } from "../../shared/home-layout.ts";
import type { HomeColumns, HomePanelId } from "../../shared/home-layout.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";
import { useHiddenTools } from "../hiddenTools.ts";
import { useUnavailableServices } from "../services/useUnavailableServices.ts";
import { panelAvailable, panelLoads, toHomePanel } from "./defineHomePanel.ts";
import type { HomePanel, HomePanelDefinition } from "./defineHomePanel.ts";

export { defineHomePanel, panelColumns } from "./defineHomePanel.ts";
export type { HomePanel, HomePanelDefinition } from "./defineHomePanel.ts";

/**
 * Every panel the homepage can show, each defined once with `defineHomePanel(...)` in its own
 * file: `src/client/home/panels/<id>.tsx`, or `home-panel.tsx` in a tool's folder. Which ones a
 * person sees, and where, is their layout (`src/shared/home-layout.ts`). A panel renders its own
 * `HomeSection`, and renders nothing when it has nothing for this person, which edit mode
 * explains in its place.
 */
const modules = import.meta.glob<HomePanelDefinition>(
  ["./panels/*.tsx", "../../tools/*/home-panel.tsx"],
  { eager: true, import: "default" },
);

/** The panels found, by id. */
export const HOME_PANELS: HomePanels = Object.fromEntries(
  Object.values(modules).map((definition) => [definition.id, toHomePanel(definition)]),
);

/** The homepage's panels by id, without those a page leaves out. */
export type HomePanels = Partial<Record<HomePanelId, HomePanel>>;

/**
 * The panels a page can show: every one found but those needing a service Graffiti can't use here
 * (`services`), and those of a tool admins hid (`tool`), which are left out as if they didn't
 * exist.
 */
export function homePanelsHere(
  unavailable: ReadonlyArray<ServiceId>,
  hidden: HiddenTools,
): HomePanels {
  if (unavailable.length === 0 && hidden.hrefs.length === 0) {
    return HOME_PANELS;
  }
  return Object.fromEntries(
    Object.entries(HOME_PANELS).filter(([, panel]) => panelAvailable(panel, unavailable, hidden)),
  );
}

/** The panels this page can show (`homePanelsHere`). */
export function useHomePanels(): HomePanels {
  return homePanelsHere(useUnavailableServices(), useHiddenTools());
}

/** The ones of `panels` that `columns` holds, in `HOME_PANEL_IDS` order. */
function panelsShown(columns: HomeColumns, panels: HomePanels): ReadonlyArray<HomePanel> {
  const held = new Set(panelsIn(columns));
  return HOME_PANEL_IDS.flatMap((id) => (held.has(id) ? (panels[id] ?? []) : []));
}

/** What the ones of `panels` in `columns` need, which the loader fetches for the page (`panelLoads`). */
export function homePanelLoads(columns: HomeColumns, panels: HomePanels) {
  return panelLoads(panelsShown(columns, panels), "request");
}

/** The slow parts of the ones of `panels` in `columns`, which only the browser fetches. */
export function laterPanelLoads(columns: HomeColumns, panels: HomePanels) {
  return panelLoads(panelsShown(columns, panels), "laterRequest");
}
