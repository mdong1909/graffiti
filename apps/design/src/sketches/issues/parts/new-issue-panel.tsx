import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { Disclosure } from "@graffiti/ui/Disclosure";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SidePanel } from "@graffiti/ui/SidePanel";
import {
  Button,
  FileButton,
  Group,
  MultiSelect,
  Select,
  Stack,
  Textarea,
  TextInput,
} from "@mantine/core";
import { CameraIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PEOPLE } from "../../../estate/settings/people";
import { ESTATE_CATEGORIES } from "../../files/parts/estate-categories";
import { ATTACHED_TYPES } from "./composer";
import { DEFAULT_OWNER } from "./estate-issues";
import type { VisitItem } from "./estate-issues";
import { getFileIcon } from "./file-rows";
import { EMPTY_DRAFT } from "./use-issues";
import type { IssueDraft } from "./use-issues";

import classes from "./issues.module.css";

type NewIssuePanelProps = {
  /** The equipment it can be about, when it starts from there. The first one is picked. */
  equipment?: ReadonlyArray<Pick<VisitItem, "id" | "name">>;
  onCreate: (draft: IssueDraft) => void;
  onClose: () => void;
};

/** A new issue. Only its title is needed. */
export const NewIssuePanel = ({ equipment = [], onCreate, onClose }: NewIssuePanelProps) => {
  const [draft, setDraft] = useState<IssueDraft>({
    ...EMPTY_DRAFT,
    equipmentIds: equipment.slice(0, 1).map(({ id }) => id),
  });

  const change = (changes: Partial<IssueDraft>) => setDraft({ ...draft, ...changes });

  return (
    <SidePanel title="New issue" isModal isHeld={draft.title !== ""} onClose={onClose}>
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({ ...draft, title: draft.title.trim() });
        }}
      >
        <div className={classes.fields}>
          <FormSection>
            <Stack gap="md">
              <TextInput
                label="Title"
                placeholder="Replace lift 2’s door sensor"
                data-autofocus
                required
                maxLength={255}
                value={draft.title}
                onChange={(event) => change({ title: event.currentTarget.value })}
              />
              {equipment.length > 0 && (
                <Select
                  label="Equipment"
                  comboboxProps={INSIDE}
                  allowDeselect={false}
                  data={equipment.map(({ id, name }) => ({ value: id, label: name }))}
                  value={draft.equipmentIds[0] ?? null}
                  onChange={(id) => change({ equipmentIds: id === null ? [] : [id] })}
                />
              )}
              <Select
                label="Owner"
                allowDeselect={false}
                comboboxProps={INSIDE}
                data={PEOPLE.map(({ name }) => name)}
                value={draft.owner}
                onChange={(owner) => change({ owner: owner ?? DEFAULT_OWNER })}
              />
              <Group gap={6}>
                <FileButton
                  multiple
                  accept={ATTACHED_TYPES}
                  onChange={(added) =>
                    change({ files: [...draft.files, ...added.map(({ name }) => name)] })
                  }
                >
                  {(props) => (
                    <Button
                      {...props}
                      variant="default"
                      size="compact-sm"
                      leftSection={<CameraIcon size={14} />}
                    >
                      Add photos or PDFs
                    </Button>
                  )}
                </FileButton>
                {draft.files.map((name) => (
                  <AttachmentChip
                    key={name}
                    icon={getFileIcon(name)}
                    name={name}
                    onRemove={() => change({ files: draft.files.filter((each) => each !== name) })}
                  />
                ))}
              </Group>
              <Disclosure label="More">
                <Stack gap="md" pt="sm">
                  <TextInput
                    type="date"
                    label="Due"
                    value={draft.dueOn}
                    onChange={(event) => change({ dueOn: event.currentTarget.value })}
                  />
                  <Textarea
                    label="Description"
                    autosize
                    minRows={3}
                    value={draft.description}
                    onChange={(event) => change({ description: event.currentTarget.value })}
                  />
                  <MultiSelect
                    label="Categories"
                    comboboxProps={INSIDE}
                    data={ESTATE_CATEGORIES.map(({ name }) => name)}
                    value={[...draft.categories]}
                    onChange={(categories) => change({ categories })}
                  />
                </Stack>
              </Disclosure>
            </Stack>
          </FormSection>
        </div>
        <OverlayFooter>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={draft.title.trim() === ""}>
            Create issue
          </Button>
        </OverlayFooter>
      </form>
    </SidePanel>
  );
};

// A list drawn outside the panel would count as a click outside it, which closes it.
const INSIDE = { withinPortal: false };
