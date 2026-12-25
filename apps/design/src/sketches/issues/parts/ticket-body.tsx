import { Section } from "@graffiti/ui/Section";
import { Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { joinNames } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { findEquipment } from "../../equipment/parts/estate-equipment";
import { FileChips } from "./file-rows";
import {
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

type TicketBodyProps = Omit<IssuePaneProps, "onBack"> & {
  /** Puts Follow beside the followers, where the header has no room for it. */
  canFollow?: boolean;
};

/** An issue's facts, then its text, files and activity. */
export const TicketBody = ({ issue, desk, onFoundProblem, canFollow = false }: TicketBodyProps) => {
  const { number, description, status, visit, links, files } = issue;
  const equipment = issue.equipmentIds.flatMap((id) => {
    const found = findEquipment(id);

    return found ? [found.item?.name ?? found.equipment.name] : [];
  });

  return (
    <>
      <dl className={classes.ticketFacts}>
        {!visit && (
          <Fact label="Status">
            <StatusPicker status={status} onChange={(next) => desk.setStatus(number, next)} />
          </Fact>
        )}
        <Fact label="Owner">
          <OwnerMenu owner={issue.owner} onChange={(next) => desk.setOwner(number, next)} />
        </Fact>
        <Fact label="Due">
          <DueMenu issue={issue} desk={desk} isDateOnly />
        </Fact>
        {!visit && equipment.length > 0 && (
          <Fact label="Equipment" isPlain>
            {joinNames(equipment)}
          </Fact>
        )}
        {issue.categories.length > 0 && (
          <Fact label="Categories" isPlain>
            <Categories issue={issue} />
          </Fact>
        )}
        {(issue.followers.length > 0 || (canFollow && issue.owner !== VIEWER)) && (
          <Fact label="Followers" isPlain>
            <Group gap="xs">
              <Followers issue={issue} />
              {canFollow && <FollowButton issue={issue} desk={desk} />}
            </Group>
          </Fact>
        )}
      </dl>

      <Stack gap="lg" className={classes.ticketMain}>
        <QuietNotice issue={issue} />
        <IssueVisit issue={issue} desk={desk} onFoundProblem={onFoundProblem} />
        {description !== "" && (
          <Text size="sm" className={classes.description}>
            {description}
          </Text>
        )}
        {links.length > 0 && <LinkRows links={links} />}
        {files.length > 0 && (
          <Section title="Files">
            <FileChips names={files} isSmall />
          </Section>
        )}
        <Section title="Activity">
          <IssueActivity issue={issue} desk={desk} />
        </Section>
      </Stack>
    </>
  );
};

type FactProps = {
  label: string;
  /** Not a button, whose words start inside its padding. */
  isPlain?: boolean;
  children: ReactNode;
};

const Fact = ({ label, isPlain = false, children }: FactProps) => (
  <div>
    <dt>{label}</dt>
    <dd data-plain={isPlain || undefined}>{children}</dd>
  </div>
);
