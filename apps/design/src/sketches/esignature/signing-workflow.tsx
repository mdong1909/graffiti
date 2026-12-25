import { CopyButton } from "@graffiti/ui/CopyButton";
import { Dialog } from "@graffiti/ui/Dialog";
import { Section } from "@graffiti/ui/Section";
import { ActionIcon, Group, Stack, Text, Textarea, Tooltip, UnstyledButton } from "@mantine/core";
import { useHotkeys, useLocalStorage } from "@mantine/hooks";
import { CaretLeftIcon, CaretRightIcon, ImagesIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";

import classes from "./signing-workflow.module.css";

export const sketch: SketchInfo = {
  title: "Signing workflow",
  summary:
    "Temporary: every screen from upload to the signed PDF, in order, with room for notes under each.",
  tradeOff:
    "The pictures are from one run on December 25, 2026, in light mode only, so they don't follow later changes.",
  status: "draft",
  order: 10,
};

export const Sketch = () => {
  const [notes, setNotes] = useLocalStorage<Notes>({
    key: "signing-workflow-notes",
    defaultValue: {},
  });

  const [openIndex, setOpenIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const open = (file: string) => {
    setOpenIndex(SCREENS.findIndex((screen) => screen.file === file));
    setIsOpen(true);
  };

  return (
    <PageColumn
      title="Signing workflow"
      description="Click a screen to enlarge it. Notes stay in this browser until you copy them."
      size={1280}
    >
      <Group>
        <CopyButton withText label="Copy notes" value={formatNotes(notes)} />
      </Group>

      {STAGES.map((stage) => (
        <Section key={stage.letter} title={stage.title} description={stage.description}>
          <div className={classes.screens} data-device={stage.device}>
            {getScreens(stage).map(({ id, file, label }) => (
              <Stack key={file} gap="xs">
                <UnstyledButton
                  className={classes.picture}
                  aria-label={`Enlarge ${id}, ${label}`}
                  onClick={() => open(file)}
                >
                  <img src={getSrc(file)} alt={label} loading="lazy" />
                </UnstyledButton>
                <Text size="sm">
                  <Text span fw={600} inherit>
                    {id}
                  </Text>{" "}
                  {label}
                </Text>
                <Textarea
                  aria-label={`Notes on ${id}`}
                  placeholder="Notes"
                  autosize
                  minRows={1}
                  mt="auto"
                  value={notes[file] ?? ""}
                  onChange={(event) => {
                    const { value } = event.currentTarget;

                    setNotes((current) => ({ ...current, [file]: value }));
                  }}
                />
              </Stack>
            ))}
          </div>
        </Section>
      ))}

      <ScreenDialog
        opened={isOpen}
        index={openIndex}
        onChange={setOpenIndex}
        onClose={() => setIsOpen(false)}
      />
    </PageColumn>
  );
};

type ScreenDialogProps = {
  opened: boolean;
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
};

const ScreenDialog = ({ opened, index, onChange, onClose }: ScreenDialogProps) => {
  const screen = SCREENS[index];

  const step = (by: number) => {
    if (opened && SCREENS[index + by]) {
      onChange(index + by);
    }
  };

  useHotkeys([
    ["ArrowLeft", () => step(-1)],
    ["ArrowRight", () => step(1)],
  ]);

  return (
    <Dialog
      opened={opened}
      onClose={onClose}
      icon={ImagesIcon}
      size="full"
      title={screen && `${screen.id} ${screen.label}`}
      description={`${index + 1} of ${SCREENS.length}`}
      actions={
        <>
          <Tooltip label="Previous (←)">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Previous screen"
              disabled={index === 0}
              onClick={() => step(-1)}
            >
              <CaretLeftIcon size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Next (→)">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Next screen"
              disabled={index === SCREENS.length - 1}
              onClick={() => step(1)}
            >
              <CaretRightIcon size={18} />
            </ActionIcon>
          </Tooltip>
        </>
      }
    >
      {screen && (
        <div className={classes.stage}>
          <img src={getSrc(screen.file)} alt={screen.label} />
        </div>
      )}
    </Dialog>
  );
};

const getSrc = (file: string) => `/signing-workflow/${file}.webp`;

const getScreens = ({ letter, screens }: Stage): Array<Screen> =>
  screens.map(([file, label], index) => ({ id: `${letter}${index + 1}`, file, label }));

const formatNotes = (notes: Notes) =>
  SCREENS.flatMap(({ id, file, label }) => {
    const note = notes[file]?.trim();

    return note ? [`${id} ${label}: ${note}`] : [];
  }).join("\n");

const STAGES: ReadonlyArray<Stage> = [
  {
    letter: "A",
    title: "Upload",
    description: "The sender adds a PDF and opens it.",
    device: "desktop",
    screens: [
      ["a01-files-empty", "Files, before anything is uploaded"],
      ["a02-files-uploaded", "Just uploaded"],
      ["a03-file-open", "The file open in its panel"],
    ],
  },
  {
    letter: "B",
    title: "Setup",
    description: "Who signs, and which fields they fill in.",
    device: "desktop",
    screens: [
      ["b01-editor-empty", "Editor, nobody added yet"],
      ["b02-signers-empty", "Manage signers, empty"],
      ["b03-signers-filled", "Two signers and one person who gets a copy"],
      ["b04-signers-order", "The same, signing in order"],
      ["b05-editor-signers-added", "Signers added, no fields yet"],
      ["b06-placing-field", "Placing a field"],
      ["b07-field-selected", "Field placed and selected"],
      ["b08-signer-menu", "Switching signer"],
      ["b09-editor-ready", "Ready to send"],
      ["b10-document-settings", "Rename or replace the PDF"],
    ],
  },
  {
    letter: "C",
    title: "Send",
    description: "The last check, then what the sender can do while waiting.",
    device: "desktop",
    screens: [
      ["c01-request-email", "Request by email"],
      ["c02-request-links", "Request by sharing links"],
      ["c03-sent-pdf", "Just sent, PDF view"],
      ["c04-sent-details", "Just sent, details view"],
      ["c05-sent-menu", "Actions menu"],
      ["c06-signing-links", "Copy signing links"],
      ["c07-resend", "Send a reminder"],
      ["c08-audit-logs", "Audit logs"],
      ["c09-cancel", "Cancel the request"],
    ],
  },
  {
    letter: "D",
    title: "Sign",
    description: "What the signer sees, starting from their email. They have no account.",
    device: "desktop",
    screens: [
      ["d01-email-invite", "Email: asked to sign"],
      ["d02-sign-start", "Signing page on arrival"],
      ["d03-next-field", "After Next Field"],
      ["d04-signature-draw", "Signature, draw"],
      ["d05-signature-type", "Signature, type"],
      ["d06-signature-upload", "Signature, upload"],
      ["d07-text-field", "Filling in a text field"],
      ["d08-optional-left", "Required fields done, optional text still empty"],
      ["d09-all-filled", "Everything filled in"],
      ["d10-confirm", "Confirm"],
      ["d11-done-waiting", "Signed, others still to go"],
      ["d12-done-everyone", "Signed, and was the last"],
      ["d13-download", "Download"],
    ],
  },
  {
    letter: "E",
    title: "Finish",
    description: "What the sender and signers get as signatures come in.",
    device: "desktop",
    screens: [
      ["e00-email-waiting", "Email to the signer: waiting for others"],
      ["e02-email-one-signed", "Email to the sender: one person signed"],
      ["e01-sender-one-signed", "Sender, one of two signed"],
      ["e03-email-complete", "Email: everyone signed"],
      ["e04-sender-complete-pdf", "Sender, the signed PDF"],
      ["e05-sender-complete-details", "Sender, details once complete"],
      ["e06-home-after", "Home, showing what happened"],
    ],
  },
  {
    letter: "F",
    title: "Other endings",
    description: "Rejected, waiting, expired, cancelled, and extra identity checks.",
    device: "desktop",
    screens: [
      ["f01-reject-dialog", "Signer rejects"],
      ["f02-rejected", "Signer, after rejecting"],
      ["f03-email-rejected", "Email to the sender: rejected"],
      ["f04-sender-rejected", "Sender, reading the reason"],
      ["f05-waiting", "Signer opens it before their turn"],
      ["f06-expired", "Signer opens it after the deadline"],
      ["f07-sender-expired", "Sender, one signer expired"],
      ["f08-cancelled", "Signer opens a cancelled request"],
      ["f09-email-cancelled", "Email to the signer: cancelled"],
      ["f10-sender-cancelled", "Sender, after cancelling"],
      ["f11-account-needed", "Signer has to sign in first"],
      ["f12-email-code", "Signer has to enter an emailed code"],
    ],
  },
  {
    letter: "M",
    title: "Phone",
    description: "Signing first, then the sender’s side, at 390 pixels wide.",
    device: "phone",
    screens: [
      ["m01-sign-start", "Signing page on arrival"],
      ["m02-actions", "Actions"],
      ["m03-next-field", "After Next Field"],
      ["m04-sheet-open", "Sheet open"],
      ["m05-signature-draw", "Signature, draw"],
      ["m06-signature-type", "Signature, type"],
      ["m07-all-filled", "Everything filled in"],
      ["m08-confirm", "Confirm"],
      ["m09-done", "Signed"],
      ["m10-files", "Sender: files"],
      ["m11-sender-details", "Sender: details"],
      ["m12-editor", "Sender: editor, empty"],
      ["m13-signers", "Sender: manage signers"],
      ["m14-editor-field", "Sender: field placed"],
      ["m15-request", "Sender: request"],
    ],
  },
];

const SCREENS = STAGES.flatMap(getScreens);

type Stage = {
  letter: string;
  title: string;
  description: string;
  device: "desktop" | "phone";
  screens: ReadonlyArray<readonly [file: string, label: string]>;
};

type Screen = {
  /** What to call it in a note, such as "B7". */
  id: string;
  file: string;
  label: string;
};

/** What was written about each screen, by its file. */
type Notes = Readonly<Record<string, string>>;
