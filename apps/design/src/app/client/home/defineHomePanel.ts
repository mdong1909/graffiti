import type { View } from "@nkzw/fate";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { HomeFeed, JiraList, Viewer } from "../../records.ts";
import { isHiddenTool } from "../../shared/hidden-tools.ts";
import type { HiddenTools } from "../../shared/hidden-tools.ts";
import type { HomeColumn, HomePanelId, PanelTileRows } from "../../shared/home-layout.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";
import type { NavTool, ToolColor } from "../../tools/registry.ts";
import type { IssueListName } from "../../tools/tickets/jql.ts";
import { serviceState } from "../services/serviceRows.ts";
import type { AccountStatus } from "../services/serviceRows.ts";

/** A view of the viewer that a panel requests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any selection of the viewer
export type HomePanelView = View<Viewer, any>;

/** A view of what every homepage shows alike (`HomeFeed`), followed live, that a panel requests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any selection of the feed
export type HomeFeedPanelView = View<HomeFeed, any>;

/** A view of one of the viewer's Jira lists (`team`, `assigned`), for panels drawn from Tickets. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any selection of the list
export type HomeJiraListPanelView = View<JiraList, any>;

/**
 * A panel's own request: a view of the viewer; with `root: "homeFeed"`, of the homepage feed, for
 * data that's the same for everyone and changes while the page is open; or with
 * `root: "jiraList"`, of one of the viewer's Jira lists.
 */
export type HomePanelRequest =
  | { root?: "viewer"; view: HomePanelView }
  | { root: "homeFeed"; view: HomeFeedPanelView }
  | { root: "jiraList"; id: IssueListName; view: HomeJiraListPanelView };

/**
 * A panel's copy, worded when it's read rather than as its module loads, so it follows the
 * locale and needs no translation set up at import.
 */
export type HomePanelCopy = () => string;

interface HomePanelBase {
  /** Its id in saved layouts, from `HOME_PANEL_IDS`. Never changes once saved layouts hold it. */
  id: HomePanelId;
  title: HomePanelCopy;
  /** One line for edit mode's list of panels to add. */
  description: HomePanelCopy;
  icon: Icon;
  /** Its icon chip's color on tiles (Add panel, the welcome's gallery), usually its tool's. */
  color: ToolColor;
  /**
   * The tool it belongs to, by href: hiding that tool (`tools.hidden`) hides the panel. Null for
   * the homepage's own panels (Pinned, Recent, Time zones) and those weaving many tools together
   * (You, Your team).
   */
  tool: NavTool["href"] | null;
  /** `wide` panels are tile grids that run the page's width, so they stay in the top row. */
  wide?: boolean;
  /** Edit mode's note when the panel has nothing to show this person. */
  emptyNote?: HomePanelCopy;
  /**
   * The services it can't show anything without. Where Graffiti can't use one of them, the panel
   * is left out everywhere (the homepage, Add panel, the welcome's gallery), as if it didn't
   * exist, so nothing mentions the service. Leave out services it can do without.
   */
  services?: ReadonlyArray<ServiceId>;
  /**
   * How many rows a panel with a list shows unless the person picks another count, which they
   * can only for panels that set it: on the panel's card while customizing, or Rows in its menu.
   * The panel reads the count with `usePanelRows()` and shows that many, or all it has when
   * there are fewer. At most `MAX_PANEL_ROWS`.
   */
  rows?: number;
  /**
   * Set instead of `rows` by a panel that shows a grid of tiles: how many rows of tiles it shows
   * unless the person picks another (`PANEL_TILE_ROW_CHOICES`), each as many tiles as the grid has
   * columns at the current width. The panel reads it with `usePanelTileRows()` and draws its tiles
   * in `PanelTiles`.
   */
  tileRows?: PanelTileRows;
  /**
   * What the panel shows, which the homepage's loader fetches for anyone who has it. In
   * within a moment, it's in the server's page. Otherwise the panel is late: the page arrives with
   * its placeholder, and the browser loads it. Either way the panel is the same, and
   * reads it with `useRequest(request, useHomeRequestOptions())`.
   */
  request?: HomePanelRequest;
  /**
   * A slow part the server never fetches, since it asks several services for itself and would
   * take the few connections the other panels need. It loads in the browser once the page shows:
   * the panel reads it with `LATER_REQUEST_OPTIONS`, under a `clientOnly` `Pending`. The shell
   * warms both requests, so going home shows them at once.
   */
  laterRequest?: HomePanelRequest;
  /**
   * The panel itself given no data, for one whose content is neither rows nor tiles, so it's drawn
   * at about its size while it loads. Without it the board draws `rows` or `tileRows` as bars.
   */
  loading?: () => ReactNode;
  /**
   * The panel's body drawn from simulated data, for `PanelPreview` in Add panel and the preset
   * picker's miniatures, so a panel previews alike whether or not its source has anything for
   * this person. Fixed rows written out beside the panel, with the fictional people of
   * `preview/previewPeople.ts` and nothing read from the clock, so it's the same every time. The
   * homepage itself never draws it.
   */
  preview: () => ReactNode;
}

