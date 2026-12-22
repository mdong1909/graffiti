import { EnvelopeType } from "@graffiti/db/enums";
import type { EnvelopeEditorStep } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { isOneOf } from "@graffiti/lib/utils/one-of";
import { Button } from "@graffiti/ui/primitives/button";
import { Separator } from "@graffiti/ui/primitives/separator";
import { SpinnerBox } from "@graffiti/ui/primitives/spinner";
import {
  ArrowLeftIcon,
  CloudArrowDownIcon,
  CopySimpleIcon,
  CursorIcon,
  EyeIcon,
  GearIcon,
  PaperPlaneTiltIcon,
  TrashIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { match } from "ts-pattern";

import { toHref } from "~/client/href";
import { EnvelopeDeleteDialog } from "~/components/dialogs/envelope-delete-dialog";
import { EnvelopeDistributeDialog } from "~/components/dialogs/envelope-distribute-dialog";
import { EnvelopeDownloadDialog } from "~/components/dialogs/envelope-download-dialog";
import { EnvelopeDuplicateDialog } from "~/components/dialogs/envelope-duplicate-dialog";
import { EnvelopeRedistributeDialog } from "~/components/dialogs/envelope-redistribute-dialog";
import { EnvelopeEditorSettingsDialog } from "~/components/general/envelope-editor/envelope-editor-settings-dialog";

import { useSearchParams } from "../../../../src/client/use-search-params";
import { EnvelopeEditorFieldsPage } from "./envelope-editor-fields-page";
import EnvelopeEditorHeader from "./envelope-editor-header";
import { EnvelopeEditorPreviewPage } from "./envelope-editor-preview-page";
import { EnvelopeEditorUploadPage } from "./envelope-editor-upload-page";

import classes from "./envelope-editor.module.css";

type EnvelopeEditorStepData = {
  id: EnvelopeEditorStep;
  title: string;
  icon: Icon;
  description: string;
};

const UPLOAD_STEP = {
  id: "upload",
  title: "Document & Recipients",
  icon: UploadSimpleIcon,
  description: "Upload documents and add recipients",
} satisfies EnvelopeEditorStepData;

const ADD_FIELDS_STEP = {
  id: "addFields",
  title: "Add Fields",
  icon: CursorIcon,
  description: "Place and configure form fields in the document",
} satisfies EnvelopeEditorStepData;

const PREVIEW_STEP = {
  id: "preview",
  title: "Preview",
  icon: EyeIcon,
  description: "Preview the document before sending",
} satisfies EnvelopeEditorStepData;

export const EnvelopeEditor = () => {
  const router = useRouter();

  const {
    envelope,
    editorConfig,
    isDocument,
    relativePath,
    navigateToStep,
    flushAutosave,
    isAutosaving,
    resetForms,
  } = useCurrentEnvelopeEditor();

  const [searchParams] = useSearchParams();

  const {
    general: {
      minimizeLeftSidebar,
      allowUploadAndRecipientStep,
      allowAddFieldsStep,
      allowPreviewStep,
    },
    actions: { allowDistributing, allowDuplication, allowDownloadPDF, allowDeletion },
  } = editorConfig;

  const envelopeEditorSteps = useMemo(() => {
    const steps: Array<EnvelopeEditorStepData> = [];

    if (allowUploadAndRecipientStep) {
      steps.push(UPLOAD_STEP);
    }

    if (allowAddFieldsStep) {
      steps.push(ADD_FIELDS_STEP);
    }

    if (allowPreviewStep) {
      steps.push(PREVIEW_STEP);
    }

    return steps.map((step, index) => ({
      ...step,
      order: index + 1,
    }));
  }, [editorConfig]);

  const searchParamsStep = useMemo(() => {
    const searchParamStep = searchParams.get("step");

    const validSteps: Array<EnvelopeEditorStep> = ["upload", "addFields", "preview"];

    // Empty or unknown URL param equals upload.
    return isOneOf(validSteps, searchParamStep) ? searchParamStep : "upload";
  }, [searchParams]);

  const [pageToRender, setPageToRender] = useState<EnvelopeEditorStep | "loading">(
    searchParamsStep,
  );

  const [stepRequest, setStepRequest] = useState<{ step: EnvelopeEditorStep } | null>(null);

  const stepParam = searchParams.get("step") || envelopeEditorSteps[0].id;
  const [previousStepParam, setPreviousStepParam] = useState<string | null>(null);

  // Follow the URL's step, showing the loader while pending edits are saved.
  if (stepParam !== previousStepParam) {
    setPreviousStepParam(stepParam);

    const foundStep = envelopeEditorSteps.find((step) => step.id === stepParam);

    if (foundStep && foundStep.id !== pageToRender) {
      setPageToRender("loading");
      setStepRequest({
        step: foundStep.id,
      });
    }
  }

  useEffect(() => {
    if (!stepRequest) {
      return;
    }

    // A newer step request supersedes this one while its save is still running.
    let isSuperseded = false;

    void flushAutosave().then(() => {
      if (isSuperseded) {
        return;
      }

      resetForms();
      setPageToRender(stepRequest.step);
    });

    return () => {
      isSuperseded = true;
    };
  }, [stepRequest]);

  const currentStepData =
    envelopeEditorSteps.find((step) => step.id === searchParamsStep) || envelopeEditorSteps[0];

  return (
    <div
      className={classes.root}
      data-testid="envelope-editor"
      data-step={pageToRender}
      aria-busy={isAutosaving}
    >
      <EnvelopeEditorHeader />

      {/* Main Content Area */}
      <div className={classes.body}>
        {/* Left Section - Step Navigation */}
        <div data-minimized={minimizeLeftSidebar || undefined} className={classes.sidebar}>
          {/* Left section step selector. */}
          {minimizeLeftSidebar ? (
            <div className={classes.progressRingBox}>
              <div className={classes.progressRing}>
                <svg className={classes.progressRingSvg} viewBox="0 0 40 40" aria-hidden>
                  {/* Track circle */}
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    className={classes.progressTrack}
                  />
                  {/* Progress arc */}
                  <motion.circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className={classes.progressFill}
                    strokeDasharray={2 * Math.PI * 16}
                    initial={false}
                    animate={{
                      strokeDashoffset:
                        2 *
                        Math.PI *
                        16 *
                        (1 - (currentStepData.order ?? 0) / envelopeEditorSteps.length),
                    }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                </svg>
                <span className={classes.progressRingLabel}>
                  {currentStepData.order}/{envelopeEditorSteps.length}
                </span>
              </div>
            </div>
          ) : (
            <div className={classes.progress}>
              <h3 className={classes.heading}>
                {isDocument ? <>Document Editor</> : <>Template Editor</>}

                <span className={classes.stepCount}>
                  Step {currentStepData.order}/{envelopeEditorSteps.length}
                </span>
              </h3>

              <div className={classes.progressBar}>
                <motion.div
                  layout="size"
                  layoutId="document-flow-container-step"
                  className={classes.progressBarFill}
                  style={{
                    width: `${(100 / envelopeEditorSteps.length) * (currentStepData.order ?? 0)}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className={classes.steps}>
            {envelopeEditorSteps.map((step) => {
              const Icon = step.icon;
              const isActive = searchParamsStep === step.id;

              return (
                <button
                  key={step.id}
                  data-testid={`envelope-editor-step-${step.id}`}
                  type="button"
                  data-active={isActive || undefined}
                  className={classes.step}
                  onClick={() => void navigateToStep(step.id)}
                >
                  <div className={classes.stepRow}>
                    <div className={classes.stepIcon}>
                      <Icon size={16} />
                    </div>

                    {!minimizeLeftSidebar && (
                      <div>
                        <div className={classes.stepTitle}>{step.title}</div>
                        <div className={classes.stepDescription}>{step.description}</div>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <Separator className={classes.separator} />

          {/* Quick Actions. */}
          <div className={classes.actions}>
            {!minimizeLeftSidebar && <h4 className={classes.actionsHeading}>Quick Actions</h4>}

            {editorConfig.settings && (
              <EnvelopeEditorSettingsDialog
                trigger={
                  <Button variant="ghost" size="sm" className={classes.action} title="Settings">
                    <GearIcon size={16} />

                    {!minimizeLeftSidebar && (
                      <span className={classes.actionLabel}>
                        {isDocument ? <>Document Settings</> : <>Template Settings</>}
                      </span>
                    )}
                  </Button>
                }
              />
            )}

            {isDocument && allowDistributing && (
              <>
                <EnvelopeDistributeDialog
                  documentRootPath={relativePath.documentRootPath}
                  trigger={
                    <Button
                      variant="ghost"
                      size="sm"
                      className={classes.action}
                      title="Send Envelope"
                    >
                      <PaperPlaneTiltIcon size={16} />

                      {!minimizeLeftSidebar && (
                        <span className={classes.actionLabel}>Send Document</span>
                      )}
                    </Button>
                  }
                />

                <EnvelopeRedistributeDialog
                  envelope={envelope}
                  trigger={
                    <Button
                      variant="ghost"
                      size="sm"
                      className={classes.action}
                      title="Resend Envelope"
                    >
                      <PaperPlaneTiltIcon size={16} />

                      {!minimizeLeftSidebar && (
                        <span className={classes.actionLabel}>Resend Document</span>
                      )}
                    </Button>
                  }
                />
              </>
            )}

            {allowDuplication && (
              <EnvelopeDuplicateDialog
                envelopeId={envelope.id}
                envelopeType={envelope.type}
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className={classes.action}
                    title="Duplicate Envelope"
                  >
                    <CopySimpleIcon size={16} />

                    {!minimizeLeftSidebar && (
                      <span className={classes.actionLabel}>
                        {isDocument ? <>Duplicate Document</> : <>Duplicate Template</>}
                      </span>
                    )}
                  </Button>
                }
              />
            )}

            {allowDownloadPDF && (
              <EnvelopeDownloadDialog
                envelopeId={envelope.id}
                envelopeStatus={envelope.status}
                envelopeItems={envelope.envelopeItems}
                trigger={
                  <Button variant="ghost" size="sm" className={classes.action} title="Download PDF">
                    <CloudArrowDownIcon size={16} />

                    {!minimizeLeftSidebar && (
                      <span className={classes.actionLabel}>Download PDF</span>
                    )}
                  </Button>
                }
              />
            )}

            {allowDeletion && (
              <EnvelopeDeleteDialog
                id={envelope.id}
                type={envelope.type}
                status={envelope.status}
                title={envelope.title}
                canManageDocument={true}
                trigger={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={classes.action}
                    title="Delete Envelope"
                  >
                    <TrashIcon size={16} />

                    {!minimizeLeftSidebar && (
                      <span className={classes.actionLabel}>
                        {isDocument ? <>Delete Document</> : <>Delete Template</>}
                      </span>
                    )}
                  </Button>
                }
                onDelete={async () => {
                  await router.visit(
                    toHref(
                      envelope.type === EnvelopeType.DOCUMENT
                        ? relativePath.documentRootPath
                        : relativePath.templateRootPath,
                    ),
                  );
                }}
              />
            )}
          </div>

          {/* Footer of left sidebar. */}
          <div className={classes.footer}>
            <Button variant="ghost" className={classes.action} asChild>
              <Link href={toHref(relativePath.basePath)}>
                <ArrowLeftIcon className={classes.actionIcon} size={16} />

                {!minimizeLeftSidebar && (
                  <span className={classes.actionLabel}>
                    {isDocument ? <>Return to documents</> : <>Return to templates</>}
                  </span>
                )}
              </Link>
            </Button>
          </div>
        </div>

        {/* Main Content - Changes based on current step */}
        <div className={classes.main}>
          {match({
            pageToRender,
            allowUploadAndRecipientStep,
            allowAddFieldsStep,
            allowPreviewStep,
          })
            .with({ pageToRender: "loading" }, () => <SpinnerBox className={classes.loading} />)
            .with({ pageToRender: "upload", allowUploadAndRecipientStep: true }, () => (
              <EnvelopeEditorUploadPage />
            ))
            .with({ pageToRender: "addFields", allowAddFieldsStep: true }, () => (
              <EnvelopeEditorFieldsPage />
            ))
            .with({ pageToRender: "preview", allowPreviewStep: true }, () => (
              <EnvelopeEditorPreviewPage />
            ))
            .otherwise(() => null)}
        </div>
      </div>
    </div>
  );
};
