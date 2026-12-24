import { renderStaticContents } from "@graffiti/shared/content-renderer/render-static-contents.ts";
import { createFieldCanvasStyleCache } from "@graffiti/shared/field-renderer/field-canvas-style.ts";
import type { FieldCanvasStyleCache } from "@graffiti/shared/field-renderer/field-canvas-style.ts";
import {
  FIELD_SPINNER_NAME,
  syncFieldSpinner,
} from "@graffiti/shared/field-renderer/field-generic-items.ts";
import { renderField } from "@graffiti/shared/field-renderer/render-field.ts";
import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient, Signature } from "@graffiti/shared/records/rows.ts";
import type { TEnvelope } from "@graffiti/shared/types/envelope.ts";
import { ZFullFieldSchema } from "@graffiti/shared/types/field.ts";
import { areContentsImprinted } from "@graffiti/shared/utils/envelope.ts";
import { FIELD_TYPE_LABELS } from "@graffiti/shared/utils/fields.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { extractFullInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import type { PendingField } from "@graffiti/shared/utils/signing-items.ts";
import { clsx } from "clsx";
import Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { match } from "ts-pattern";

import { EnvelopeRecipientFieldTooltip } from "~/tools/esignature/viewer/envelope-recipient-field-tooltip";
import { useCurrentEnvelopeRender } from "~/tools/esignature/viewer/envelope-render-provider";
import type { PageRenderData } from "~/tools/esignature/viewer/envelope-render-provider";
import { usePageRenderer } from "~/tools/esignature/viewer/use-page-renderer";

import { EnvelopeFieldToolTip } from "./envelope-field-tooltip";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { handleCheckboxFieldClick } from "./fields/checkbox-field";
import { handleEmailFieldClick } from "./fields/email-field";
import { handleInitialsFieldClick } from "./fields/initial-field";
import { handleNameFieldClick } from "./fields/name-field";
import { handleSignatureFieldClick } from "./fields/signature-field";
import { handleTextFieldClick } from "./fields/text-field";

import classes from "./envelope-signer-page-renderer.module.css";

type GenericLocalField = TEnvelope["fields"][number] & {
  recipient: Pick<Recipient, "id" | "name" | "email" | "signingStatus">;
};

/**
 * What a field was last drawn from. The field is only redrawn when one of these changes.
 */
type CachedRenderField = Pick<Field, "inserted" | "customText"> & {
  isHighlightedAsPending: boolean;
};

