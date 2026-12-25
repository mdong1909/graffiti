import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, List, Select, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { IssueAgent } from "./team-settings-rows";

type TeamRemovalDialogProps = {
  /** Who is being removed. Open while there's someone. */
  names: ReadonlyArray<string>;
  /** Who could get new issues instead, when whoever gets them now is being removed. */
  newIssueAgents: ReadonlyArray<IssueAgent>;
  onCancel: () => void;
  /** With who was picked for new issues, or null when nobody had to be. */
  onConfirm: (issueOwnerId: number | null) => void;
};

/** Asks before the page's save also switches people's accounts off. */
export const TeamRemovalDialog = ({
  names,
  newIssueAgents,
  onCancel,
  onConfirm,
}: TeamRemovalDialogProps) => {
  const [picked, setPicked] = useState<number | null>(null);
  const issueOwner = newIssueAgents.find(({ userId }) => userId === picked);
  const mustPick = newIssueAgents.length > 0;

  return (
    <Dialog
      opened={names.length > 0}
      onClose={onCancel}
      size="xs"
      icon={TrashIcon}
      title={names.length === 1 ? "Remove 1 member?" : `Remove ${names.length} members?`}
      footer={
        <>
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            color="red"
            onClick={() => onConfirm(issueOwner?.userId ?? null)}
            disabled={mustPick && !issueOwner}
          >
            Remove and save
          </Button>
        </>
      }
    >
      <FormSection>
        <List size="sm">
          {names.map((name, index) => (
            <List.Item key={index} fw={600}>
              {name}
            </List.Item>
          ))}
        </List>
        <Text size="sm">
          Their account is switched off and they lose access. Their name stays on past work, and
          their drafts and documents still out for signing go to the owner. Their open issues go to
          whoever gets new ones. An admin can switch the account back on.
        </Text>
        <Text size="sm">
          If a document still needs their signature, the documents page lists it so you can put
          someone else in their place.
        </Text>
        {mustPick && (
          <Select
            label="Who gets new issues now?"
            description="The open issues of whoever is leaving go to them too."
            placeholder="Pick an agent"
            data={newIssueAgents.map(({ userId, name }) => ({
              value: String(userId),
              label: name,
            }))}
            allowDeselect={false}
            value={issueOwner ? String(issueOwner.userId) : null}
            onChange={(value) => setPicked(value === null ? null : Number(value))}
          />
        )}
      </FormSection>
    </Dialog>
  );
};
