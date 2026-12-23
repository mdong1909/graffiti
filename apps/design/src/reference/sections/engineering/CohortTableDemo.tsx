import { CohortTable } from "@graffiti/charts/cohort-table/CohortTable.tsx";
import { ArmchairIcon, ListMagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { seatCohorts, signupCohorts } from "./cohortData.ts";

function SignupRetention() {
  const cohorts = useMemo(() => signupCohorts(), []);
  return (
    <CohortTable
      card={{ title: "Notebooks retention by sign-up week" }}
      cohorts={cohorts}
      noun="user"
      period="week"
      actions={({ cohort }) =>
        cohort
          ? [
              {
                group: "open",
                label: "Open these users",
                icon: ListMagnifyingGlassIcon,
                href: `#users-${cohort.id}`,
              },
            ]
          : []
      }
    />
  );
}

function SeatCounts() {
  const cohorts = useMemo(() => seatCohorts(), []);
  return (
    <CohortTable
      card={{ title: "Paid seats by month joined", icon: ArmchairIcon, color: "violet" }}
      cohorts={cohorts}
      noun="seat"
      period="month"
      initialShow="count"
      initialShading="row"
    />
  );
}

/** The cohort table demo, on made-up data. */
export function CohortTableDemo() {
  return (
    <Entry
      name="CohortTable"
      from="@graffiti/charts/cohort-table/CohortTable.tsx"
      wide
      purpose="Retention, or any count, by cohort and period since it started: a row per start week, oldest first, each cell shaded by its value, the periods still to come left as a hatched triangle, each cohort’s size at the left, and an average row weighted by size. The menu switches between percentages and counts, and between shading each row and the whole table."
      props={[
        ["cohorts", "Each cohort’s start, size, and value per period so far"],
        ["noun, period", "What a cohort is made of and what a period is"],
        [
          "card",
          "Its title, and its mark: people in teal unless given; or a label alone, for none",
        ],
        ["initialShow", "percent or count, to start; the menu switches"],
        ["initialShading", "table or row, to start; the menu switches"],
        ["actions", "A cell’s own menu items, with its cohort"],
        ["selected", "The cell compared with the average, with initialSelected and onSelect"],
      ]}
    >
      <Variant label="12 weekly cohorts of sign-ups, as percentages shaded across the table">
        <SignupRetention />
      </Variant>
      <Variant label="9 monthly cohorts of paid seats, as counts shaded within each row">
        <SeatCounts />
      </Variant>
    </Entry>
  );
}
