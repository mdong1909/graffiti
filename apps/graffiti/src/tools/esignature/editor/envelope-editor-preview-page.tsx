import type { Faker } from "@faker-js/faker";
import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { ZFieldAndMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { extractFieldInsertionValues } from "@graffiti/shared/utils/envelope-signing.ts";
import { isEnvelopeEditable } from "@graffiti/shared/utils/envelope.ts";
import { toCheckboxCustomText } from "@graffiti/shared/utils/fields.ts";
import { extractFullInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Notice } from "@graffiti/ui/Notice";
import { FileTextIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { match } from "ts-pattern";

import {
  EnvelopeRenderProvider,
  useCurrentEnvelopeRender,
} from "~/tools/esignature/viewer/envelope-render-provider";

import { EnvelopeRendererFileSelector } from "../viewer/envelope-file-selector";
import { EnvelopeGenericPageRenderer } from "../viewer/envelope-generic-page-renderer";
import { EnvelopePdfViewer } from "../viewer/envelope-pdf-viewer";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

import classes from "./envelope-editor-preview-page.module.css";

export const EnvelopeEditorPreviewPage = () => {
  const { envelope, editorFields } = useCurrentEnvelopeEditor();

  const { currentEnvelopeItem, fields } = useCurrentEnvelopeRender();

  const scrollableContainerRef = useRef<HTMLDivElement>(null);

  const [fakerInstance, setFakerInstance] = useState<Faker | null>(null);

  useEffect(() => {
    void import("@faker-js/faker/locale/en").then((mod) => {
      setFakerInstance(mod.faker);
    });
  }, []);

  const fieldsWithPlaceholders = useMemo(() => {
    if (!fakerInstance) {
      return [];
    }

    const faker = fakerInstance;
    return fields.map((field) => {
      const fieldMeta = ZFieldAndMetaSchema.parse(field);

      const recipient = envelope.recipients.find((recipient) => recipient.id === field.recipientId);

      if (!recipient) {
        throw new Error("Recipient not found");
      }

      faker.seed(recipient.id);

      const recipientName = recipient.name || faker.person.fullName();
      const recipientEmail = recipient.email || faker.internet.email();

      faker.seed([recipient.id, ...Array.from(field.id, (char) => char.charCodeAt(0))]);

      return {
        ...field,
        inserted: true,
        ...match(fieldMeta)
          .with({ type: FieldType.TEXT }, ({ fieldMeta }) => {
            let text = fieldMeta?.text || faker.lorem.words(5);

            if (fieldMeta?.characterLimit) {
              text = text.slice(0, fieldMeta?.characterLimit);
            }

            return {
              customText: text,
            };
          })
          .with({ type: FieldType.NUMBER }, ({ fieldMeta }) => {
            let number = fieldMeta?.value ?? "";

            if (number === "") {
              number = faker.number
                .int({
                  min: fieldMeta?.minValue ?? 0,
                  max: fieldMeta?.maxValue ?? 1000,
                })
                .toString();
            }

            return {
              customText: number,
            };
          })
          .with({ type: FieldType.DATE }, () => {
            const date = extractFieldInsertionValues({
              fieldValue: {
                type: FieldType.DATE,
                value: true,
              },
              field,
              documentMeta: envelope.documentMeta,
            });

            return {
              customText: date.customText,
            };
          })
          .with({ type: FieldType.EMAIL }, () => {
            return {
              customText: recipientEmail,
            };
          })
          .with({ type: FieldType.NAME }, () => {
            return {
              customText: recipientName,
            };
          })
          .with({ type: FieldType.INITIALS }, () => {
            return {
              customText: extractFullInitials(recipientName),
            };
          })
          .with({ type: FieldType.RADIO }, ({ fieldMeta }) => {
            const values = fieldMeta?.values ?? [];

            if (values.length === 0) {
              return "";
            }

            let customText: string;

            const preselectedValue = values.findIndex((value) => value.checked);

            if (preselectedValue !== -1) {
              customText = preselectedValue.toString();
            } else {
              const randomIndex = faker.number.int({ min: 0, max: values.length - 1 });
              customText = randomIndex.toString();
            }

            return {
              customText,
            };
          })
          .with({ type: FieldType.CHECKBOX }, ({ fieldMeta }) => {
            let checkedValues: Array<number> = [];

            const values = fieldMeta?.values ?? [];

            values.forEach((value, index) => {
              if (value.checked) {
                checkedValues.push(index);
              }
            });

            if (checkedValues.length === 0 && values.length > 0) {
              const numberOfValues = fieldMeta?.validationLength || 1;

              checkedValues = Array.from({ length: numberOfValues }, (_, index) => index);
            }

            return {
              customText: toCheckboxCustomText(checkedValues),
            };
          })
          .with({ type: FieldType.DROPDOWN }, ({ fieldMeta }) => {
            const values = fieldMeta?.values ?? [];

            let customText = fieldMeta?.defaultValue || "";

            if (!customText && values.length > 0) {
              const randomIndex = faker.number.int({ min: 0, max: values.length - 1 });
              customText = values[randomIndex].value;
            }

            return {
              customText,
            };
          })
          .with({ type: FieldType.SIGNATURE }, () => {
            return {
              customText: "",
              signature: {
                signatureImageAsBase64: "",
                typedSignature: recipientName,
              },
            };
          })
          .with({ type: FieldType.FREE_SIGNATURE }, () => {
            return {
              customText: "",
            };
          })
          .exhaustive(),
      };
    });
  }, [fields, envelope, fakerInstance]);

  /**
   * Set the selected recipient to the first recipient in the envelope.
   */
  const selectFirstRecipient = useEffectEvent(() => {
    editorFields.setSelectedRecipient(envelope.recipients[0]?.id ?? null);
  });

  useEffect(() => {
    selectFirstRecipient();
  }, []);

  // Override the parent renderer provider so we can inject custom fields.
  return (
    <EnvelopeRenderProvider
      version="current"
      envelope={envelope}
      envelopeItems={envelope.envelopeItems}
      token={undefined}
      fields={fieldsWithPlaceholders}
      contents={envelope.contents}
      recipients={envelope.recipients.map((recipient) => ({
        ...recipient,
        signingStatus: SigningStatus.SIGNED,
      }))}
      overrideSettings={{
        mode: "export",
      }}
    >
      <div className={classes.root}>
        <div className={classes.scroller} ref={scrollableContainerRef}>
          {/* Horizontal envelope item selector */}
          <EnvelopeRendererFileSelector
            className={classes.fileSelector}
            fields={editorFields.localFields}
          />

          {isEnvelopeEditable(envelope) ? (
            <Notice tone="warning" title="Preview Mode" className={classes.alert}>
              Preview what the signed document will look like with placeholder data
            </Notice>
          ) : (
            <Notice
              tone="info"
              icon={LockSimpleIcon}
              title="This document has been sent, so it can no longer be edited"
              className={classes.alert}
            >
              Its signers, fields and files stay as they were sent, so everyone signs the same
              document. To change them, cancel it and send a new one. This preview uses placeholder
              data.
            </Notice>
          )}

          {/* Document View */}
          <div className={classes.document}>
            {currentEnvelopeItem !== null ? (
              <EnvelopePdfViewer
                customPageRenderer={EnvelopeGenericPageRenderer}
                scrollParentRef={scrollableContainerRef}
                errorMessage={PDF_VIEWER_ERROR_MESSAGES.preview}
                toolbar={["zoom"]}
              />
            ) : (
              <EmptyNote icon={FileTextIcon} bordered className={classes.empty}>
                No documents found. Please upload a document to continue.
              </EmptyNote>
            )}
          </div>
        </div>
      </div>
    </EnvelopeRenderProvider>
  );
};
