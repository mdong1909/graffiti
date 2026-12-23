import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { PulseIcon } from "@phosphor-icons/react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";

import classes from "./header-icon.module.css";

export const sketch: SketchInfo = {
  title: "Header icon",
  summary: "Pointing at the icon sways its tree one way and back until it settles.",
  tradeOff: "It suits a tree, but shares only the hover with Gravity.",
  status: "approved",
  order: 4,
};

export const Sketch = () => {
  const { pathname } = useShownUrl();

  return (
    <PageColumn
      title="Header icon"
      description="Point at the icon in the bar, or at the large one."
    >
      <div className={classes.header}>
        <AppHeader
          app={{ name: "Graffiti", home: pathname }}
          brand={<GraffitiMark swayOnHover />}
          tool={TOOL}
        />
      </div>

      <div className={classes.large}>
        <GraffitiMark size="lg" swayOnHover className={classes.mark} />
      </div>
    </PageColumn>
  );
};

const TOOL = { name: () => "Feed", icon: PulseIcon, color: "pink" } as const;
