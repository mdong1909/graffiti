import { FieldType } from "@graffiti/shared/records/enums.ts";
import { FIELD_TYPE_LABELS } from "@graffiti/shared/utils/fields.ts";
import { canRecipientHaveFields } from "@graffiti/shared/utils/recipients.ts";
import { getRecipientLabel } from "@graffiti/shared/utils/signing-request.ts";
import { FieldButtons, FieldsPanel } from "@graffiti/ui/signing/FieldsPanel";
import { signerColorStyle } from "@graffiti/ui/signing/SignerDot";
import { SignerMenu } from "@graffiti/ui/signing/SignerMenu";
import { useState } from "react";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { FILLED_BY_SIGNER, FILLED_AUTOMATICALLY } from "./field-kinds";
import { ManageSignersDialog } from "./manage-signers-dialog";
import { RequestSignatures } from "./request-signatures";
import { useFieldPlacement } from "./use-field-placement";

import classes from "./envelope-fields-panel.module.css";

/** Who signs and what they fill in, then sending it. */
export const EnvelopeFieldsPanel = () => {
  const { envelope, editorFields, getRecipientColorKey, finishEditingRecipients } =
    useCurrentEnvelopeEditor();

  const [isManaging, setIsManaging] = useState(false);
  const [isSavingSigners, setIsSavingSigners] = useState(false);

  const placement = useFieldPlacement(envelope.envelopeItems[0]?.id ?? null);

  const { recipients } = envelope;
  const { selectedRecipient } = editorFields;
  const color = getRecipientColorKey(selectedRecipient?.id ?? -1);

  // Reading the saved signers back into the form would undo anything typed into it by then, so the
  // dialog can't open again until that's done.
  const onCloseSigners = async () => {
    setIsManaging(false);
    setIsSavingSigners(true);

    try {
      await finishEditingRecipients();
    } catch {
      // What was typed stays in the form and is tried again. The header says it isn't saved.
    } finally {
      setIsSavingSigners(false);
    }
  };

  const fieldButtons = {
    color,
    picked: placement.picked,
    isDisabled: selectedRecipient === null,
    onPick: placement.pick,
    onPlace: placement.placeInView,
  };

  return (
    <>
      <FieldsPanel
        signer={
          <SignerMenu
            signers={recipients.filter(canRecipientHaveFields).map((recipient) => ({
              id: recipient.id,
              label: getRecipientLabel(recipient, recipients),
              color: getRecipientColorKey(recipient.id),
            }))}
            activeId={selectedRecipient?.id ?? null}
            isDisabled={isSavingSigners}
            onChoose={(id) => editorFields.setSelectedRecipient(Number(id))}
            onManage={() => setIsManaging(true)}
          />
        }
        footer={<RequestSignatures isDisabled={isSavingSigners} />}
      >
        <FieldButtons title="Drag onto the document" kinds={FILLED_BY_SIGNER} {...fieldButtons} />
        <FieldButtons
          title="Filled in automatically"
          kinds={FILLED_AUTOMATICALLY}
          {...fieldButtons}
        />
      </FieldsPanel>

      {placement.held && (
        <div
          className={classes.held}
          data-held-field
          data-handwritten={HANDWRITTEN.has(placement.held.type) || undefined}
          style={{
            ...signerColorStyle(color),
            ...placement.held.size,
            top: placement.held.point.y - placement.held.size.height / 2,
            left: placement.held.point.x - placement.held.size.width / 2,
          }}
        >
          {FIELD_TYPE_LABELS[placement.held.type]}
        </div>
      )}

      <ManageSignersDialog opened={isManaging} onClose={() => void onCloseSigners()} />
    </>
  );
};

/** Drawn in the signature's handwriting once they're on the page. */
const HANDWRITTEN = new Set<FieldType>([FieldType.SIGNATURE, FieldType.INITIALS]);
