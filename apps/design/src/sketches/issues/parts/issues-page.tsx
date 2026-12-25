import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { Disclosure } from "@graffiti/ui/Disclosure";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { Section } from "@graffiti/ui/Section";
import { Group, Stack, Switch, VisuallyHidden } from "@mantine/core";
import { ListChecksIcon, TagIcon, UserIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PEOPLE } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { groupIssues } from "./estate-issues";
import type { Issue } from "./estate-issues";
import { IssueDesk, useIssueDesk } from "./issue-desk";
import { IssueRows } from "./issue-rows";
import { IssueTable } from "./issue-table";
import { NewIssueLine } from "./new-issue-line";
import { EMPTY_DRAFT, useIssues } from "./use-issues";

type IssuesPageProps = {
  look?: "rows" | "columns";
};

/** Every issue: what has gone quiet, the open ones, regular servicing, then what's done. */
export const IssuesPage = ({ look = "rows" }: IssuesPageProps) => {
  const desk = useIssues();
  const panels = useIssueDesk();
  const [owners, setOwners] = useState<ReadonlyArray<string>>([]);
  const [categories, setCategories] = useState<ReadonlyArray<string>>([]);
  const [showsServicing, setShowsServicing] = useState(true);
  const [showsDone, setShowsDone] = useState(false);

  const picked = desk.issues.filter(
    (issue) =>
      (owners.length === 0 || owners.includes(issue.owner)) &&
      (categories.length === 0 || issue.categories.some((name) => categories.includes(name))),
  );
  const { quiet, open, servicing, done } = groupIssues(picked, TODAY);

  const groups = [
    { title: "Gone quiet", issues: quiet },
    { title: "Open", issues: open },
    { title: "Regular servicing", issues: showsServicing ? servicing : [] },
  ].filter(({ issues }) => issues.length > 0);

  const shown = [...groups.flatMap(({ issues }) => issues), ...(showsDone ? done : [])];

  /** Shows it too, whatever the list was showing. */
  const onCreate = (title: string) => {
    setOwners([]);
    setCategories([]);
    desk.create({ ...EMPTY_DRAFT, title });
  };

  return (
    <>
      <TilesPage>
        <Stack gap="lg">
          <Group gap="xs">
            <VisuallyHidden component="h1">Issues</VisuallyHidden>
            <FilterButtons
              filters={[
                {
                  label: "Owner",
                  icon: UserIcon,
                  options: PEOPLE.map(({ name }) => ({
                    value: name,
                    label: name,
                    count: countUnfinished(desk.issues, ({ owner }) => owner === name),
                  })),
                  value: owners,
                  onChange: setOwners,
                  isMultiple: true,
                },
                {
                  label: "Category",
                  icon: TagIcon,
                  options: listCategories(desk.issues).map((name) => ({
                    value: name,
                    label: name,
                    count: countUnfinished(desk.issues, (issue) => issue.categories.includes(name)),
                  })),
                  value: categories,
                  onChange: setCategories,
                  isMultiple: true,
                },
              ]}
            />
            <Switch
              size="xs"
              label="Servicing"
              checked={showsServicing}
              onChange={(event) => setShowsServicing(event.currentTarget.checked)}
            />
          </Group>

          <NewIssueLine onCreate={onCreate} />

          {groups.length === 0 && (
            <EmptyNote icon={ListChecksIcon} bordered>
              Nothing open here
            </EmptyNote>
          )}

          {look === "columns"
            ? groups.length > 0 && (
                <IssueTable
                  groups={groups}
                  onOpen={panels.onOpenChange}
                  onStatus={desk.setStatus}
                />
              )
            : groups.map(({ title, issues }) => (
                <Section key={title} title={title}>
                  <IssueRows
                    issues={issues}
                    onOpen={panels.onOpenChange}
                    onStatus={desk.setStatus}
                  />
                </Section>
              ))}

          {done.length > 0 && (
            <Stack gap="xs">
              <Disclosure
                label={showsDone ? "Hide done" : `Show ${done.length} done`}
                opened={showsDone}
                onChange={setShowsDone}
              />
              {showsDone && (
                <IssueRows issues={done} onOpen={panels.onOpenChange} onStatus={desk.setStatus} />
              )}
            </Stack>
          )}
        </Stack>
      </TilesPage>

      <IssueDesk desk={desk} shown={shown} {...panels} />
    </>
  );
};

export const countUnfinished = (issues: ReadonlyArray<Issue>, matches: (issue: Issue) => boolean) =>
  issues.filter((issue) => issue.status !== "done" && matches(issue)).length;

export const listCategories = (issues: ReadonlyArray<Issue>) =>
  [...new Set(issues.flatMap(({ categories }) => categories))].toSorted();
