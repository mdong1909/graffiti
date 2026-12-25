import { ListChecksIcon } from "@phosphor-icons/react";

import { PEOPLE } from "../../estate/settings/people";
import type { SettingsArea } from "../../estate/settings/settings";
import { TEAM_AREAS } from "../../estate/settings/settings";
import { TeamSettings } from "../../estate/settings/team-settings";
import type { SketchInfo } from "../sketch";
import { DEFAULT_OWNER } from "./parts/estate-issues";

export const sketch: SketchInfo = {
  title: "Who gets new issues",
  summary:
    "The estate settings, with an Issues section to pick the agent, usually the condo manager, who owns every new issue until it’s given to someone else.",
  tradeOff: "One agent gets everything, so they have to pass on what isn’t theirs.",
  status: "approved",
  order: 35,
};

const ISSUES_AREA: SettingsArea = {
  id: "issues",
  label: "Issues",
  icon: ListChecksIcon,
  settings: [
    {
      key: "issueOwner",
      label: "New issues go to",
      description: "The agent who owns an issue until it’s given to someone else.",
      kind: "choice",
      options: PEOPLE.flatMap(({ name, role }) => (role === "Agent" ? [name] : [])),
      initial: DEFAULT_OWNER,
      standard: null,
    },
  ],
};

const AREAS = [ISSUES_AREA, ...TEAM_AREAS];

export const Sketch = () => <TeamSettings areas={AREAS} />;
