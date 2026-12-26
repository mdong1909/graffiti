import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import { LeaveUnsavedDialog } from "@graffiti/ui/LeaveUnsavedDialog";
import { RowList } from "@graffiti/ui/RowList";
import { DocumentFrame } from "@graffiti/ui/signing/DocumentFrame";
import { DocumentName } from "@graffiti/ui/signing/DocumentName";
import {
  FieldButtons,
  FieldsPanel,
  RequestSignaturesButton,
} from "@graffiti/ui/signing/FieldsPanel";
import type { FieldKind } from "@graffiti/ui/signing/FieldsPanel";
import { RecipientRoleSelect } from "@graffiti/ui/signing/RecipientRoleSelect";
import { RecipientRow, ResendButton } from "@graffiti/ui/signing/RecipientRow";
import { ShareLinksDialog } from "@graffiti/ui/signing/ShareLinksDialog";
import { SignerDot } from "@graffiti/ui/signing/SignerDot";
import { SignerList } from "@graffiti/ui/signing/SignerList";
import { SignerMenu } from "@graffiti/ui/signing/SignerMenu";
import type { MenuSigner } from "@graffiti/ui/signing/SignerMenu";
import { SignerRow } from "@graffiti/ui/signing/SignerRow";
import { SignerSummary } from "@graffiti/ui/signing/SignerSummary";
import { UndoButtons } from "@graffiti/ui/signing/UndoButtons";
import { UnsavedStatus } from "@graffiti/ui/UnsavedStatus";
import { Button, Center, Group, Stack, Text, TextInput } from "@mantine/core";
import { CalendarIcon, SignatureIcon, TextAlignLeftIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Signing.module.css";

type DemoField = "signature" | "text" | "date";

const SIGNERS: Array<MenuSigner> = [
  { id: "namey", label: "Namey McFakerson", color: "green" },
  { id: "pat", label: "Pat Placeholder", color: "blue" },
];

const COLORS: Array<TRecipientColor> = ["green", "blue", "purple", "orange", "yellow", "pink"];

const BY_SIGNER: Array<FieldKind<DemoField>> = [
  { type: "signature", name: "Signature", icon: SignatureIcon },
  { type: "text", name: "Text", icon: TextAlignLeftIcon },
];

const FOR_SIGNER: Array<FieldKind<DemoField>> = [
  { type: "date", name: "Date signed", icon: CalendarIcon, isAutomatic: true },
];

const ignore = () => undefined;

const PEOPLE = [
  { formId: "namey", name: "Namey McFakerson", email: "namey@example.com", signingOrder: 1 },
  { formId: "pat", name: "Pat Placeholder", email: "pat@example.com", signingOrder: 1 },
  { formId: "mo", name: "Mo Mockup", email: "mo@example.com", signingOrder: 2 },
].map((person) => ({ ...person, role: RecipientRole.SIGNER }));

const UndoDemo = () => {
  const [step, setStep] = useState(2);

  return (
    <Group gap={2}>
      <UndoButtons
        canUndo={step > 0}
        canRedo={step < 3}
        onUndo={() => setStep(step - 1)}
        onRedo={() => setStep(step + 1)}
      />
      <Text size="xs" c="dimmed">
        Step {step} of 3
      </Text>
    </Group>
  );
};

const SignerListDemo = ({ isInOrder }: { isInOrder: boolean }) => {
  const [people, setPeople] = useState(PEOPLE);

  return (
    <SignerList
      signers={people}
      isInOrder={isInOrder}
      onMove={(move) => setPeople(move)}
      renderSigner={(person, drag) => (
        <SignerRow
          handleProps={drag?.handleProps}
          email={<TextInput aria-label="Email" defaultValue={person.email} />}
          name={<TextInput aria-label="Name" defaultValue={person.name} />}
          role={<RecipientRoleSelect value={person.role} />}
          removeLabel={`Remove ${person.name}`}
          onRemove={ignore}
        />
      )}
    />
  );
};

const RecipientsDemo = () => {
  const [isSent, setIsSent] = useState(false);

  return (
    <RowList bordered>
      <RecipientRow
        email="namey@example.com"
        role="Signer"
        status={<Badge tone="positive">Signed</Badge>}
      />
      <RecipientRow
        email="pat@example.com"
        role="Signer"
        status={<Badge tone="info">Pending</Badge>}
        action={<ResendButton isSent={isSent} onResend={() => setIsSent(true)} />}
      />
      <RecipientRow
        email="mo@example.com"
        role="Signer"
        status={<Badge tone="info">Pending</Badge>}
        action={<ResendButton isSent={false} onResend={ignore} />}
        error="The email could not be sent."
      />
    </RowList>
  );
};

const ShareLinksDemo = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button variant="default" onClick={() => setIsOpen(true)}>
        Create links
      </Button>
      <ShareLinksDialog
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        signers={SIGNERS.map((signer) => ({
          ...signer,
          link: `https://graffiti.example/sign/${signer.id}`,
        }))}
      />
    </>
  );
};

