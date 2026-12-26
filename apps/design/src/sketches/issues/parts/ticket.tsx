import { IssueCategoryPicker } from "@graffiti/ui/issues/IssueCategoryPicker";
import { IssueLinks } from "@graffiti/ui/issues/IssueLinks";
import { IssueStatusPicker } from "@graffiti/ui/issues/IssueStatusPicker";
import { IssueTicket } from "@graffiti/ui/issues/IssueTicket";
import { Section } from "@graffiti/ui/Section";
import { Group, Text } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { joinNames } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { findEquipment } from "../../equipment/parts/estate-equipment";
import { Composer } from "./composer";
import { ISSUES } from "./estate-issues";
import { FileChips } from "./file-rows";
import {
  DueFact,
  FollowButton,
  Followers,
  IssueActivity,
  IssueVisit,
  QuietNotice,
} from "./issue-parts";
import type { IssuePaneProps } from "./issue-parts";
import { OwnerMenu } from "./owner-face";

import classes from "./issues.module.css";

type TicketProps = Omit<IssuePaneProps, "onBack"> & {
  /** Over the ticket. A panel has its own, with the title in it, and no room for Follow. */
  header?: ReactNode;
};

/** One issue with its facts down the side, over the text where there's no room. */
export const Ticket = ({ issue, desk, onFoundProblem, header }: TicketProps) => {
  const { number, title, description, status, owner, visit, links, files, followers } = issue;
  const equipment = issue.equipmentIds.flatMap((id) => {
    const found = findEquipment(id);

    return found ? [found.item?.name ?? found.equipment.name] : [];
  });
  const [isEditing, setIsEditing] = useState(false);
  const canFollow = header === undefined && owner !== VIEWER;

  return (
    <IssueTicket
      title={header === undefined ? undefined : title}
      header={header}
      edit={
        header === undefined
          ? undefined
          : {
              isEditing,
              setIsEditing,
              description,
              maxTitle: 255,
              onSave: (changes) => {
                desk.edit(number, changes);
                return true;
              },
            }
      }
      facts={[
        {
          label: "Status",
          value: !visit && (
            <IssueStatusPicker
              hasShortcut
              status={status}
              onChange={(next) => desk.setStatus(number, next)}
            />
          ),
        },
        {
          label: "Owner",
          value: <OwnerMenu owner={owner} onChange={(next) => desk.setOwner(number, next)} />,
        },
        {
          label: "Due",
          isPlain: visit !== null,
          value: <DueFact issue={issue} desk={desk} />,
        },
        {
          label: "Equipment",
          isPlain: true,
          value: !visit && equipment.length > 0 && joinNames(equipment),
        },
        {
          label: "Categories",
          isPlain: true,
          value: !visit && (
            <IssueCategoryPicker
              hasShortcut
              picked={issue.categories.map(toCategory)}
              categories={CATEGORIES}
              onChange={(names) => desk.setCategories(number, names)}
            />
          ),
        },
        {
          label: "Followers",
          isPlain: true,
          value: (followers.length > 0 || canFollow) && (
            <Group gap="xs">
              <Followers issue={issue} />
              {canFollow && <FollowButton issue={issue} desk={desk} />}
            </Group>
          ),
        },
      ]}
      foot={<Composer onSend={(text, sent) => desk.comment(number, text, sent)} />}
    >
      <QuietNotice issue={issue} />
      <IssueVisit issue={issue} desk={desk} onFoundProblem={onFoundProblem} />
      {!isEditing && description !== "" && (
        <Text size="sm" className={classes.description}>
          {description}
        </Text>
      )}
      {links.length > 0 && (
        <IssueLinks links={links} onUnlink={(link) => desk.unlink(number, link.id)} />
      )}
      {files.length > 0 && (
        <Section title="Files">
          <FileChips names={files} isSmall />
        </Section>
      )}
      <Section title="Activity">
        <IssueActivity issue={issue} desk={desk} />
      </Section>
    </IssueTicket>
  );
};

const toCategory = (name: string) => ({
  id: name,
  name,
});

const CATEGORIES = [...new Set(ISSUES.flatMap(({ categories }) => categories))]
  .toSorted()
  .map(toCategory);
