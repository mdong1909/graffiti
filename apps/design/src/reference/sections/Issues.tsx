import { useDictation } from "@graffiti/client/audio/useDictation.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { IssueAudience } from "@graffiti/ui/issues/IssueAudience";
import { IssueCategoryPicker } from "@graffiti/ui/issues/IssueCategoryPicker";
import { IssueDueMenu } from "@graffiti/ui/issues/IssueDueMenu";
import {
  IssueAttachmentMenu,
  IssueLinkChoices,
  IssueLinkDialog,
} from "@graffiti/ui/issues/IssueLinkDialog";
import { IssueLinks } from "@graffiti/ui/issues/IssueLinks";
import type { IssueLink } from "@graffiti/ui/issues/IssueLinks";
import { IssueMentions } from "@graffiti/ui/issues/IssueMentions";
import { IssueOwnerMenu } from "@graffiti/ui/issues/IssueOwnerMenu";
import { IssuePasteDialog } from "@graffiti/ui/issues/IssuePasteDialog";
import { IssueProjectDialog } from "@graffiti/ui/issues/IssueProjectDialog";
import { IssueShareDialog, IssueSharing } from "@graffiti/ui/issues/IssueSharing";
import { IssueSpeakDialog } from "@graffiti/ui/issues/IssueSpeakDialog";
import { IssueStatusMark, IssueStatusPicker } from "@graffiti/ui/issues/IssueStatusPicker";
import { IssueTicket } from "@graffiti/ui/issues/IssueTicket";
import { NewIssueLine } from "@graffiti/ui/issues/NewIssueLine";
import { ProjectDialog } from "@graffiti/ui/issues/ProjectDialog";
import { ProjectLabel } from "@graffiti/ui/issues/ProjectLabel";
import { ProjectMenu } from "@graffiti/ui/issues/ProjectMenu";
import { SharedNote } from "@graffiti/ui/issues/SharedNote";
import { RecordingStrip } from "@graffiti/ui/RecordingStrip";
import { RecordTagPicker } from "@graffiti/ui/RecordTagPicker";
import { Box, Button, Group, Stack, Text } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { recordMadeUp, writeMadeUp } from "../../estate/made-up-microphone";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

