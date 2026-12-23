import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { ChartLegend } from "@graffiti/charts/ChartLegend.tsx";
import { CodeChurn } from "@graffiti/charts/code-churn/CodeChurn.tsx";
import { ChartLink } from "@graffiti/charts/core/link.tsx";
import { Treemap } from "@graffiti/charts/treemap/Treemap.tsx";
import { Stack } from "@mantine/core";
import { ArrowSquareOutIcon, TreeStructureIcon, WavesIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  CHURN_PERIODS,
  CHURN_ROOT,
  CHURN_START,
  CHURN_TREEMAP,
  RECENCY_STEPS,
  WEEK,
} from "./codeChurnData.ts";

/** Two years of a made-up repository, opened from the root. */
function RepoChurn({ initialFolder }: { initialFolder?: string }): ReactElement {
  return (
    <CodeChurn
      card={{ title: "Where relay changes", icon: WavesIcon, color: "teal" }}
      root={CHURN_ROOT}
      start={CHURN_START}
      step={WEEK}
      periods={CHURN_PERIODS}
      initialFolder={initialFolder}
      actions={(folder) => [
        {
          group: "open",
          label: "Open on the code host",
          icon: ArrowSquareOutIcon,
          href: `https://code.example.com/relay/tree/main/${folder.id.replace(/^relay\/?/, "")}`,
        },
      ]}
    />
  );
}

/** The churn chart beside a treemap of the same files: picking a file opens its folder. */
function LinkedChurn(): ReactElement {
  return (
    <ChartLink>
      <Stack gap="var(--graffiti-section-gap)">
        <ChartCard
          title="relay’s files, by lines changed lately"
          icon={TreeStructureIcon}
          color="violet"
        >
          <Treemap
            root={CHURN_TREEMAP}
            label="relay’s files"
            unit="lines"
            height={240}
            levels={2}
          />
          <ChartLegend
            align="start"
            ramp={{
              scale: "heat",
              empty: true,
              title: "Changed in the last 12 weeks",
              steps: RECENCY_STEPS,
              to: RECENCY_STEPS.at(-1),
            }}
          />
        </ChartCard>
        <RepoChurn />
      </Stack>
    </ChartLink>
  );
}

/** The code churn demo, on a made-up repository. */
export function CodeChurnDemo() {
  return (
    <Entry
      name="CodeChurn"
      from="@graffiti/charts/code-churn/CodeChurn.tsx"
      wide
      purpose="Shows where a repository changes and how old its code is, week by week: lines changed per folder as stacked areas or a stream, and the folder’s lines by the quarter they were last changed. Click a folder’s band to open it and the breadcrumbs to go back, hover for each week’s numbers, and use the menu to switch to a stream or show code age as shares. Inside a ChartLink, picking a file in a Treemap of the same paths opens its folder."
      props={[
        [
          "root",
          "Folders by path, each leaf with its lines changed a week and its lines by period",
        ],
        ["start, step", "When the first week starts, and a week in milliseconds"],
        ["periods", "The periods age counts lines by, oldest first"],
        ["card, label", "A card with its title, or a name for a chart drawn bare"],
        ["actions", "A folder’s own actions, like opening it on the code host"],
        ["initialFolder", "The folder it opens at"],
        ["selected, initialSelected, onSelect", "The picked folder, by its path"],
      ]}
    >
      <Variant label="two years, by folder">
        <RepoChurn />
      </Variant>
      <Variant label="linked to a treemap of the same files">
        <LinkedChurn />
      </Variant>
    </Entry>
  );
}
