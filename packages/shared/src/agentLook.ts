import type { Icon } from "@phosphor-icons/react";

import type { ToolColor } from "./theme/color.ts";

/**
 * What an agent looks like, from the app's own catalog: its logo (`icon`, or a `letter` for a
 * family with none), its `color`, a `picture` (an image URL) when its role has one, and the
 * `label` read out for it. An agent in a role looks like the role, with its model's look as its
 * face's corner; otherwise it looks like its model. `AgentFace` draws it and `AgentName` takes its
 * color, so the face and the name can't disagree. An unknown model has no logo or color
 * (`UNKNOWN_AGENT`): a gray robot, and its name in the default text color.
 */
export type AgentLook = {
  readonly icon?: Icon | undefined;
  readonly letter?: string | undefined;
  readonly color?: ToolColor | "gray" | undefined;
  readonly picture?: string | undefined;
  readonly label?: string | undefined;
};

/** An agent whose model isn't known yet, as before the harness says which. */
export const UNKNOWN_AGENT: AgentLook = {};
