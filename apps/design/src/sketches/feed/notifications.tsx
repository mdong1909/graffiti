import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { UnreadMark } from "@graffiti/ui/UnreadMark";
import { Box, Paper } from "@mantine/core";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import { TOOLS } from "../../tools";
import type { SketchInfo } from "../sketch";
import { ASKS, EstateBell, NEWS } from "./parts/estate-bell";

export const sketch: SketchInfo = {
  title: "Notifications",
  summary:
    "A bell in the header lists what waits for you, then a line for each thing with news. A dot marks each tool with news.",
  tradeOff:
    "What was said only shows once a row is opened, and it only reaches someone who has the app open.",
  status: "mirror",
  order: 2,
};

export const Sketch = () => {
  const { pathname } = useShownUrl();
  const [hasRead, setHasRead] = useState(false);

  return (
    <PageColumn
      title="Notifications"
      description="Open the bell: the count and the dots clear, and what was new stays marked until it’s opened again. What needs you stays until it’s done."
    >
      <Paper withBorder>
        <AppHeader
          app={{ name: "Graffiti", home: pathname }}
          brand={<GraffitiMark />}
          end={<EstateBell onRead={() => setHasRead(true)} />}
        />

        <Box p="xs" maw={240} data-expanded="true">
          {TOOLS.filter(({ slug }) => SHOWN.has(slug)).map(({ slug, name, icon, color }) => (
            <SidebarLink
              key={slug}
              href={`/tools/${slug}`}
              name={name}
              icon={icon}
              color={color}
              expanded
              mark={(face) => (
                <UnreadMark
                  isUnread={
                    !hasRead &&
                    [...ASKS, ...NEWS].some((each) => each.slug === slug && each.newCount > 0)
                  }
                >
                  {face}
                </UnreadMark>
              )}
            />
          ))}
        </Box>
      </Paper>
    </PageColumn>
  );
};

const SHOWN = new Set(["feed", "files", "issues", "tenders"]);