export function Issues() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Issues"
        description="An issue’s facts, each a button that says what it is and changes it."
      />
      <Entry
        name="IssueTicket"
        from="@graffiti/ui/issues/IssueTicket"
        purpose="One issue with its facts down the side, over the text where there’s no room. Select the title or description to edit it in place. Leave the title out in a panel, which has it in its header."
      >
        <TicketDemo />
      </Entry>
      <Entry
        name="IssueStatusPicker"
        from="@graffiti/ui/issues/IssueStatusPicker"
        purpose="Where an issue stands, in words on the issue and as a mark in a row. Press either to change it."
      >
        <StatusDemo />
      </Entry>
      <Entry
        name="IssueOwnerMenu"
        from="@graffiti/ui/issues/IssueOwnerMenu"
        purpose="Who has an issue. Whoever is looking can take it, or give it to someone else. Whoever has it is ticked."
      >
        <Group>
          <OwnerDemo />
        </Group>
      </Entry>
      <Entry
        name="IssueDueMenu"
        from="@graffiti/ui/issues/IssueDueMenu"
        purpose="When an issue is due. The date is kept once Save is pressed, since a date is typed a part at a time. On a touch screen a press opens the device’s own date picker."
      >
        <Group>
          <Variant label="None">
            <IssueDueMenu dueOn={null} label={null} isOverdue={false} onChange={() => {}} />
          </Variant>
          <Variant label="Later">
            <IssueDueMenu
              dueOn="2027-01-20"
              label="Jan 20, 2027"
              isOverdue={false}
              onChange={() => {}}
            />
          </Variant>
          <Variant label="Overdue">
            <IssueDueMenu dueOn="2026-12-20" label="Dec 20, 2026" isOverdue onChange={() => {}} />
          </Variant>
        </Group>
      </Entry>
      <Entry
        name="RecordTagPicker"
        from="@graffiti/ui/RecordTagPicker"
        purpose="Review automatic tags and reset individual overrides."
      >
        <TagDemo />
      </Entry>
      <Entry
        name="IssueCategoryPicker"
        from="@graffiti/ui/issues/IssueCategoryPicker"
        purpose="What an issue is about, from the estate’s own list."
      >
        <CategoriesDemo />
      </Entry>
      <Entry
        name="IssueLinks"
        from="@graffiti/ui/issues/IssueLinks"
        purpose="The tenders and contracts an issue follows, each with how it stands now. The × removes it from this issue."
      >
        <Box maw={560}>
          <LinksDemo />
        </Box>
      </Entry>
      <Entry
        name="IssueMentions"
        from="@graffiti/ui/issues/IssueMentions"
        purpose="The issues whose words name this one as #42, each with how it stands. It lists only ones the reader sees."
      >
        <Box maw={560}>
          <IssueMentions issues={MENTIONS} />
        </Box>
      </Entry>
      <Entry
        name="IssueLinkDialog"
        from="@graffiti/ui/issues/IssueLinkDialog"
        purpose="The paperclip offers a new upload or a search for existing tenders, contracts and files. For a contractor, who can only upload, it opens the file picker."
      >
        <Group>
          <LinkDialogDemo />
          <Variant label="For a contractor">
            <IssueAttachmentMenu onUpload={() => {}} />
          </Variant>
        </Group>
      </Entry>
      <Entry
        name="IssueSharing"
        from="@graffiti/ui/issues/IssueSharing"
        purpose="The vendors whose people see an issue. Sharing asks first, with what they will see. One that a vendor opened can’t be taken back."
      >
        <SharingDemo />
      </Entry>
      <Entry
        name="SharedNote"
        from="@graffiti/ui/issues/SharedNote"
        purpose="Says who else reads what is written, by every box for a comment and wherever a file is attached."
      >
        <Stack>
          <SharedNote names={["Example Consultants"]} />
          <SharedNote names={["Example Consultants", "Placeholder Painters", "Sample Lifts"]} />
          <Variant label="To a vendor, when no other sees it">
            <SharedNote names={["Example Consultants"]} isForVendor />
          </Variant>
        </Stack>
      </Entry>
      <Entry
        name="IssuePasteDialog"
        from="@graffiti/ui/issues/IssuePasteDialog"
        purpose="Turns a pasted email or chat into drafts to correct and post, or leave out. Nothing is posted by itself, and what was pasted stays when it couldn’t be read."
      >
        <Group>
          <PasteDialogDemo />
        </Group>
      </Entry>
      <Entry
        name="IssueSpeakDialog"
        from="@graffiti/ui/issues/IssueSpeakDialog"
        purpose="Records as it opens, and turns what’s said into the same drafts, with what it heard over them. A recording that couldn’t be written down can be tried again."
      >
        <Group>
          <SpeakDialogDemo />
        </Group>
      </Entry>
      <Entry
        name="RecordingStrip"
        from="@graffiti/ui/RecordingStrip"
        purpose="Takes the place of a field while someone speaks, with useDictation: how long, how loud, and a way to throw it away. When it can’t be written down it says why and keeps the recording to try again."
      >
        <Stack maw={420}>
          <Variant label="Recording">
            <RecordingDemo />
          </Variant>
          <Variant label="Couldn’t be written down">
            <RecordingDemo fails />
          </Variant>
        </Stack>
      </Entry>
      <Entry
        name="ProjectMenu"
        from="@graffiti/ui/issues/ProjectMenu"
        purpose="The project whose issues are listed, or the one an issue is in. A ProjectDialog names it and picks its vendors, and an IssueProjectDialog says who starts or stops seeing an issue before it moves."
      >
        <ProjectDemo />
      </Entry>
      <Entry
        name="ProjectLabel"
        from="@graffiti/ui/issues/ProjectLabel"
        purpose="The project something is in, on its row in a list or for someone who can’t move it."
      >
        <ProjectLabel name="Repairs and repainting 2027" />
      </Entry>
      <Entry
        name="IssueAudience"
        from="@graffiti/ui/issues/IssueAudience"
        purpose="Under a vendor’s NewIssueLine: whether the issue goes in a project, which its other vendors see, or only to the estate."
      >
        <AudienceDemo />
      </Entry>
      <Entry
        name="NewIssueLine"
        from="@graffiti/ui/issues/NewIssueLine"
        purpose="A new issue from its title alone. Enter adds it and clears the line for the next, and what was typed stays when it didn’t work. Esc leaves the line and keeps what was typed."
      >
        <Box maw={380}>
          <NewIssueLine ownerName="Testy Placeholder" maxLength={255} onCreate={() => true} />
        </Box>
      </Entry>
    </Stack>
  );
}