const LeaveDemo = ({ hasFailed }: { hasFailed: boolean }) => {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <>
      <Button variant="default" onClick={() => setIsOpen(true)}>
        Back to file
      </Button>
      <LeaveUnsavedDialog
        opened={isOpen}
        hasFailed={hasFailed}
        isSaving={!hasFailed}
        onStay={close}
        onLeave={close}
        onTryAgain={close}
      />
    </>
  );
};

const FrameDemo = () => {
  const [name, setName] = useState("Pool maintenance contract");
  const [activeId, setActiveId] = useState<MenuSigner["id"]>("pat");
  const [picked, setPicked] = useState<DemoField | null>(null);

  const buttons = {
    color: SIGNERS.find(({ id }) => id === activeId)?.color ?? "green",
    picked,
    onPick: setPicked,
    onPlace: setPicked,
  };

  return (
    <div className={classes.window}>
      <DocumentFrame
        backHref="/ui"
        backLabel="Back to Graffiti UI"
        title={<DocumentName name={name} isEditable onRename={setName} />}
        status={<Badge tone="warning">Draft</Badge>}
      >
        <Center flex={1} mih={120}>
          <Text c="dimmed" size="sm">
            The document’s pages
          </Text>
        </Center>
        <FieldsPanel
          signer={
            <SignerMenu
              signers={SIGNERS}
              activeId={activeId}
              onChoose={setActiveId}
              onManage={ignore}
            />
          }
          footer={
            <RequestSignaturesButton
              missing="Add a signature field for Pat Placeholder"
              onClick={ignore}
            />
          }
        >
          <FieldButtons title="Drag onto the document" kinds={BY_SIGNER} {...buttons} />
          <FieldButtons title="Filled in automatically" kinds={FOR_SIGNER} {...buttons} />
        </FieldsPanel>
      </DocumentFrame>
    </div>
  );
};