export const EnvelopeSignerPageRenderer = ({ pageData }: { pageData: PageRenderData }) => {
  const { currentEnvelopeItem, contentImages, setRenderError } = useCurrentEnvelopeRender();

  const {
    envelopeData,
    recipientFields,
    pendingRecipientFields,
    signingFieldIds,
    showPendingFieldTooltip,
    signField: signFieldInternal,
    email: emailState,
    setEmail,
    fullName: fullNameState,
    setFullName,
    signature: signatureState,
    setSignature,
  } = useRequiredEnvelopeSigningContext();

  // Note: We're using refs here due to the closure within the signField function.
  const fullName = useRef(fullNameState);
  const email = useRef(emailState);
  const signature = useRef(signatureState);

  useEffect(() => {
    fullName.current = fullNameState;
    email.current = emailState;
    signature.current = signatureState;
  }, [fullNameState, emailState, signatureState]);

  const cachedRenderFields = useRef<Map<string, CachedRenderField>>(new Map());

  const { stage, pageLayer, konvaContainer, unscaledViewport } = usePageRenderer(
    ({ stage, pageLayer }) => createPageCanvas(stage, pageLayer),
    pageData,
  );

  const { scale, pageNumber } = pageData;

  const { envelope } = envelopeData;

  const localPageFields = useMemo(() => {
    return recipientFields.filter(
      (field) => field.page === pageNumber && field.envelopeItemId === currentEnvelopeItem?.id,
    );
  }, [recipientFields, pageNumber, currentEnvelopeItem?.id]);

  const pendingFieldIds = useMemo(
    () => new Set(pendingRecipientFields.map(({ field }) => field.id)),
    [pendingRecipientFields],
  );

  const nextPendingField = pendingRecipientFields[0];

  const [failedFieldId, setFailedFieldId] = useState<string | null>(null);

  const failedField = failedFieldId
    ? localPageFields.find((field) => field.id === failedFieldId)
    : undefined;

  const isFieldHighlightedAsPending = (fieldId: string) =>
    showPendingFieldTooltip && pendingFieldIds.has(fieldId);

  /**
   * Fields on the signing page are green, orange while highlighted as pending. The date is
   * filled in for the signer, so it is drawn as something they can't change.
   */
  const getSigningFieldColor = (field: Pick<Field, "id" | "type">): TRecipientColor => {
    if (field.type === FieldType.DATE) {
      return "readOnly";
    }

    return isFieldHighlightedAsPending(field.id) ? "orange" : "green";
  };

  /**
   * Returns fields that have been fully signed by other recipients for this specific
   * page.
   */
  const localPageOtherRecipientFields = useMemo((): Array<GenericLocalField> => {
    const signedRecipients = envelope.recipients.filter(
      (recipient) => recipient.signingStatus === SigningStatus.SIGNED,
    );

    return signedRecipients.flatMap((recipient) => {
      return recipient.fields
        .filter(
          (field) =>
            field.page === pageNumber &&
            field.envelopeItemId === currentEnvelopeItem?.id &&
            field.inserted,
        )
        .map((field) => ({
          ...field,
          recipient: {
            id: recipient.id,
            name: recipient.name,
            email: recipient.email,
            signingStatus: recipient.signingStatus,
            role: recipient.role,
          },
        }));
    });
  }, [envelope.recipients, pageNumber, currentEnvelopeItem?.id]);

  const unsafeRenderFieldOnLayer = (
    unparsedField: Field & { signature?: Signature | null },
    fieldCanvasStyleCache: FieldCanvasStyleCache,
  ) => {
    if (!pageLayer.current) {
      logger.error("Layer not loaded yet");
      return;
    }

    const fieldToRender = ZFullFieldSchema.parse(unparsedField);

    const isValidating = isFieldHighlightedAsPending(fieldToRender.id);

    const color = getSigningFieldColor(fieldToRender);

    const { fieldGroup } = renderField({
      scale,
      pageLayer: pageLayer.current,
      field: {
        renderId: fieldToRender.id,
        ...fieldToRender,
        width: Number(fieldToRender.width),
        height: Number(fieldToRender.height),
        positionX: Number(fieldToRender.positionX),
        positionY: Number(fieldToRender.positionY),
        isValidating,
        signature: unparsedField.signature,
      },
      translations: FIELD_TYPE_LABELS,
      pageWidth: unscaledViewport.width,
      pageHeight: unscaledViewport.height,
      color,
      mode: "sign",
      fieldCanvasStyleCache,
    });

    syncFieldSpinner(fieldGroup, signingFieldIds.has(fieldToRender.id));

    const handleFieldGroupClick = (e: KonvaEventObject<Event>) => {
      const currentTarget = e.currentTarget;
      const target: Konva.Node = e.target;

      if (!(currentTarget instanceof Konva.Group)) {
        return;
      }

      const foundField = localPageFields.find((f) => f.id === unparsedField.id);
      const isSigning = currentTarget.findOne(`.${FIELD_SPINNER_NAME}`) !== undefined;

      if (!foundField) {
        return;
      }

      // Ticks are quick to make one after another, so one made during a save waits for it instead of being dropped.
      if (isSigning && foundField.type !== FieldType.CHECKBOX) {
        return;
      }

      const localEmail = email.current;
      const localFullName = fullName.current;

      const parsedFoundField = ZFullFieldSchema.parse(foundField);

      match(parsedFoundField)
        /**
         * CHECKBOX FIELD.
         */
        .with({ type: FieldType.CHECKBOX }, (field) => {
          const clickedCheckboxIndex = Number(target.getAttr("internalCheckboxIndex"));

          if (Number.isNaN(clickedCheckboxIndex)) {
            return;
          }

          void signField(field.id, (latestField) =>
            handleCheckboxFieldClick({
              field: latestField,
              clickedCheckboxIndex,
            }),
          );
        })
        /**
         * TEXT FIELD.
         */
        .with({ type: FieldType.TEXT }, (field) => {
          void handleTextFieldClick({ field, text: null }).then(async (payload) => {
            if (payload) {
              await signField(field.id, payload);
            }
          });
        })
        /**
         * EMAIL FIELD.
         */
        .with({ type: FieldType.EMAIL }, (field) => {
          void handleEmailFieldClick({ field, email: localEmail, placeholderEmail: null }).then(
            async (payload) => {
              if (payload) {
                await signField(field.id, payload);
              }

              if (payload?.value) {
                setEmail(payload.value);
              }
            },
          );
        })
        /**
         * INITIALS FIELD.
         */
        .with({ type: FieldType.INITIALS }, (field) => {
          const initials = localFullName ? extractFullInitials(localFullName) : null;

          void handleInitialsFieldClick({ field, initials }).then(async (payload) => {
            if (payload) {
              await signField(field.id, payload);
            }
          });
        })
        /**
         * NAME FIELD.
         */
        .with({ type: FieldType.NAME }, (field) => {
          void handleNameFieldClick({ field, name: localFullName }).then(async (payload) => {
            if (payload) {
              await signField(field.id, payload);
            }

            if (payload?.value) {
              setFullName(payload.value);
            }
          });
        })
        /**
         * DATE FIELD. It is filled in when the recipient completes, so there is nothing to click.
         */
        .with({ type: FieldType.DATE }, () => undefined)
        /**
         * SIGNATURE FIELD.
         */
        .with({ type: FieldType.SIGNATURE }, (field) => {
          void handleSignatureFieldClick({
            field,
            fullName: fullName.current,
            signature: signature.current,
          }).then(async (payload) => {
            if (!payload) {
              return;
            }

            await signField(field.id, payload);

            if (payload.value) {
              setSignature(payload.value);
            }
          });
        })
        .exhaustive();
    };

    // Not pointerdown: the dialog would mount and focus its input, then the browser's mousedown
    // default action would move focus to <body>.
    fieldGroup.off("pointerclick");
    fieldGroup.on("pointerclick", handleFieldGroupClick);
  };

  const renderFieldOnLayer = (
    unparsedField: Field & { signature?: Signature | null },
    fieldCanvasStyleCache: FieldCanvasStyleCache,
  ) => {
    try {
      unsafeRenderFieldOnLayer(unparsedField, fieldCanvasStyleCache);
    } catch (error) {
      logger.error(error);

      setRenderError(true);
    }
  };

  const renderFields = () => {
    if (!pageLayer.current) {
      logger.error("Layer not loaded yet");
      return;
    }

    const fieldCanvasStyleCache = createFieldCanvasStyleCache();

    // Render current recipient fields which have changed or are not currently rendered.
    for (const field of localPageFields) {
      const existingCachedField = cachedRenderFields.current.get(field.id);
      const isFieldCurrentlyRendered = pageLayer.current.findOne(`#${field.id}`);
      const isHighlightedAsPending = isFieldHighlightedAsPending(field.id);

      if (
        !isFieldCurrentlyRendered ||
        !existingCachedField ||
        existingCachedField.inserted !== field.inserted ||
        existingCachedField.customText !== field.customText ||
        existingCachedField.isHighlightedAsPending !== isHighlightedAsPending
      ) {
        renderFieldOnLayer(field, fieldCanvasStyleCache);

        cachedRenderFields.current.set(field.id, {
          inserted: field.inserted,
          customText: field.customText,
          isHighlightedAsPending,
        });
      }
    }

    // Render other recipient signed and inserted fields.
    for (const field of localPageOtherRecipientFields) {
      try {
        const { fieldGroup } = renderField({
          scale,
          pageLayer: pageLayer.current,
          field: {
            renderId: field.id,
            ...field,
            width: Number(field.width),
            height: Number(field.height),
            positionX: Number(field.positionX),
            positionY: Number(field.positionY),
            fieldMeta: field.fieldMeta,
          },
          translations: FIELD_TYPE_LABELS,
          pageWidth: unscaledViewport.width,
          pageHeight: unscaledViewport.height,
          color: "readOnly",
          editable: false,
          mode: "sign",
          fieldCanvasStyleCache,
        });

        // Other-recipient fields are display-only — they have no click handlers
        // and shouldn't intercept events meant for the current recipient's
        // fields. Disable hit detection on the entire group.
        fieldGroup.listening(false);
      } catch (error) {
        logger.error("Unable to render one or more fields belonging to other recipients.");
        logger.error(error);
      }
    }
  };

  const signField = async (...[fieldId, value]: Parameters<typeof signFieldInternal>) => {
    setFailedFieldId(null);

    try {
      await signFieldInternal(fieldId, value);
    } catch (error) {
      logger.error(error);

      setFailedFieldId(fieldId);

      throw error;
    }
  };

  // Direct templates are signed without being sent, so their contents are not
  // imprinted in the PDF yet and must still be rendered.
  const renderContents = () => {
    if (!pageLayer.current || areContentsImprinted(envelope.status)) {
      return;
    }

    try {
      renderStaticContents({
        contents: envelope.contents.filter(
          (content) =>
            content.contentMeta.page === pageNumber &&
            content.envelopeItemId === currentEnvelopeItem?.id,
        ),
        pageLayer: pageLayer.current,
        pageWidth: unscaledViewport.width,
        pageHeight: unscaledViewport.height,
        scale,
        mode: "sign",
        images: contentImages.images,
      });
    } catch (error) {
      logger.error(error);
      setRenderError(true);
    }
  };

  /**
   * Initialize the Konva page canvas and all fields and interactions.
   */
  function createPageCanvas(_currentStage: Konva.Stage, currentPageLayer: Konva.Layer) {
    renderContents();
    renderFields();
    currentPageLayer.batchDraw();
  }

  /**
   * Render fields when they are changed or inserted.
   */
  const drawFields = useEffectEvent(() => {
    if (!pageLayer.current || !stage.current) {
      return;
    }

    renderFields();

    pageLayer.current.batchDraw();
  });

  useEffect(() => {
    drawFields();
  }, [localPageFields, showPendingFieldTooltip, pendingFieldIds]);

  /**
   * Spinners don't change the cached field data, so sync them directly whenever they change. Full re-renders pick them up through the render path.
   */
  useEffect(() => {
    if (!pageLayer.current) {
      return;
    }

    for (const field of localPageFields) {
      const fieldGroup = pageLayer.current.findOne(`#${field.id}`);

      if (fieldGroup instanceof Konva.Group) {
        syncFieldSpinner(fieldGroup, signingFieldIds.has(field.id));
      }
    }

    pageLayer.current.batchDraw();
  }, [signingFieldIds, localPageFields, pageLayer]);

  if (!currentEnvelopeItem) {
    return null;
  }

  return (
    <>
      {showPendingFieldTooltip &&
        nextPendingField &&
        nextPendingField.field.envelopeItemId === currentEnvelopeItem?.id &&
        nextPendingField.field.page === pageNumber &&
        nextPendingField.field.id !== failedField?.id && (
          <EnvelopeFieldToolTip
            key={nextPendingField.field.id}
            field={nextPendingField.field}
            color="warning"
            open
          >
            <PendingFieldTooltipMessage validationError={nextPendingField.validationError} />
          </EnvelopeFieldToolTip>
        )}

      {failedField && (
        <EnvelopeFieldToolTip
          key={`failed-${failedField.id}`}
          field={failedField}
          color="warning"
          open
        >
          <span role="alert">An error occurred while signing the field.</span>
        </EnvelopeFieldToolTip>
      )}

      {localPageOtherRecipientFields.map((field) => (
        <EnvelopeRecipientFieldTooltip
          key={field.id}
          field={field}
          showFieldStatus
          showRecipientTooltip
        />
      ))}

      {/* The element Konva will inject it's canvas into. */}
      <div className={clsx("konva-container", classes.konvaContainer)} ref={konvaContainer} />
    </>
  );
};

/**
 * Explains what the recipient must do to resolve a pending field.
 */
const PendingFieldTooltipMessage = ({ validationError }: Pick<PendingField, "validationError">) => {
  if (!validationError) {
    return <>Click to insert field</>;
  }

  return match(validationError.validationRule)
    .with(">=", () =>
      validationError.validationLength === 1
        ? `Select at least ${validationError.validationLength} option`
        : `Select at least ${validationError.validationLength} options`,
    )
    .with("=", () =>
      validationError.validationLength === 1
        ? `Select exactly ${validationError.validationLength} option`
        : `Select exactly ${validationError.validationLength} options`,
    )
    .with("<=", () =>
      validationError.validationLength === 1
        ? `Select at most ${validationError.validationLength} option`
        : `Select at most ${validationError.validationLength} options`,
    )
    .exhaustive();
};
