import { findIssueNumbers } from "@graffiti/shared/issues/issueReferences.ts";
import { IssueCategoryPicker } from "@graffiti/ui/issues/IssueCategoryPicker";
import { IssueLinkChoices, IssueLinkDialog } from "@graffiti/ui/issues/IssueLinkDialog";
import type { IssueLink } from "@graffiti/ui/issues/IssueLinks";
import { IssueLinks } from "@graffiti/ui/issues/IssueLinks";
import { IssueMentions } from "@graffiti/ui/issues/IssueMentions";
import { IssueProjectDialog } from "@graffiti/ui/issues/IssueProjectDialog";
import { IssueShareDialog, IssueSharing } from "@graffiti/ui/issues/IssueSharing";
import { IssueStatusPicker } from "@graffiti/ui/issues/IssueStatusPicker";
import { IssueTicket } from "@graffiti/ui/issues/IssueTicket";
import { ProjectMenu } from "@graffiti/ui/issues/ProjectMenu";
import { MentionedText } from "@graffiti/ui/people/MentionedText";
import { Section } from "@graffiti/ui/Section";
import { VendorsPicker } from "@graffiti/ui/vendors/VendorsPicker";
import { Box, Group, Text } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { joinNames } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { EQUIPMENT, findEquipment } from "../../equipment/parts/estate-equipment";
import { Composer } from "./composer";
import { ISSUES, REFERRED } from "./estate-issues";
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
  const [isLinking, setIsLinking] = useState(false);
  const [vendors, setVendors] = useState<ReadonlyArray<string>>([]);
  const [shared, setShared] = useState<ReadonlyArray<SharedVendor>>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>();
  const [sharingWith, setSharingWith] = useState<string | null>(null);
  const mentions = findMentions(number);
  const canFollow = header === undefined && owner !== VIEWER;

  return (
    <IssueTicket
      title={header === undefined ? undefined : title}
      header={header}
      edit={
        header === undefined
          ? undefined
          : {
              description,
              maxTitle: 255,
              issues: REFERRED,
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
          label: "Tags",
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
          label: "Vendors",
          isPlain: true,
          value: !visit && (
            <VendorsPicker
              picked={vendors.map((name) => ({ id: name, name }))}
              vendors={VENDORS}
              getHref={() => "/tools/vendors/page"}
              onAdd={async (name) => {
                setVendors([...vendors, name]);

                return null;
              }}
              onRemove={(id) => setVendors(vendors.filter((name) => name !== id))}
            />
          ),
        },
        {
          label: "Project",
          isPlain: true,
          value: !visit && (
            <Box ml={-8}>
              <ProjectMenu
                label="Project"
                projects={[PROJECT]}
                pickedId={projectId}
                noneLabel="None"
                onPick={setTarget}
              />
            </Box>
          ),
        },
        {
          label: "Shared with",
          isPlain: true,
          value: !visit && (
            <IssueSharing
              shared={shared}
              vendors={projectId === null ? [CONSULTANTS] : []}
              onShare={({ name }) => setSharingWith(name)}
              onStop={async (id) => {
                setShared(shared.filter((vendor) => vendor.id !== id));

                return null;
              }}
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
      foot={
        <Composer
          sharedWith={projectId === null ? shared.map(({ name }) => name) : PROJECT.vendors}
          onLink={() => setIsLinking(true)}
          onSend={(text, sent) => desk.comment(number, text, sent)}
        />
      }
    >
      <QuietNotice issue={issue} />
      <IssueVisit issue={issue} desk={desk} onFoundProblem={onFoundProblem} />
      {header === undefined && description !== "" && (
        <Text size="sm" className={classes.description}>
          <MentionedText text={description} people={[]} issues={REFERRED} />
        </Text>
      )}
      {isLinking && (
        <IssueLinkDialog onClose={() => setIsLinking(false)}>
          <IssueLinkChoices
            choices={CHOICES.filter(({ id }) => !links.some((link) => link.id === id))}
            onPick={({ id }) => {
              const link = CHOICES.find((each) => each.id === id);
              if (link) {
                desk.link(number, link);
              }
              setIsLinking(false);
            }}
          />
        </IssueLinkDialog>
      )}
      {target !== undefined && (
        <IssueProjectDialog
          projectName={target === null ? null : PROJECT.name}
          gaining={target === null ? [] : PROJECT.vendors}
          losing={target === null ? PROJECT.vendors : []}
          fileNames={files}
          commentCount={
            issue.entries.filter(({ kind, isDeleted }) => kind === "comment" && !isDeleted).length
          }
          onMove={async () => {
            setProjectId(target);

            return null;
          }}
          onClose={() => setTarget(undefined)}
        />
      )}
      {sharingWith !== null && (
        <IssueShareDialog
          vendorName={sharingWith}
          fileNames={files}
          commentCount={
            issue.entries.filter(({ kind, isDeleted }) => kind === "comment" && !isDeleted).length
          }
          onShare={async () => {
            setShared([{ ...CONSULTANTS, isTheirs: false }]);

            return null;
          }}
          onClose={() => setSharingWith(null)}
        />
      )}
      {(links.length > 0 || files.length > 0) && (
        <Section title="Attachments">
          {links.length > 0 && (
            <IssueLinks links={links} onUnlink={(link) => desk.unlink(number, link.id)} />
          )}
          {files.length > 0 && (
            <FileChips names={files} isSmall onRemove={(name) => desk.removeFile(number, name)} />
          )}
        </Section>
      )}
      {mentions.length > 0 && (
        <Section title="Mentioned in">
          <IssueMentions issues={mentions} />
        </Section>
      )}
      <Section title="Activity">
        <IssueActivity issue={issue} desk={desk} />
      </Section>
    </IssueTicket>
  );
};

/** The issues whose words name this one. */
const findMentions = (number: number) =>
  ISSUES.flatMap(({ description, entries, ...issue }) =>
    issue.number !== number &&
    [description, ...entries.map(({ text }) => text)].some((text) =>
      findIssueNumbers(text).includes(number),
    )
      ? {
          number: issue.number,
          title: issue.title,
          status: issue.status,
          href: "/tools/issues/page",
        }
      : [],
  );

const toCategory = (name: string) => ({
  id: name,
  name,
});

const CATEGORIES = [...new Set(ISSUES.flatMap(({ categories }) => categories))]
  .toSorted()
  .map(toCategory);

const CHOICES: ReadonlyArray<IssueLink> = [
  ...ISSUES.flatMap(({ links }) => links),
  {
    id: "Pool pump servicing",
    kind: "tender",
    name: "Pool pump servicing",
    about: "Closes Jan 8",
    state: "1 bid",
    tone: "info",
  },
];

/** The only vendor whose people have accounts, so the only one to share with. */
const CONSULTANTS = {
  id: "Example Consultants",
  name: "Example Consultants",
};

const PROJECT = {
  id: "repainting",
  name: "Repainting",
  isClosed: false,
  vendors: ["Example Consultants", "Placeholder Painters"],
};

const VENDORS = [...new Set(EQUIPMENT.flatMap(({ vendor }) => vendor ?? []))].sort();

type SharedVendor = typeof CONSULTANTS & { isTheirs: boolean };
