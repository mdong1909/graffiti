import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { Divider, Group, Stack, Text, Title } from "@mantine/core";
import { ArrowsClockwiseIcon, ListChecksIcon } from "@phosphor-icons/react";

import { Composer } from "./composer";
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

/** One issue read from the top like a post: its title, a line of facts, then the conversation. */
export const ReportPane = ({ issue, desk, onFoundProblem, onBack }: IssuePaneProps) => {
  const { number, title, description, status, visit, links } = issue;

  return (
    <article className={classes.pane} aria-label={title}>
      <PaneHeader
        icon={visit ? ArrowsClockwiseIcon : ListChecksIcon}
        color="indigo"
        title={`#${number}`}
        summary={
          visit ? (
            "Regular servicing"
          ) : (
            <StatusPicker status={status} onChange={(next) => desk.setStatus(number, next)} />
          )
        }
        actions={
          <Group gap="xs" wrap="nowrap">
            <Followers issue={issue} />
            <FollowButton issue={issue} desk={desk} />
          </Group>
        }
        back={<BackButton onClick={onBack} />}
      />

      <div className={classes.paneScroll}>
        <Stack gap="lg" className={classes.paneBody}>
          <Stack gap={8}>
            <Title order={2} size="h2">
              {title}
            </Title>
            <Group gap="xs" className={classes.byline}>
              <OwnerMenu owner={issue.owner} onChange={(next) => desk.setOwner(number, next)} />
              <DueMenu issue={issue} desk={desk} />
              <Categories issue={issue} />
            </Group>
          </Stack>

          <QuietNotice issue={issue} />
          <IssueVisit issue={issue} desk={desk} onFoundProblem={onFoundProblem} />
          {description !== "" && <Text className={classes.description}>{description}</Text>}
          {links.length > 0 && <LinkRows links={links} />}
          <Divider />
          <IssueActivity issue={issue} desk={desk} />
        </Stack>
      </div>

      <div className={classes.paneFoot}>
        <Composer onSend={(text, files) => desk.comment(number, text, files)} />
      </div>
    </article>
  );
};