export interface HomePanelDefinition extends HomePanelBase {
  /** Whether it reads nothing about the viewer, so it's shown signed out too. */
  signedOut?: boolean;
  render: () => ReactNode;
}

/**
 * One homepage panel, everything about it in one place. Each lives in its own file in
 * `src/client/home/panels/` (or a tool's `home-panel.tsx`), exported as default, and
 * `src/client/home/panels.ts` finds it. Its id also goes in `HOME_PANEL_IDS`, the list saved
 * layouts are checked against.
 */
export function defineHomePanel(definition: HomePanelDefinition): HomePanelDefinition {
  return definition;
}

/**
 * Whether `panel` can show here: none of the services it needs is one Graffiti can't use, and
 * admins haven't hidden its tool.
 */
export function panelAvailable(
  panel: { services?: ReadonlyArray<ServiceId>; tool: string | null },
  unavailable: ReadonlyArray<string>,
  hidden: HiddenTools,
): boolean {
  return (
    !panel.services?.some((service) => unavailable.includes(service)) &&
    !isHiddenTool(hidden, panel.tool)
  );
}

/**
 * The service `panel` needs that the viewer hasn't connected yet, the one connecting fixes (a
 * service read through another names that one), or null when it needs none. Arguments as
 * `serviceState` takes them; while `accounts` load, account services count as connected.
 */
export function panelNeeds(
  panel: { services?: ReadonlyArray<ServiceId> },
  unconnected: ReadonlyArray<string>,
  unavailable: ReadonlyArray<string>,
  accounts: ReadonlyArray<AccountStatus> | null,
): ServiceId | null {
  for (const service of panel.services ?? []) {
    const row = serviceState(service, unconnected, unavailable, accounts);
    if (row.state === "connect") {
      return row.connect;
    }
  }
  return null;
}

/** The columns a panel may go in. */
export function panelColumns(panel: { wide?: boolean }): ReadonlyArray<HomeColumn> {
  return panel.wide ? ["top"] : ["main", "side"];
}

/** A panel as the board uses it: rendered for someone signed in, or for anyone. */
export interface HomePanel extends HomePanelBase {
  render: (signedIn: boolean) => ReactNode;
}

/** A definition as the board uses it: one that needs a viewer renders nothing signed out. */
export function toHomePanel(definition: HomePanelDefinition): HomePanel {
  const { signedOut = false, render, ...rest } = definition;
  return {
    ...rest,
    render: (signedIn) => (signedIn || signedOut ? render() : null),
  };
}

/** The request a panel's own request makes, under the root it reads. */
function panelRequest(
  request: HomePanelRequest,
):
  | { viewer: { view: HomePanelView } }
  | { homeFeed: { view: HomeFeedPanelView } }
  | { jiraList: { id: IssueListName; view: HomeJiraListPanelView } } {
  switch (request.root) {
    case "homeFeed":
      return { homeFeed: { view: request.view } };
    case "jiraList":
      return { jiraList: { id: request.id, view: request.view } };
    default:
      return { viewer: { view: request.view } };
  }
}

/** Everything a panel reads, for its Try again to read again; null when it reads nothing. */
export function panelReads({
  request,
  laterRequest,
}: Pick<HomePanel, "request" | "laterRequest">): ReadonlyArray<
  ReturnType<typeof panelRequest>
> | null {
  const reads = [request, laterRequest].flatMap((asked) => (asked ? [panelRequest(asked)] : []));
  return reads.length > 0 ? reads : null;
}

/** Whether two panels ask for the same thing: one view, of one record. */
function sameRequest(a: HomePanelRequest, b: HomePanelRequest): boolean {
  return (
    a.view === b.view &&
    (a.root ?? "viewer") === (b.root ?? "viewer") &&
    (a.root === "jiraList" ? a.id : null) === (b.root === "jiraList" ? b.id : null)
  );
}

/** One request the homepage's panels make, and which of them it's for. */
export interface HomePanelLoad {
  panels: ReadonlyArray<HomePanelId>;
  request: ReturnType<typeof panelRequest>;
}

/**
 * The requests of `panels`, each once with every panel that reads it: `request`, which the loader
 * fetches, or `laterRequest`, which only the browser does.
 */
export function panelLoads(
  panels: ReadonlyArray<Pick<HomePanel, "id" | "request" | "laterRequest">>,
  which: "request" | "laterRequest",
): ReadonlyArray<HomePanelLoad> {
  const loads: Array<{ asked: HomePanelRequest; panels: Array<HomePanelId> }> = [];
  for (const panel of panels) {
    const asked = panel[which];
    const load = asked && loads.find((other) => sameRequest(other.asked, asked));
    if (load) {
      load.panels.push(panel.id);
    } else if (asked) {
      loads.push({ asked, panels: [panel.id] });
    }
  }
  return loads.map(({ asked, panels: readers }) => ({
    panels: readers,
    request: panelRequest(asked),
  }));
}
