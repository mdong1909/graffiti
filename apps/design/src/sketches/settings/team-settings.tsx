import { TEAM_AREAS } from "../../estate/settings/settings";
import { TeamSettings } from "../../estate/settings/team-settings";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Estate settings",
  summary:
    "Gravity’s page with every control ready to use, and one bar that saves them all, members included. A member’s row opens to manage their account.",
  tradeOff:
    "Changing several is quick, but nothing says who changed what, and leaving can lose your edits.",
  status: "approved",
  order: 1,
};

export const Sketch = () => <TeamSettings areas={TEAM_AREAS} />;
