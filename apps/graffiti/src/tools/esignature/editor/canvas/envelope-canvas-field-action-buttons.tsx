import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { matchesSearch } from "@graffiti/ui/lib/search-match";
import { FRIENDLY_FIELD_TYPE } from "@graffiti/ui/primitives/document-flow/types";
import {
  SearchDialog,
  SearchEmpty,
  SearchList,
  SearchOption,
} from "@graffiti/ui/primitives/search-list";
import { useCurrentEnvelopeEditor } from "@graffiti/ui/providers/envelope-editor-provider";
import {
  CopySimpleIcon,
  ShapesIcon,
  StackIcon,
  TrashIcon,
  UserCircleIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { fieldButtonList } from "../envelope-editor-fields-drag-drop";
import { EnvelopeRecipientPicker } from "../envelope-recipient-selector";
import {
  EnvelopeCanvasActionButton,
  EnvelopeCanvasActionButtonGroup,
} from "./envelope-canvas-action-bar";

import classes from "./envelope-canvas.module.css";

type EnvelopeCanvasFieldActionButtonsProps = {
  selectedFieldFormIds: Array<string>;
  onDuplicate: () => void;
  onDuplicateOnAllPages: () => void;
  onDelete: () => void;
  onChangeRecipient: (recipientId: number) => void;
  onChangeFieldType: (type: FieldType) => void;
};

export const EnvelopeCanvasFieldActionButtons = ({
  selectedFieldFormIds,
  onDuplicate,
  onDuplicateOnAllPages,
  onDelete,
  onChangeRecipient,
  onChangeFieldType,
}: EnvelopeCanvasFieldActionButtonsProps) => {
  const [showRecipientSelector, setShowRecipientSelector] = useState(false);
  const [showFieldTypeSelector, setShowFieldTypeSelector] = useState(false);

  const { editorFields, envelope } = useCurrentEnvelopeEditor();

  const selectedFields = useMemo(
    () => editorFields.localFields.filter((field) => selectedFieldFormIds.includes(field.formId)),
    [editorFields.localFields, selectedFieldFormIds],
  );

  const preselectedFieldType = useMemo(() => {
    if (selectedFields.length === 0) {
      return null;
    }

    const firstType = selectedFields[0].type;
    const isTypesSame = selectedFields.every((field) => field.type === firstType);

    return isTypesSame ? firstType : null;
  }, [selectedFields]);

  const preselectedRecipient = useMemo(() => {
    if (selectedFields.length === 0) {
      return null;
    }

    const recipient = envelope.recipients.find(
      (recipient) => recipient.id === selectedFields[0].recipientId,
    );

    if (!recipient) {
      return null;
    }

    const isRecipientsSame = selectedFields.every((field) => field.recipientId === recipient.id);

    return isRecipientsSame ? recipient : null;
  }, [selectedFields, envelope.recipients]);

  return (
    <>
      <EnvelopeCanvasActionButtonGroup>
        <EnvelopeCanvasActionButton
          title="Change Recipient"
          icon={UserCircleIcon}
          onClick={() => setShowRecipientSelector(true)}
        />

        <EnvelopeCanvasActionButton
          title="Change Field Type"
          icon={ShapesIcon}
          onClick={() => setShowFieldTypeSelector(true)}
        />

        <EnvelopeCanvasActionButton title="Duplicate" icon={CopySimpleIcon} onClick={onDuplicate} />

        <EnvelopeCanvasActionButton
          title="Duplicate on all pages"
          icon={StackIcon}
          onClick={onDuplicateOnAllPages}
        />

        <EnvelopeCanvasActionButton title="Remove" icon={TrashIcon} onClick={onDelete} />
      </EnvelopeCanvasActionButtonGroup>

      <SearchDialog
        label="Change recipient"
        open={showRecipientSelector}
        onOpenChange={setShowRecipientSelector}
      >
        <EnvelopeRecipientPicker
          size="lg"
          label="Select a recipient"
          placeholder="Select a recipient"
          selectedRecipient={preselectedRecipient}
          onSelectedRecipientChange={(recipient) => {
            editorFields.setSelectedRecipient(recipient.id);
            onChangeRecipient(recipient.id);
            setShowRecipientSelector(false);
          }}
          onEscape={() => setShowRecipientSelector(false)}
          recipients={envelope.recipients}
          fields={envelope.fields}
        />
      </SearchDialog>

      <SearchDialog
        label="Change field type"
        open={showFieldTypeSelector}
        onOpenChange={setShowFieldTypeSelector}
      >
        <FieldTypePicker
          preselectedFieldType={preselectedFieldType}
          onPick={(type) => {
            onChangeFieldType(type);
            setShowFieldTypeSelector(false);
          }}
          onEscape={() => setShowFieldTypeSelector(false)}
        />
      </SearchDialog>
    </>
  );
};

type FieldTypePickerProps = {
  preselectedFieldType: FieldType | null;
  onPick: (type: FieldType) => void;
  onEscape: () => void;
};

const FieldTypePicker = ({ preselectedFieldType, onPick, onEscape }: FieldTypePickerProps) => {
  const [query, setQuery] = useState("");

  const shownFields = fieldButtonList.filter((field) =>
    matchesSearch(query, [FRIENDLY_FIELD_TYPE[field.type]]),
  );

  return (
    <SearchList
      size="lg"
      label="Select a field type"
      placeholder="Select a field type"
      query={query}
      onQueryChange={setQuery}
      onOptionSubmit={(value) => {
        const field = fieldButtonList.find((button) => button.type === value);

        if (field) {
          onPick(field.type);
        }
      }}
      onEscape={onEscape}
    >
      {shownFields.length === 0 && (
        <SearchEmpty>No field type matching this description was found.</SearchEmpty>
      )}

      {shownFields.map((field) => {
        const FieldIcon = field.icon;

        return (
          <SearchOption
            key={field.type}
            value={field.type}
            active={field.type === preselectedFieldType}
          >
            <FieldIcon size={16} />
            <span className={classes.truncate}>{FRIENDLY_FIELD_TYPE[field.type]}</span>
          </SearchOption>
        );
      })}
    </SearchList>
  );
};