const TicketDemo = () => {
  const [issue, setIssue] = useState({
    title: "Replace lift 2’s door sensor",
    description: "The door on level 3 reopens twice before it closes.",
  });
  return (
    <Box h={360} display="flex" bd="1px solid var(--mantine-color-default-border)">
      <IssueTicket
        title={issue.title}
        edit={{
          description: issue.description,
          maxTitle: 255,
          onSave: (changes) => {
            setIssue((current) => ({ ...current, ...changes }));
            return true;
          },
        }}
        facts={[
          { label: "Status", value: <StatusWords /> },
          { label: "Owner", value: <OwnerDemo /> },
          { label: "Tags", isPlain: true, value: <CategoriesDemo /> },
        ]}
        foot={
          <Text size="sm" c="dimmed" p="md">
            The box for an update
          </Text>
        }
      />
    </Box>
  );
};
const StatusWords = () => {
  const [status, setStatus] = useState<IssueStatus>(IssueStatus.DOING);

  return <IssueStatusPicker status={status} onChange={setStatus} />;
};

const StatusDemo = () => (
  <Stack gap="lg">
    <Variant label="In words">
      <StatusWords />
    </Variant>
    <Variant label="As a mark">
      <Group>
        {Object.values(IssueStatus).map((status) => (
          <IssueStatusMark
            key={status}
            title="Replace lift 2’s door sensor"
            status={status}
            onChange={() => {}}
          />
        ))}
      </Group>
    </Variant>
  </Stack>
);

const OwnerDemo = () => {
  const [ownerId, setOwnerId] = useState("Testy Placeholder");

  return (
    <IssueOwnerMenu
      owner={toPerson(ownerId)}
      people={["Namey McFakerson", "Testy Placeholder", "Casey Example"].map(toPerson)}
      viewerId="Namey McFakerson"
      onChange={setOwnerId}
    />
  );
};

const CategoriesDemo = () => {
  const [ids, setIds] = useState(["Lifts"]);

  return (
    <IssueCategoryPicker
      fields={["Pool inspection"]}
      picked={ids.map(toCategory)}
      categories={["Building repairs", "Lifts", "Pool"].map(toCategory)}
      onChange={setIds}
    />
  );
};

const LinksDemo = () => {
  const [links, setLinks] = useState(LINKS);

  return (
    <Stack gap="xs">
      <Text size="sm">Attachments</Text>
      <IssueLinks
        links={links}
        onUnlink={({ id }) => setLinks(links.filter((link) => link.id !== id))}
      />
    </Stack>
  );
};

const LinkDialogDemo = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <IssueAttachmentMenu onLink={() => setIsOpen(true)} onUpload={setFiles} />
      {files.map((file) => (
        <Text key={file.name}>{file.name}</Text>
      ))}
      {isOpen && (
        <IssueLinkDialog onClose={() => setIsOpen(false)}>
          <IssueLinkChoices
            choices={[
              ...LINKS,
              {
                id: "quote",
                kind: "file",
                name: "Quote for the sensor",
                about: "Added Dec 19, 2026",
              },
            ]}
            onPick={() => setIsOpen(false)}
          />
        </IssueLinkDialog>
      )}
    </>
  );
};

const PROJECTS = [
  { id: "repainting", name: "Repainting", isClosed: false },
  { id: "lobby", name: "Lobby renewal", isClosed: true },
];

const PAINTERS = ["Example Consultants", "Placeholder Painters"];

const ProjectDemo = () => {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [opened, setOpened] = useState<"project" | "move" | null>(null);
  const onClose = () => setOpened(null);

  return (
    <Group>
      <ProjectMenu
        label="Project"
        projects={PROJECTS}
        pickedId={pickedId}
        noneLabel="All issues"
        onPick={setPickedId}
        onNew={() => setOpened("project")}
      />
      <Button variant="default" onClick={() => setOpened("move")}>
        Move an issue
      </Button>
      {opened === "project" && (
        <ProjectDialog
          project={null}
          vendors={PAINTERS.map(toCategory)}
          maxName={100}
          onSave={async () => await Promise.resolve(null)}
          onClose={onClose}
        />
      )}
      {opened === "move" && (
        <IssueProjectDialog
          projectName="Repainting"
          gaining={PAINTERS}
          losing={[]}
          fileNames={["Lobby floor plan"]}
          commentCount={5}
          onMove={async () => await Promise.resolve(null)}
          onClose={onClose}
        />
      )}
    </Group>
  );
};

const AudienceDemo = () => {
  const [projectId, setProjectId] = useState<string | null>("repainting");

  return (
    <IssueAudience
      projects={[{ id: "repainting", name: "Repainting", vendors: PAINTERS.map(toCategory) }]}
      projectId={projectId}
      onChange={setProjectId}
    />
  );
};

