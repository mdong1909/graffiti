import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, List, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";

type TeamRemovalDialogProps = {
  /** Who is being removed. Open while there's someone. */
  names: ReadonlyArray<string>;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Asks before the page's save also switches people's accounts off. */
export const TeamRemovalDialog = ({ names, onCancel, onConfirm }: TeamRemovalDialogProps) => (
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
        <Button color="red" onClick={onConfirm}>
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
        Their account is switched off and they lose access. Their name stays on past work, and their
        drafts and documents still out for signing go to the owner. An admin can switch the account
        back on.
      </Text>
      <Text size="sm">
        If a document still needs their signature, the documents page lists it so you can put
        someone else in their place.
      </Text>
    </FormSection>
  </Dialog>
);
