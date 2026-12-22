import { getBoundingClientRect } from "@graffiti/client/get-bounding-client-rect.ts";
import { useDocumentElement } from "@graffiti/client/hooks/use-document-element.ts";
import { PDF_VIEWER_PAGE_SELECTOR } from "@graffiti/shared/constants/pdf-viewer.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { FIELD_META_DEFAULT_VALUES } from "@graffiti/shared/types/field-meta.ts";
import { canRecipientFieldsBeModified } from "@graffiti/shared/utils/recipients.ts";
import { getRecipientColorStyles } from "@graffiti/ui/lib/recipient-color-classes";
import { cn } from "@graffiti/ui/lib/utils";
import { FRIENDLY_FIELD_TYPE } from "@graffiti/ui/primitives/document-flow/types";
import { useCurrentEnvelopeEditor } from "@graffiti/ui/providers/envelope-editor-provider";
import {
  AddressBookIcon,
  CalendarIcon,
  CheckSquareIcon,
  DiscIcon,
  EnvelopeIcon,
  HashIcon,
  ListIcon,
  SignatureIcon,
  TextAlignLeftIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState } from "react";

import classes from "./envelope-editor-drag-drop.module.css";

const MIN_HEIGHT_PX = 12;
const MIN_WIDTH_PX = 36;

const DEFAULT_HEIGHT_PX = MIN_HEIGHT_PX * 2.5;
const DEFAULT_WIDTH_PX = MIN_WIDTH_PX * 2.5;

const FIELD_BOUNDS = {
  height: DEFAULT_HEIGHT_PX,
  width: DEFAULT_WIDTH_PX,
};

export const fieldButtonList = [
  {
    type: FieldType.SIGNATURE,
    icon: SignatureIcon,
    name: "Signature",
    className: classes.signatureLabel,
  },
  {
    type: FieldType.EMAIL,
    icon: EnvelopeIcon,
    name: "Email",
  },
  {
    type: FieldType.NAME,
    icon: UserIcon,
    name: "Name",
  },
  {
    type: FieldType.INITIALS,
    icon: AddressBookIcon,
    name: "Initials",
  },
  {
    type: FieldType.DATE,
    icon: CalendarIcon,
    name: "Date",
  },
  {
    type: FieldType.TEXT,
    icon: TextAlignLeftIcon,
    name: "Text",
  },
  {
    type: FieldType.NUMBER,
    icon: HashIcon,
    name: "Number",
  },
  {
    type: FieldType.RADIO,
    icon: DiscIcon,
    name: "Radio",
  },
  {
    type: FieldType.CHECKBOX,
    icon: CheckSquareIcon,
    name: "Checkbox",
  },
  {
    type: FieldType.DROPDOWN,
    icon: ListIcon,
    name: "Dropdown",
  },
];

type EnvelopeEditorFieldDragDropProps = {
  selectedRecipientId: number | null;
  selectedEnvelopeItemId: string | null;
};

