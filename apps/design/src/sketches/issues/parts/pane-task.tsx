import { Section } from "@graffiti/ui/Section";
import { Button, Group, SegmentedControl, Stack, Text, Title } from "@mantine/core";
import { ArrowsClockwiseIcon, CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { VIEWER } from "../../../estate/settings/people";
import { Composer } from "./composer";
import { FileChips } from "./file-rows";
import {
  BackButton,
  Categories,
  DueMenu,
  FollowButton,
  Followers,
  IssueActivity,
  IssueVisit,
  LinkRows,
  QuietNotice,
} from "./issue-parts";
import type { IssuePaneProps } from "./issue-parts";
import { OwnerMenu } from "./owner-face";
import { StatusPicker } from "./status-button";

import classes from "./issues.module.css";

type Shown = "comments" | "all";

/** One issue as Asana shows a task: Mark complete first, then a row for each field. */
export const TaskPane = ({ issue, desk, onFoundProblem, onBack }: IssuePaneProps) => {
  const { number, title, description, status, visit, links, files } = issue;
  const [shown, setShown] = useState<Shown>("comments");
  const isDone = status === "done";

  return (
    <article className={classes.pane} aria-label={title}>
      <header className={classes.taskBar}>
        <span className={classes.taskBack}>
          <BackButton onClick={onBack} />
        </span>
        {visit ? (
          <Group gap={6} c="dimmed" fz="sm">
            <ArrowsClockwiseIcon size={16} />
            Regular servicing
          </Group>
        ) : (
          <Button
            size="compact-sm"
            variant={isDone ? "light" : "default"}
            color={isDone ? "positive" : undefined}
            leftSection={<CheckIcon size={14} />}
            onClick={() => desk.setStatus(number, isDone ? "todo" : "done")}
          >
            {isDone ? "Completed" : "Mark complete"}
          </Button>
        )}
        <Text size="sm" c="dimmed" ml="auto">
          {`#${number}`}
        </Text>
      </header>

      <div className={classes.paneScroll}>
        <Stack gap="lg" className={classes.paneBody}>
          <Title order={2} size="h2">
            {title}
          </Title>

          <QuietNotice issue={issue} />

          <dl className={classes.fieldRows}>
            <Field label="Owner">
              <OwnerMenu owner={issue.owner} onChange={(next) => desk.setOwner(number, next)} />
            </Field>
            <Field label="Due date">
              <DueMenu issue={issue} desk={desk} isDateOnly />
            </Field>
            {!visit && (
              <Field label="Status">
                <StatusPicker status={status} onChange={(next) => desk.setStatus(number, next)} />
              </Field>
            )}
            {issue.categories.length > 0 && (
              <Field label="Categories" isPlain>
                <Categories issue={issue} />
              </Field>
            )}
          </dl>

          <IssueVisit issue={issue} desk={desk} onFoundProblem={onFoundProblem} />

          {description !== "" && (
            <Section title="Description">
              <Text size="sm" className={classes.description}>
                {description}
              </Text>
            </Section>
          )}

          {links.length > 0 && <LinkRows links={links} />}
          {files.length > 0 && <FileChips names={files} />}

          <Stack gap="md">
            <SegmentedControl<Shown>
              size="xs"
              className={classes.taskSwitch}
              aria-label="Show"
              data={[
                { value: "comments", label: "Comments" },
                { value: "all", label: "All activity" },
              ]}
              value={shown}
              onChange={setShown}
            />
            <IssueActivity issue={issue} desk={desk} isCommentsOnly={shown === "comments"} />
          </Stack>
        </Stack>
      </div>

      <div className={classes.paneFoot}>
        <Composer onSend={(text, sent) => desk.comment(number, text, sent)} />
        {(issue.followers.length > 0 || issue.owner !== VIEWER) && (
          <Group gap="xs" className={classes.taskFollowers}>
            <Text size="xs" c="dimmed">
              Followers
            </Text>
            <Followers issue={issue} />
            <FollowButton issue={issue} desk={desk} />
          </Group>
        )}
      </div>
    </article>
  );
};

type FieldProps = {
  label: string;
  /** Not a button, whose words start inside its padding. */
  isPlain?: boolean;
  children: ReactNode;
};

const Field = ({ label, isPlain = false, children }: FieldProps) => (
  <div>
    <dt>{label}</dt>
    <dd data-plain={isPlain || undefined}>{children}</dd>
  </div>
);