const SharingDemo = () => {
  const [shared, setShared] = useState([
    { id: "Placeholder Painters", name: "Placeholder Painters", isTheirs: true },
  ]);
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <>
      <IssueSharing
        shared={shared}
        vendors={["Example Consultants", "Placeholder Painters"].map(toCategory)}
        onShare={({ name }) => setPicked(name)}
        onStop={async (id) => {
          setShared((all) => all.filter((each) => each.id !== id));

          return await Promise.resolve(null);
        }}
      />
      {picked !== null && (
        <IssueShareDialog
          vendorName={picked}
          fileNames={["Lobby floor plan", "Quote for the tiles"]}
          commentCount={5}
          onShare={async () => {
            setShared((all) => [...all, { ...toCategory(picked), isTheirs: false }]);

            return await Promise.resolve(null);
          }}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
};

const SpeakDialogDemo = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button variant="default" onClick={() => setIsOpen(true)}>
        Say what’s new
      </Button>
      {isOpen && (
        <IssueSpeakDialog
          issues={[{ id: "lift", number: 12, title: "Replace lift 2’s door sensor" }]}
          maxSeconds={300}
          maxTitle={255}
          maxText={5000}
          error={null}
          record={recordMadeUp}
          onWrite={async () => await writeMadeUp("The sensor for lift 2 comes on Tuesday.")}
          onDraft={async () =>
            await Promise.resolve([
              { issueId: "lift", title: "", text: "The sensor arrives on Tuesday." },
            ])
          }
          onPost={async () => await Promise.resolve(true)}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
};

const RecordingDemo = ({ fails = false }: { fails?: boolean }) => {
  const [heard, setHeard] = useState("");

  const dictation = useDictation({
    write: async () => {
      const words = await writeMadeUp("The sensor comes on Tuesday.");

      if (fails) {
        throw new Error("You seem to be offline.");
      }

      return words;
    },
    onWords: setHeard,
    maxSeconds: 20,
    record: recordMadeUp,
  });

  if (dictation.state === "idle") {
    return (
      <Group>
        <Button variant="default" onClick={dictation.start}>
          Say it
        </Button>
        <Text size="sm">{heard}</Text>
      </Group>
    );
  }

  return (
    <Stack gap="xs" align="flex-start">
      <Box w="100%">
        <RecordingStrip dictation={dictation} />
      </Box>
      {dictation.state === "recording" && (
        <Button size="compact-sm" onClick={dictation.stop}>
          Stop
        </Button>
      )}
    </Stack>
  );
};

const PasteDialogDemo = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button variant="default" onClick={() => setIsOpen(true)}>
        Paste an email or chat
      </Button>
      {isOpen && (
        <IssuePasteDialog
          issues={[{ id: "lift", number: 12, title: "Replace lift 2’s door sensor" }]}
          maxPaste={20_000}
          maxTitle={255}
          maxText={5000}
          error={null}
          onDraft={async () =>
            await Promise.resolve([
              { issueId: "lift", title: "", text: "The sensor arrives on Tuesday, Jan 5." },
              {
                issueId: null,
                title: "Repair the playground swing",
                text: "A resident says a chain has come off.",
              },
            ])
          }
          onPost={async () => await Promise.resolve(true)}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
};

const LINKS: ReadonlyArray<IssueLink> = [
  {
    id: "painting",
    kind: "tender",
    name: "Lobby painting",
    about: "Closes Jan 5, 2027",
    state: "2 bids",
    tone: "info",
  },
  {
    id: "sensor",
    kind: "contract",
    name: "Lift 2 sensor replacement",
    about: "Closes this issue once everyone has signed",
    state: "1 of 2 signed",
    tone: "info",
  },
  {
    id: "pests",
    kind: "contract",
    name: "Pest control contract",
    about: "Signed Dec 21, 2026",
    state: "Signed",
    tone: "positive",
    stateIcon: CheckIcon,
  },
];

const toPerson = (name: string) => ({
  id: name,
  name,
  face: <AccountAvatar name={name} size={20} />,
});

const toCategory = (name: string) => ({
  id: name,
  name,
});

const TagDemo = () => {
  const [decision, setDecision] = useState<boolean | null>(null);
  return (
    <RecordTagPicker
      choices={[{ id: "lifts", name: "Lifts", source: "Equipment", decision }]}
      onChange={(_, value) => setDecision(value)}
    />
  );
};

const MENTIONS = [
  { number: 51, title: "Weekly updates on the repainting", status: IssueStatus.DOING, href: "#" },
  { number: 44, title: "Water marks in the block A lobby", status: IssueStatus.DONE, href: "#" },
];
