import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { MessageEventLine } from "@graffiti/ui/MessageEventLine";
import { MessageRow } from "@graffiti/ui/MessageRow";
import { MessageStack } from "@graffiti/ui/MessageStack";
import { MentionedText } from "@graffiti/ui/people/MentionedText";
import { MentionTextarea } from "@graffiti/ui/people/MentionTextarea";
import { VendorByline } from "@graffiti/ui/vendors/VendorNames";
import { Button, Group, Stack, Text } from "@mantine/core";
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CircleHalfIcon,
  DotOutlineIcon,
  PencilSimpleIcon,
  PlusIcon,
  SignatureIcon,
  TrashIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { formatAge } from "../../../estate/days";
import { PEOPLE, VIEWER } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { REFERRED } from "./estate-issues";
import type { IssueEntry } from "./estate-issues";
import { FileChips } from "./file-rows";
import { TAGGABLE } from "./owner-face";

import classes from "./issues.module.css";

type IssueTimelineProps = {
  entries: ReadonlyArray<IssueEntry>;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
};

/** What people said and what happened, in one order, the latest first. */
export const IssueTimeline = ({ entries, onEdit, onDelete }: IssueTimelineProps) => {
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <MessageStack>
      {entries.toReversed().map((entry) => {
        const { id, kind, by, vendor, on, text, files = [], isEdited, isDeleted } = entry;

        if (isDeleted || kind === "event") {
          const Glyph = isDeleted ? TrashIcon : getEventIcon(text);

          return (
            <MessageEventLine key={id} size={28} mark={<Glyph size={14} />}>
              <Stack gap={6}>
                {`${isDeleted ? `${by} deleted a comment` : text} · ${formatAge(on, TODAY)}`}
                {files.length > 0 && <FileChips names={files} />}
              </Stack>
            </MessageEventLine>
          );
        }

        return (
          <MessageRow
            key={id}
            author={by}
            mark={<AccountAvatar name={by} size={28} />}
            meta={
              <>
                {vendor && (
                  <>
                    <VendorByline name={vendor} />
                    {" · "}
                  </>
                )}
                {`${formatAge(on, TODAY)}${isEdited ? " · Edited" : ""}`}
              </>
            }
            actions={
              by === VIEWER && (
                <ActionsButton
                  size="sm"
                  label="More for your comment"
                  actions={() => [
                    {
                      label: "Edit",
                      icon: PencilSimpleIcon,
                      group: "primary",
                      onSelect: () => setEditingId(id),
                    },
                    {
                      label: "Delete",
                      icon: TrashIcon,
                      group: "destructive",
                      confirm: {
                        title: "Delete this comment?",
                        body: "A line stays here saying that you deleted one. An admin can still read it.",
                        action: "Delete",
                        loadingLabel: "Deleting…",
                        onConfirm: async () => onDelete(id),
                      },
                    },
                  ]}
                />
              )
            }
          >
            {editingId === id ? (
              <EditComment
                text={text}
                onSave={(edited) => {
                  onEdit(id, edited);
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <Stack gap={6}>
                {text !== "" && (
                  <Text size="sm" className={classes.description}>
                    <MentionedText text={text} people={PEOPLE} issues={REFERRED} />
                  </Text>
                )}
                {files.length > 0 && <FileChips names={files} />}
              </Stack>
            )}
          </MessageRow>
        );
      })}
    </MessageStack>
  );
};

type EditCommentProps = {
  text: string;
  onSave: (text: string) => void;
  onCancel: () => void;
};

const EditComment = ({ text, onSave, onCancel }: EditCommentProps) => {
  const [edited, setEdited] = useState(text);

  return (
    <Stack gap={6}>
      <MentionTextarea
        aria-label="Your comment"
        autosize
        data-autofocus
        people={TAGGABLE}
        issues={REFERRED}
        value={edited}
        onChange={setEdited}
      />
      <Group gap={6}>
        <Button
          size="compact-sm"
          disabled={edited.trim() === ""}
          onClick={() => onSave(edited.trim())}
        >
          Save
        </Button>
        <Button size="compact-sm" variant="default" onClick={onCancel}>
          Cancel
        </Button>
      </Group>
    </Stack>
  );
};

// The made-up events hold only their sentence, so their mark is read from it.
const getEventIcon = (text: string) => {
  if (/as done|to Done|Closed/.test(text)) {
    return CheckCircleIcon;
  }

  if (text.includes("In progress")) {
    return CircleHalfIcon;
  }

  if (text.includes("signers")) {
    return SignatureIcon;
  }

  if (text.includes("schedule")) {
    return ArrowsClockwiseIcon;
  }

  if (text.includes("opened it")) {
    return PlusIcon;
  }

  return /took it|gave it|owner/.test(text) ? UserIcon : DotOutlineIcon;
};