export const EnvelopeEditorFieldDragDrop = ({
  selectedRecipientId,
  selectedEnvelopeItemId,
}: EnvelopeEditorFieldDragDropProps) => {
  const { envelope, editorFields, isTemplate, getRecipientColorKey, setIsPlacingItem } =
    useCurrentEnvelopeEditor();

  const [selectedField, setSelectedField] = useState<FieldType | null>(null);

  // Let the canvas know a field is being placed, so it can get its selection
  // out of the way of the placement click.
  useEffect(() => {
    setIsPlacingItem(selectedField !== null);

    return () => {
      setIsPlacingItem(false);
    };
  }, [selectedField, setIsPlacingItem]);

  const { isWithinPageBounds, getPage } = useDocumentElement();

  const isFieldsDisabled = useMemo(() => {
    const selectedSigner = envelope.recipients.find(
      (recipient) => recipient.id === selectedRecipientId,
    );
    const fields = envelope.fields;

    if (!selectedSigner) {
      return true;
    }

    // Allow fields to be modified for templates regardless of anything.
    if (isTemplate) {
      return false;
    }

    return !canRecipientFieldsBeModified(selectedSigner, fields);
  }, [selectedRecipientId, envelope.recipients, envelope.fields]);

  const [isFieldWithinBounds, setIsFieldWithinBounds] = useState(false);
  const [coords, setCoords] = useState({
    x: 0,
    y: 0,
  });

  const onMouseMove = useCallback(
    (event: MouseEvent) => {
      setIsFieldWithinBounds(
        isWithinPageBounds(
          event,
          PDF_VIEWER_PAGE_SELECTOR,
          FIELD_BOUNDS.width,
          FIELD_BOUNDS.height,
        ),
      );

      setCoords({
        x: event.clientX - FIELD_BOUNDS.width / 2,
        y: event.clientY - FIELD_BOUNDS.height / 2,
      });
    },
    [isWithinPageBounds],
  );

  const onMouseClick = useCallback(
    (event: MouseEvent) => {
      if (!selectedField || !selectedRecipientId || !selectedEnvelopeItemId) {
        return;
      }

      const $page = getPage(event, PDF_VIEWER_PAGE_SELECTOR);

      if (
        !$page ||
        !isWithinPageBounds(
          event,
          PDF_VIEWER_PAGE_SELECTOR,
          FIELD_BOUNDS.width,
          FIELD_BOUNDS.height,
        )
      ) {
        setSelectedField(null);
        return;
      }

      const { top, left, height, width } = getBoundingClientRect($page);

      const pageNumber = Number.parseInt($page.getAttribute("data-page-number") ?? "1", 10);

      // Calculate x and y as a percentage of the page width and height
      let pageX = ((event.pageX - left) / width) * 100;
      let pageY = ((event.pageY - top) / height) * 100;

      // Get the bounds as a percentage of the page width and height
      const fieldPageWidth = (FIELD_BOUNDS.width / width) * 100;
      const fieldPageHeight = (FIELD_BOUNDS.height / height) * 100;

      // And center it based on the bounds
      pageX -= fieldPageWidth / 2;
      pageY -= fieldPageHeight / 2;

      const field = {
        formId: nanoid(12),
        envelopeItemId: selectedEnvelopeItemId,
        type: selectedField,
        page: pageNumber,
        positionX: pageX,
        positionY: pageY,
        width: fieldPageWidth,
        height: fieldPageHeight,
        recipientId: selectedRecipientId,
        fieldMeta: structuredClone(FIELD_META_DEFAULT_VALUES[selectedField]),
      };

      editorFields.addField(field);

      setIsFieldWithinBounds(false);
      setSelectedField(null);
    },
    [
      isWithinPageBounds,
      selectedField,
      selectedRecipientId,
      selectedEnvelopeItemId,
      getPage,
      editorFields,
    ],
  );

  useEffect(() => {
    if (selectedField) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseClick);
    }

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseClick);
    };
  }, [onMouseClick, onMouseMove, selectedField]);

  const selectedRecipientStyles = useMemo(
    () => getRecipientColorStyles(getRecipientColorKey(selectedRecipientId ?? -1)),
    [selectedRecipientId, getRecipientColorKey],
  );

  return (
    <>
      <div className={classes.buttons}>
        {fieldButtonList.map((field) => (
          <button
            disabled={isFieldsDisabled}
            key={field.type}
            type="button"
            onClick={() => setSelectedField(field.type)}
            onMouseDown={() => setSelectedField(field.type)}
            data-selected={selectedField === field.type ? true : undefined}
            className={cn(classes.button, selectedRecipientStyles.fieldButton)}
          >
            <p
              className={cn(
                classes.buttonLabel,
                field.className,
                selectedRecipientStyles.fieldButtonText,
              )}
            >
              {field.type !== FieldType.SIGNATURE && <field.icon size={16} />}
              {field.name}
            </p>
          </button>
        ))}
      </div>

      {selectedField && (
        <div
          data-outside={!isFieldWithinBounds || undefined}
          className={cn(
            classes.ghost,
            selectedRecipientStyles.base,
            selectedField === FieldType.SIGNATURE && classes.ghostSignature,
          )}
          style={{
            top: coords.y,
            left: coords.x,
            height: FIELD_BOUNDS.height,
            width: FIELD_BOUNDS.width,
          }}
        >
          <span className={classes.ghostLabel}>{FRIENDLY_FIELD_TYPE[selectedField]}</span>
        </div>
      )}
    </>
  );
};
