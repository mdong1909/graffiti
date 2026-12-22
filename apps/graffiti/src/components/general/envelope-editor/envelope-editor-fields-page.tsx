import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import type { TLocalField } from "@graffiti/client/hooks/use-editor-fields.ts";
import type { NormalizedFieldWithContext } from "@graffiti/shared/ai/detect-fields/types.ts";
import { canFieldTypeBeGrouped } from "@graffiti/shared/constants/field-groups.ts";
import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { DocumentStatus, FieldType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { EnvelopeContentType } from "@graffiti/shared/types/envelope-content-meta.ts";
import { FIELD_META_DEFAULT_VALUES } from "@graffiti/shared/types/field-meta.ts";
import type { TFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { getEnvelopeItemPermissions } from "@graffiti/shared/utils/envelope.ts";
import { validateFieldGroup } from "@graffiti/shared/utils/field-groups.ts";
import { getFieldMetaForType } from "@graffiti/shared/utils/field-meta-for-type.ts";
import { getOverlappingFieldPairs } from "@graffiti/shared/utils/fields-overlap.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { canRecipientFieldsBeModified } from "@graffiti/shared/utils/recipients.ts";
import { AnimateGenericFadeInOut } from "@graffiti/ui/components/animate/animate-generic-fade-in-out";
import type { FieldGroupAutoCompleteOption } from "@graffiti/ui/components/field/field-group-autocomplete-input";
import { Button } from "@graffiti/ui/primitives/button";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Separator } from "@graffiti/ui/primitives/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@graffiti/ui/primitives/tabs";
import type { EnvelopeEditorTab } from "@graffiti/ui/providers/envelope-editor-provider";
import { useCurrentEnvelopeEditor } from "@graffiti/ui/providers/envelope-editor-provider";
import { useCurrentEnvelopeRender } from "@graffiti/ui/providers/envelope-render-provider";
import {
  CursorIcon,
  FileTextIcon,
  PencilSimpleIcon,
  SparkleIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { isDeepEqual } from "remeda";
import { match } from "ts-pattern";

import { AiFeaturesEnableDialog } from "~/components/dialogs/ai-features-enable-dialog";
import { AiFieldDetectionDialog } from "~/components/dialogs/ai-field-detection-dialog";
import { EnvelopeItemEditDialog } from "~/components/dialogs/envelope-item-edit-dialog";
import { EditorContentHighlightForm } from "~/components/forms/editor/editor-content-highlight-form";
import { EditorContentImageSettings } from "~/components/forms/editor/editor-content-image-settings";
import { EditorContentLineForm } from "~/components/forms/editor/editor-content-line-form";
import { EditorContentShapeForm } from "~/components/forms/editor/editor-content-shape-form";
import { EditorContentTextForm } from "~/components/forms/editor/editor-content-text-form";
import { EditorFieldAdvancedForm } from "~/components/forms/editor/editor-field-advanced-form";
import type { EditorFieldAdvancedFormValue } from "~/components/forms/editor/editor-field-advanced-form";
import { EditorFieldCheckboxForm } from "~/components/forms/editor/editor-field-checkbox-form";
import { EditorFieldDateForm } from "~/components/forms/editor/editor-field-date-form";
import { EditorFieldDropdownForm } from "~/components/forms/editor/editor-field-dropdown-form";
import { EditorFieldEmailForm } from "~/components/forms/editor/editor-field-email-form";
import { EditorFieldInitialsForm } from "~/components/forms/editor/editor-field-initials-form";
import { EditorFieldNameForm } from "~/components/forms/editor/editor-field-name-form";
import { EditorFieldNumberForm } from "~/components/forms/editor/editor-field-number-form";
import { EditorFieldRadioForm } from "~/components/forms/editor/editor-field-radio-form";
import { EditorFieldSignatureForm } from "~/components/forms/editor/editor-field-signature-form";
import { EditorFieldTextForm } from "~/components/forms/editor/editor-field-text-form";
import { EnvelopePdfViewer } from "~/components/general/pdf-viewer/envelope-pdf-viewer";
import { useCurrentTeam } from "~/providers/team";

import { useSearchParams } from "../../../../src/client/use-search-params";
import { ContentImageUploadDialog } from "./content-image-upload-dialog";
import { ContentSettingsFormProvider } from "./content-settings-form-provider";
import { EnvelopeEditorContentDragDrop } from "./envelope-editor-content-drag-drop";
import { EnvelopeEditorFieldDragDrop } from "./envelope-editor-fields-drag-drop";
import { EnvelopeEditorFieldsPageRenderer } from "./envelope-editor-fields-page-renderer";
import { EnvelopeRendererFileSelector } from "./envelope-file-selector";
import { EnvelopeRecipientSelector } from "./envelope-recipient-selector";

import classes from "./envelope-editor-fields-page.module.css";

const FieldSettingsTypeTranslations: Record<FieldType, string> = {
  [FieldType.SIGNATURE]: "Signature Settings",
  [FieldType.FREE_SIGNATURE]: "Free Signature Settings",
  [FieldType.TEXT]: "Text Settings",
  [FieldType.DATE]: "Date Settings",
  [FieldType.EMAIL]: "Email Settings",
  [FieldType.NAME]: "Name Settings",
  [FieldType.INITIALS]: "Initials Settings",
  [FieldType.NUMBER]: "Number Settings",
  [FieldType.RADIO]: "Radio Settings",
  [FieldType.CHECKBOX]: "Checkbox Settings",
  [FieldType.DROPDOWN]: "Dropdown Settings",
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

  const team = useCurrentTeam();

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

  const [isAiFieldDialogOpen, setIsAiFieldDialogOpen] = useState(false);
  const [isAiEnableDialogOpen, setIsAiEnableDialogOpen] = useState(false);
  const router = useRouter();

  const envelopeItemPermissions = useMemo(
    () => getEnvelopeItemPermissions(envelope, envelope.recipients),
    [envelope, envelope.recipients],
  );

  const selectedField = useMemo(
    () => structuredClone(editorFields.selectedField),
    [editorFields.selectedField],
  );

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
  const overlappingFieldPairs = useMemo(
    () =>
      getOverlappingFieldPairs(
        debouncedLocalFields.map((field) => ({
          id: field.formId,
          envelopeItemId: field.envelopeItemId,
          page: field.page,
          positionX: field.positionX,
          positionY: field.positionY,
          width: field.width,
          height: field.height,
        })),
      ),
    [debouncedLocalFields],
  );

  const updateSelectedFieldMeta = (fieldMeta: TFieldMetaSchema) => {
    if (!selectedField) {
      return;
    }

    const isMetaSame = isDeepEqual(selectedField.fieldMeta, fieldMeta);

    if (isMetaSame) {
      return;
    }

    // Group reconciliation (syncing shared meta to siblings) is handled by the editor fields hook.
    editorFields.updateFieldByFormId(selectedField.formId, { fieldMeta });
  };

  const updateSelectedFieldAdvanced = ({ groupId, externalId }: EditorFieldAdvancedFormValue) => {
    if (!selectedField) {
      return;
    }

    const isGroupIdSame = (selectedField.groupId ?? null) === groupId;
    const isExternalIdSame = (selectedField.externalId ?? null) === externalId;

    if (isGroupIdSame && isExternalIdSame) {
      return;
    }

    // Group reconciliation (adopting the new group's meta, keeping the old group valid)
    // is handled by the editor fields hook.
    editorFields.updateFieldByFormId(selectedField.formId, { groupId, externalId });
  };

  /**
   * Everything the group UI needs for the selected field, derived from the local fields.
   */
  const selectedFieldGroups = useMemo(() => {
    if (!selectedField) {
      return { allGroupIds: [], conflictingGroupIds: [], options: [], errors: [] };
    }

    const allGroupIds = new Set<string>();
    const joinableItemCountByGroupId = new Map<string, number>();
    const conflictingGroupIds = new Set<string>();

    const items: Array<TLocalField> = [];

    for (const field of editorFields.localFields) {
      if (!field.groupId) {
        continue;
      }

      allGroupIds.add(field.groupId);

      const isSameRecipientAndType =
        field.recipientId === selectedField.recipientId && field.type === selectedField.type;

      if (!isSameRecipientAndType) {
        conflictingGroupIds.add(field.groupId);
        continue;
      }

      if (field.groupId === selectedField.groupId) {
        items.push(field);
        continue;
      }

      joinableItemCountByGroupId.set(
        field.groupId,
        (joinableItemCountByGroupId.get(field.groupId) ?? 0) + 1,
      );
    }

    const errors = selectedField.groupId ? validateFieldGroup(selectedField.groupId, items) : [];

    return {
      allGroupIds: Array.from(allGroupIds),
      conflictingGroupIds: Array.from(conflictingGroupIds),
      options: Array.from(joinableItemCountByGroupId.entries()).map(
        ([groupId, itemCount]): FieldGroupAutoCompleteOption => ({ groupId, itemCount }),
      ),
      errors,
    };
  }, [
    selectedField?.formId,
    selectedField?.groupId,
    selectedField?.recipientId,
    selectedField?.type,
    editorFields.localFields,
  ]);

  const onFieldDetectionComplete = (fields: Array<NormalizedFieldWithContext>) => {
    for (const field of fields) {
      editorFields.addField({
        height: field.height,
        width: field.width,
        positionX: field.positionX,
        positionY: field.positionY,
        type: field.type,
        envelopeItemId: field.envelopeItemId,
        recipientId: field.recipientId,
        page: field.pageNumber,
        fieldMeta: structuredClone(FIELD_META_DEFAULT_VALUES[field.type]),
      });
    }

    setIsAiFieldDialogOpen(false);
  };

  /**
   * Set the selected recipient to the first recipient in the envelope.
   */
  useEffect(() => {
    const firstSelectableRecipient = envelope.recipients.find(
      (recipient) =>
        recipient.role === RecipientRole.SIGNER || recipient.role === RecipientRole.APPROVER,
    );

    editorFields.setSelectedRecipient(firstSelectableRecipient?.id ?? null);
  }, []);

  useEffect(() => {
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
  }, [currentEnvelopeItem?.id]);

  const onDetectClick = () => {
    if (!team.preferences.aiFeaturesEnabled) {
      setIsAiEnableDialogOpen(true);
      return;
    }

    setIsAiFieldDialogOpen(true);
  };

  const onAiFeaturesEnabled = () => {
    void router.refresh().then(() => {
      setIsAiEnableDialogOpen(false);
      setIsAiFieldDialogOpen(true);
    });
  };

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
            {editorFields.validationNotice && (
              <Notice
                tone="info"
                title={editorFields.validationNotice.title}
                onDismiss={editorFields.dismissValidationNotice}
                className={classes.validationNotice}
              >
                {editorFields.validationNotice.description}
              </Notice>
            )}

            {/* Horizontal envelope item selector */}
            <EnvelopeRendererFileSelector
              className={classes.fileSelector}
              fields={editorFields.localFields}
              renderItemAction={
                editorConfig.envelopeItems !== null &&
                editorConfig.envelopeItems.allowReplace &&
                envelopeItemPermissions.canFileBeChanged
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
                    <Button variant="outline" onClick={() => void navigateToStep("upload")}>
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
                onValueChange={(value) =>
                  onEditorTabChange(parseOneOf(["fields", "contents"], value))
                }
              >
                {allowContents && (
                  <TabsList className={classes.tabsList}>
                    <TabsTrigger className={classes.tab} value="fields">
                      <CursorIcon className={classes.tabIcon} size={14} />
                      Fields
                    </TabsTrigger>

                    <TabsTrigger className={classes.tab} value="contents">
                      <SquaresFourIcon className={classes.tabIcon} size={14} />
                      Contents
                    </TabsTrigger>
                  </TabsList>
                )}

                {/* Fields tab */}
                <TabsContent value="fields">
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

                    {editorFields.selectedRecipient &&
                      !canRecipientFieldsBeModified(
                        editorFields.selectedRecipient,
                        envelope.fields,
                      ) && (
                        <Notice tone="warning" className={classes.recipientAlert}>
                          This recipient can no longer be modified as they have signed a field, or
                          completed the document.
                        </Notice>
                      )}
                  </section>

                  <Separator className={classes.separator} />

                  {/* Add fields section. */}
                  <section className={classes.section}>
                    <h3 className={classes.sectionHeading}>Add Fields</h3>

                    <EnvelopeEditorFieldDragDrop
                      selectedRecipientId={editorFields.selectedRecipient?.id ?? null}
                      selectedEnvelopeItemId={currentEnvelopeItem?.id ?? null}
                    />

                    {editorConfig.fields?.allowAIDetection && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={classes.detect}
                          onClick={onDetectClick}
                          disabled={envelope.status !== DocumentStatus.DRAFT}
                          title={
                            envelope.status !== DocumentStatus.DRAFT
                              ? "You can only detect fields in draft envelopes"
                              : undefined
                          }
                        >
                          <SparkleIcon className={classes.detectIcon} size={16} />
                          Detect with AI
                        </Button>

                        <AiFieldDetectionDialog
                          open={isAiFieldDialogOpen}
                          onOpenChange={setIsAiFieldDialogOpen}
                          onComplete={onFieldDetectionComplete}
                          envelopeId={envelope.id}
                          envelopeItems={envelope.envelopeItems}
                          teamId={envelope.teamId}
                        />

                        <AiFeaturesEnableDialog
                          open={isAiEnableDialogOpen}
                          onOpenChange={setIsAiEnableDialogOpen}
                          onEnabled={onAiFeaturesEnabled}
                        />
                      </>
                    )}
                  </section>

                  {/* Field details section. */}
                  <AnimateGenericFadeInOut key={editorFields.selectedField?.formId}>
                    {selectedField && (
                      <section>
                        <Separator className={classes.separator} />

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

                            <Separator className={classes.separator} />
                          </>
                        )}

                        <div className={classes.settings}>
                          <h3 className={classes.settingsHeading}>
                            {FieldSettingsTypeTranslations[selectedField.type]}
                          </h3>

                          <div key={editorFields.getFieldMetaRewriteCount(selectedField.formId)}>
                            {match(selectedField.type)
                              .with(FieldType.SIGNATURE, () => (
                                <EditorFieldSignatureForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "signature")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.CHECKBOX, () => (
                                <EditorFieldCheckboxForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "checkbox")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.DATE, () => (
                                <EditorFieldDateForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "date")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.DROPDOWN, () => (
                                <EditorFieldDropdownForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "dropdown")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.EMAIL, () => (
                                <EditorFieldEmailForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "email")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.INITIALS, () => (
                                <EditorFieldInitialsForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "initials")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.NAME, () => (
                                <EditorFieldNameForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "name")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.NUMBER, () => (
                                <EditorFieldNumberForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "number")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.RADIO, () => (
                                <EditorFieldRadioForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "radio")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .with(FieldType.TEXT, () => (
                                <EditorFieldTextForm
                                  value={getFieldMetaForType(selectedField.fieldMeta, "text")}
                                  onValueChange={(value) => updateSelectedFieldMeta(value)}
                                />
                              ))
                              .otherwise(() => null)}
                          </div>

                          <Separator className={classes.bleedSeparator} />

                          <EditorFieldAdvancedForm
                            value={{
                              groupId: selectedField.groupId ?? null,
                              externalId: selectedField.externalId ?? null,
                            }}
                            onValueChange={updateSelectedFieldAdvanced}
                            isGroupable={canFieldTypeBeGrouped(selectedField.type)}
                            groupOptions={selectedFieldGroups.options}
                            conflictingGroupIds={selectedFieldGroups.conflictingGroupIds}
                            allGroupIds={selectedFieldGroups.allGroupIds}
                          />

                          {selectedFieldGroups.errors.length > 0 && (
                            <Notice
                              tone="danger"
                              title="Invalid field group"
                              className={classes.groupErrors}
                              data-testid="field-form-group-errors"
                            >
                              <ul className={classes.errorList}>
                                {selectedFieldGroups.errors.map((error) => (
                                  <li key={error}>{error}</li>
                                ))}
                              </ul>
                            </Notice>
                          )}
                        </div>
                      </section>
                    )}
                  </AnimateGenericFadeInOut>
                </TabsContent>

                {/* Contents tab */}
                {allowContents && (
                  <TabsContent value="contents">
                    <section className={classes.section}>
                      <h3 className={classes.sectionHeading}>Add Content</h3>

                      <EnvelopeEditorContentDragDrop
                        selectedEnvelopeItemId={currentEnvelopeItem?.id ?? null}
                      />
                    </section>

                    {/* Content details section. */}
                    <AnimateGenericFadeInOut key={editorContents.selectedContent?.formId}>
                      {selectedContent && (
                        <section>
                          <Separator className={classes.separator} />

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
                    </AnimateGenericFadeInOut>
                  </TabsContent>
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
