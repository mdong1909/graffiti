import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { FieldType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { EnvelopeContentType } from "@graffiti/shared/types/envelope-content-meta.ts";
import { FIELD_META_DEFAULT_VALUES } from "@graffiti/shared/types/field-meta.ts";
import type { TFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { getFieldMetaForType } from "@graffiti/shared/utils/field-meta-for-type.ts";
import { getOverlappingFieldPairs } from "@graffiti/shared/utils/fields-overlap.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Divider, Tabs } from "@mantine/core";
import { CursorIcon, FileTextIcon, PencilSimpleIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import { isDeepEqual } from "remeda";
import { match } from "ts-pattern";

import { FadeIn } from "~/client/ui/fade-in";
import { useCurrentEnvelopeRender } from "~/tools/esignature/viewer/envelope-render-provider";

import { useSearchParams } from "../../../client/url/use-search-params";
import { EnvelopeRendererFileSelector } from "../viewer/envelope-file-selector";
import { EnvelopePdfViewer } from "../viewer/envelope-pdf-viewer";
import { ContentImageUploadDialog } from "./content-image-upload-dialog";
import { ContentSettingsFormProvider } from "./content-settings-form-provider";
import { EnvelopeEditorContentDragDrop } from "./envelope-editor-content-drag-drop";
import { EnvelopeEditorFieldDragDrop } from "./envelope-editor-fields-drag-drop";
import { EnvelopeEditorFieldsPageRenderer } from "./envelope-editor-fields-page-renderer";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import type { EnvelopeEditorTab } from "./envelope-editor-provider";
import { EnvelopeItemEditDialog } from "./envelope-item-edit-dialog";
import { EnvelopeRecipientSelector } from "./envelope-recipient-selector";
import { EditorContentHighlightForm } from "./forms/editor-content-highlight-form";
import { EditorContentImageSettings } from "./forms/editor-content-image-settings";
import { EditorContentLineForm } from "./forms/editor-content-line-form";
import { EditorContentShapeForm } from "./forms/editor-content-shape-form";
import { EditorContentTextForm } from "./forms/editor-content-text-form";
import { EditorFieldCheckboxForm } from "./forms/editor-field-checkbox-form";
import { EditorFieldFontSizeForm } from "./forms/editor-field-font-size-form";
import { EditorFieldInitialsForm } from "./forms/editor-field-initials-form";
import { EditorFieldTextForm } from "./forms/editor-field-text-form";

import classes from "./envelope-editor-fields-page.module.css";

const FieldSettingsTypeTranslations: Record<FieldType, string> = {
  [FieldType.SIGNATURE]: "Signature Settings",
  [FieldType.FREE_SIGNATURE]: "Free Signature Settings",
  [FieldType.TEXT]: "Text Settings",
  [FieldType.DATE]: "Date Settings",
  [FieldType.EMAIL]: "Email Settings",
  [FieldType.NAME]: "Name Settings",
  [FieldType.INITIALS]: "Initials Settings",
  [FieldType.CHECKBOX]: "Checkbox Settings",
};

const ContentSettingsTypeTranslations: Record<EnvelopeContentType, string> = {
  [EnvelopeContentType.TEXT]: "Text Settings",
  [EnvelopeContentType.LINE]: "Line Settings",
  [EnvelopeContentType.SHAPE]: "Shape Settings",
  [EnvelopeContentType.HIGHLIGHT]: "Highlight Settings",
  [EnvelopeContentType.IMAGE]: "Image Settings",
};

export const EnvelopeEditorFieldsPage = () => {
  const [searchParams] = useSearchParams();

  const scrollableContainerRef = useRef<HTMLDivElement>(null);

  const {
    envelope,
    editorFields,
    editorContents,
    navigateToStep,
    editorConfig,
    selectedEditorTab,
    setSelectedEditorTab,
  } = useCurrentEnvelopeEditor();

  const { currentEnvelopeItem, viewerControls } = useCurrentEnvelopeRender();

  // Fields are hidden on the contents tab so the page reads as the document itself.
  const onEditorTabChange = (tab: EnvelopeEditorTab) => {
    setSelectedEditorTab(tab);
    viewerControls.setFieldsVisibility(tab === "contents" ? "hidden" : "visible");
    viewerControls.setContentsVisibility("visible");
  };

  const selectedField = structuredClone(editorFields.selectedField);

  const selectedContent = useMemo(
    () => structuredClone(editorContents.selectedContent),
    [editorContents.selectedContent],
  );

  /**
   * Debounce the fields used for overlap detection so we don't recompute on every
   * small drag/resize movement, which is expensive on large field counts and can
   * bog down lower-end devices.
   */
  const debouncedLocalFields = useDebouncedValue(editorFields.localFields, 300);

  /**
   * Fields that significantly overlap each other. Overlapping fields render poorly in
   * the editor and can behave unexpectedly during signing, so we warn the author here.
   */
  const overlappingFieldPairs = getOverlappingFieldPairs(
    debouncedLocalFields.map((field) => ({
      id: field.formId,
      envelopeItemId: field.envelopeItemId,
      page: field.page,
      positionX: field.positionX,
      positionY: field.positionY,
      width: field.width,
      height: field.height,
    })),
  );

  const updateSelectedFieldMeta = (fieldMeta: TFieldMetaSchema) => {
    if (!selectedField) {
      return;
    }

    const isMetaSame = isDeepEqual(selectedField.fieldMeta, fieldMeta);

    if (isMetaSame) {
      return;
    }

    editorFields.updateFieldByFormId(selectedField.formId, { fieldMeta });
  };

  /**
   * Set the selected recipient to the first recipient in the envelope.
   */
  const selectFirstRecipient = useEffectEvent(() => {
    const firstSelectableRecipient = envelope.recipients.find(
      (recipient) => recipient.role === RecipientRole.SIGNER,
    );

    editorFields.setSelectedRecipient(firstSelectableRecipient?.id ?? null);
  });

  useEffect(() => {
    selectFirstRecipient();
  }, []);

  const clearSelectionOnOtherItems = useEffectEvent(() => {
    if (
      editorFields.selectedField &&
      editorFields.selectedField.envelopeItemId !== currentEnvelopeItem?.id
    ) {
      editorFields.setSelectedField(null);
    }

    if (
      editorContents.selectedContent &&
      editorContents.selectedContent.envelopeItemId !== currentEnvelopeItem?.id
    ) {
      editorContents.setSelectedContent(null);
    }
  });

  useEffect(() => {
    clearSelectionOnOtherItems();
  }, [currentEnvelopeItem?.id]);

  const { allowContents } = editorConfig.actions;

  if (!editorConfig.general.allowAddFieldsStep) {
    return null;
  }

  return (
    <>
      {/* Never keyed: remounting it would remount the PDF viewer beneath it. */}
      <ContentSettingsFormProvider content={selectedContent ?? null}>
        <div className={classes.root}>
          <div className={classes.scroller} ref={scrollableContainerRef}>
            {/* Horizontal envelope item selector */}
            <EnvelopeRendererFileSelector
              className={classes.fileSelector}
              fields={editorFields.localFields}
              renderItemAction={
                editorConfig.envelopeItems !== null && editorConfig.envelopeItems.allowReplace
                  ? (item) => (
                      <div className={classes.itemAction}>
                        <div
                          data-selected={currentEnvelopeItem?.id === item.id || undefined}
                          className={classes.itemDot}
                        />
                        <EnvelopeItemEditDialog
                          envelopeItem={item}
                          allowConfigureTitle={
                            editorConfig.envelopeItems?.allowConfigureTitle ?? false
                          }
                          trigger={
                            <span
                              className={classes.itemEdit}
                              onClick={(e) => e.stopPropagation()}
                              data-testid={`envelope-item-edit-button-${item.id}`}
                            >
                              <PencilSimpleIcon size={14} />
                            </span>
                          }
                        />
                      </div>
                    )
                  : undefined
              }
            />

            {/* Document View */}
            <div className={classes.document}>
              {envelope.recipients.length === 0 && (
                <Notice
                  tone="neutral"
                  title="Missing Recipients"
                  className={classes.missingRecipients}
                  action={
                    <Button variant="default" onClick={() => void navigateToStep("upload")}>
                      Add Recipients
                    </Button>
                  }
                >
                  You need at least one recipient to add fields
                </Notice>
              )}

              {overlappingFieldPairs.length > 0 && (
                <Notice
                  tone="warning"
                  title="Overlapping fields detected"
                  className={classes.overlapping}
                >
                  Some fields are placed on top of each other. This may complicate the signing
                  process or cause fields to not work as expected.
                </Notice>
              )}

              {currentEnvelopeItem !== null ? (
                <EnvelopePdfViewer
                  customPageRenderer={EnvelopeEditorFieldsPageRenderer}
                  scrollParentRef={scrollableContainerRef}
                  errorMessage={PDF_VIEWER_ERROR_MESSAGES.editor}
                  toolbar={allowContents ? ["zoom", "fields", "contents"] : ["zoom", "fields"]}
                />
              ) : (
                <EmptyNote icon={FileTextIcon} bordered className={classes.empty}>
                  No documents found. Please upload a document to continue.
                </EmptyNote>
              )}
            </div>
          </div>

          {/* Right Section - Form Fields Panel */}
          {currentEnvelopeItem && envelope.recipients.length > 0 && (
            <div className={classes.panel}>
              <Tabs
                value={selectedEditorTab}
                onChange={(value) =>
                  value && onEditorTabChange(parseOneOf(["fields", "contents"], value))
                }
                keepMounted={false}
              >
                {allowContents && (
                  <Tabs.List grow className={classes.tabsList}>
                    <Tabs.Tab value="fields" leftSection={<CursorIcon size={14} />}>
                      Fields
                    </Tabs.Tab>

                    <Tabs.Tab value="contents" leftSection={<SquaresFourIcon size={14} />}>
                      Contents
                    </Tabs.Tab>
                  </Tabs.List>
                )}

                {/* Fields tab */}
                <Tabs.Panel value="fields" pt="xs">
                  {/* Recipient selector section. */}
                  <section className={classes.section}>
                    <h3 className={classes.sectionHeading}>Selected Recipient</h3>

                    <EnvelopeRecipientSelector
                      selectedRecipient={editorFields.selectedRecipient}
                      onSelectedRecipientChange={(recipient) =>
                        editorFields.setSelectedRecipient(recipient.id)
                      }
                      recipients={envelope.recipients}
                      fields={envelope.fields}
                      className={classes.fullWidth}
                      align="end"
                    />
                  </section>

                  <Divider className={classes.separator} />

                  {/* Add fields section. */}
                  <section className={classes.section}>
                    <h3 className={classes.sectionHeading}>Add Fields</h3>

                    <EnvelopeEditorFieldDragDrop
                      selectedRecipientId={editorFields.selectedRecipient?.id ?? null}
                      selectedEnvelopeItemId={currentEnvelopeItem?.id ?? null}
                    />
                  </section>

                  {/* Field details section. */}
                  <FadeIn key={editorFields.selectedField?.formId}>
                    {selectedField && (
                      <section>
                        <Divider className={classes.separator} />

                        {searchParams.get("devmode") && (
                          <>
                            <div className={classes.section}>
                              <h3 className={classes.devHeading}>Developer Mode</h3>

                              <div className={classes.devInfo}>
                                {selectedField.id && (
                                  <p>
                                    <span className={classes.devLabel}>Field ID:</span>{" "}
                                    {selectedField.id}
                                  </p>
                                )}
                                <p>
                                  <span className={classes.devLabel}>Recipient ID:</span>{" "}
                                  {selectedField.recipientId}
                                </p>
                                <p>
                                  <span className={classes.devLabel}>Pos X:</span>{" "}
                                  {selectedField.positionX.toFixed(2)}
                                </p>
                                <p>
                                  <span className={classes.devLabel}>Pos Y:</span>{" "}
                                  {selectedField.positionY.toFixed(2)}
                                </p>
                                <p>
                                  <span className={classes.devLabel}>Width:</span>{" "}
                                  {selectedField.width.toFixed(2)}
                                </p>
                                <p>
                                  <span className={classes.devLabel}>Height:</span>{" "}
                                  {selectedField.height.toFixed(2)}
                                </p>
                              </div>
                            </div>

                            <Divider className={classes.separator} />
                          </>
                        )}

                        <div className={classes.settings}>
                          <h3 className={classes.settingsHeading}>
                            {FieldSettingsTypeTranslations[selectedField.type]}
                          </h3>

                          {match(selectedField.type)
                            .with(
                              FieldType.SIGNATURE,
                              FieldType.DATE,
                              FieldType.EMAIL,
                              FieldType.NAME,
                              (type) => (
                                <EditorFieldFontSizeForm
                                  key={type}
                                  fontSize={
                                    selectedField.fieldMeta?.fontSize ??
                                    FIELD_META_DEFAULT_VALUES[type]?.fontSize
                                  }
                                  description={
                                    type === FieldType.SIGNATURE
                                      ? "The typed signature font size"
                                      : undefined
                                  }
                                  onValueChange={(fontSize) => {
                                    const fieldMeta =
                                      selectedField.fieldMeta ?? FIELD_META_DEFAULT_VALUES[type];

                                    updateSelectedFieldMeta(
                                      fieldMeta && { ...fieldMeta, fontSize },
                                    );
                                  }}
                                />
                              ),
                            )
                            .with(FieldType.CHECKBOX, () => (
                              <EditorFieldCheckboxForm
                                value={getFieldMetaForType(selectedField.fieldMeta, "checkbox")}
                                onValueChange={(value) => updateSelectedFieldMeta(value)}
                              />
                            ))
                            .with(FieldType.INITIALS, () => (
                              <EditorFieldInitialsForm
                                value={getFieldMetaForType(selectedField.fieldMeta, "initials")}
                                onValueChange={(value) => updateSelectedFieldMeta(value)}
                              />
                            ))
                            .with(FieldType.TEXT, () => (
                              <EditorFieldTextForm
                                value={getFieldMetaForType(selectedField.fieldMeta, "text")}
                                onValueChange={(value) => updateSelectedFieldMeta(value)}
                              />
                            ))
                            .with(FieldType.FREE_SIGNATURE, () => null)
                            .exhaustive()}
                        </div>
                      </section>
                    )}
                  </FadeIn>
                </Tabs.Panel>

                {/* Contents tab */}
                {allowContents && (
                  <Tabs.Panel value="contents" pt="xs">
                    <section className={classes.section}>
                      <h3 className={classes.sectionHeading}>Add Content</h3>

                      <EnvelopeEditorContentDragDrop
                        selectedEnvelopeItemId={currentEnvelopeItem?.id ?? null}
                      />
                    </section>

                    {/* Content details section. */}
                    <FadeIn key={editorContents.selectedContent?.formId}>
                      {selectedContent && (
                        <section>
                          <Divider className={classes.separator} />

                          <div className={classes.settings}>
                            <h3 className={classes.settingsHeading}>
                              {ContentSettingsTypeTranslations[selectedContent.contentMeta.type]}
                            </h3>

                            {match(selectedContent.contentMeta.type)
                              .with(EnvelopeContentType.TEXT, () => <EditorContentTextForm />)
                              .with(EnvelopeContentType.LINE, () => <EditorContentLineForm />)
                              .with(EnvelopeContentType.SHAPE, () => <EditorContentShapeForm />)
                              .with(EnvelopeContentType.HIGHLIGHT, () => (
                                <EditorContentHighlightForm />
                              ))
                              .with(EnvelopeContentType.IMAGE, () => (
                                <EditorContentImageSettings
                                  formId={selectedContent.formId}
                                  dataContentId={selectedContent.dataContentId ?? null}
                                />
                              ))
                              .exhaustive()}
                          </div>
                        </section>
                      )}
                    </FadeIn>
                  </Tabs.Panel>
                )}
              </Tabs>
            </div>
          )}
        </div>
      </ContentSettingsFormProvider>

      <ContentImageUploadDialog.Root />
    </>
  );
};