export function Signing() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Signing"
        description="Preparing a document for signatures: its window, and the panel that says who fills in what."
      />

      <Entry
        name="DocumentFrame"
        from="@graffiti/ui/signing/DocumentFrame"
        purpose="A window given over to one document, with a header to leave it by. Its panel goes beside the pages, or under them on a phone."
      >
        <Variant label="With a FieldsPanel">
          <FrameDemo />
        </Variant>
      </Entry>

      <Entry
        name="DocumentName"
        from="@graffiti/ui/signing/DocumentName"
        purpose="A document’s name in its window’s header, renamed in place: click it, or the pencil after it. Enter or leaving the field saves, and Esc puts it back. Shown in the frame above."
      >
        <Variant label="Can’t be renamed">
          <DocumentName name="Pool maintenance contract" isEditable={false} onRename={ignore} />
        </Variant>
      </Entry>

      <Entry
        name="UnsavedStatus"
        from="@graffiti/ui/UnsavedStatus"
        purpose="In place of the status of something that saves by itself, while a change of it couldn’t be saved. The badge’s tip says why, and what couldn’t be saved is kept until it is."
      >
        <Variant label="Tried again by itself, or from the button">
          <Group gap="xs">
            <UnsavedStatus
              why="Check your connection. It’s kept here and tried again by itself, so keep this page open."
              onTryAgain={ignore}
            />
          </Group>
        </Variant>
        <Variant label="Being tried again">
          <Group gap="xs">
            <UnsavedStatus why="Check your connection." isSaving onTryAgain={ignore} />
          </Group>
        </Variant>
        <Variant label="Can’t be saved any more">
          <Group gap="xs">
            <UnsavedStatus why="This document has already been sent." />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="LeaveUnsavedDialog"
        from="@graffiti/ui/LeaveUnsavedDialog"
        purpose="Asks before someone opens another page while a change isn’t saved. Void’s useConfirmLeave says when to ask."
      >
        <Variant label="It couldn’t be saved">
          <LeaveDemo hasFailed />
        </Variant>
        <Variant label="It’s taking a while">
          <LeaveDemo hasFailed={false} />
        </Variant>
      </Entry>

      <Entry
        name="ShareLinksDialog"
        from="@graffiti/ui/signing/ShareLinksDialog"
        purpose="Everyone’s own signing link, to copy straight after they’re made, when nobody is emailed."
      >
        <Variant label="From a button">
          <ShareLinksDemo />
        </Variant>
      </Entry>

      <Entry
        name="RecipientRow"
        from="@graffiti/ui/signing/RecipientRow"
        purpose="Someone asked to sign, in a RowList: how far they have got, level with the one thing to do about them. ResendButton emails them again, and then says it did."
      >
        <Variant label="Signed, waiting, and an email that failed">
          <RecipientsDemo />
        </Variant>
      </Entry>

      <Entry
        name="FieldsPanel"
        from="@graffiti/ui/signing/FieldsPanel"
        purpose="Who the fields are for, the fields to drag onto the page, and the button that finishes the document. FieldButtons is one group of them and says when one is picked up, and which kinds fill themselves in; the page it lands on is up to you."
      >
        <Variant label="Ready to send">
          <RequestSignaturesButton missing={null} onClick={ignore} />
        </Variant>
        <Variant label="Something missing">
          <RequestSignaturesButton missing="Add someone who signs" onClick={ignore} />
        </Variant>
      </Entry>

      <Entry
        name="SignerMenu"
        from="@graffiti/ui/signing/SignerMenu"
        purpose="Picks who the next fields are for. The arrow cycles through signers. Manage signers is its last choice, and with nobody yet it’s a button that goes straight there."
      >
        <Variant label="Someone picked">
          <SignerMenu signers={SIGNERS} activeId="namey" onChoose={ignore} onManage={ignore} />
        </Variant>
        <Variant label="Nobody yet">
          <SignerMenu signers={[]} activeId={null} onChoose={ignore} onManage={ignore} />
        </Variant>
      </Entry>

      <Entry
        name="SignerList"
        from="@graffiti/ui/signing/SignerList"
        purpose="Everyone on a document, each a SignerRow with a RecipientRoleSelect. In order, they’re in the groups that take turns: drag a group to move its turn or onto another to join them, or drag one person into a group or out between two."
      >
        <Variant label="In order">
          <SignerListDemo isInOrder />
        </Variant>
        <Variant label="In any order">
          <SignerListDemo isInOrder={false} />
        </Variant>
      </Entry>

      <Entry
        name="SignerSummary"
        from="@graffiti/ui/signing/SignerSummary"
        purpose="Check addresses and field assignments before sending."
      >
        <Variant label="Signs">
          <SignerSummary
            name="Sam Park"
            email="sam@example.com"
            color="green"
            fields={["Signature", "Initials", "Initials", "Date (auto)"]}
          />
        </Variant>
        <Variant label="Copy">
          <SignerSummary name="Alex Chen" email="alex@example.com" color={null} fields={[]} />
        </Variant>
      </Entry>
      <Entry
        name="SignerDot"
        from="@graffiti/ui/signing/SignerDot"
        purpose="Beside a signer’s name, in the color their fields have on the page."
      >
        <Variant label="Every color">
          <Group gap="xs">
            {COLORS.map((color) => (
              <SignerDot key={color} color={color} />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="UndoButtons"
        from="@graffiti/ui/signing/UndoButtons"
        purpose="Undo and redo, for the toolbar under the pages. ⌘Z undoes and ⌘Y or ⌘⇧Z redoes while they’re on the page, except in a text field. useEditorFields keeps the steps."
      >
        <Variant label="Partway through">
          <UndoDemo />
        </Variant>
      </Entry>
    </Stack>
  );
}
