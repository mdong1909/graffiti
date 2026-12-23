import { isOneOf } from "@graffiti/shared/utils/one-of.ts";
import { Button, Center, Divider, Loader } from "@mantine/core";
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

import { ESIGNATURE_PATH } from "~/tools/esignature/paths";

import { useSearchParams } from "../../../client/url/use-search-params";
import { EnvelopeDeleteDialog } from "../documents/envelope-delete-dialog";
import { EnvelopeDownloadDialog } from "../documents/envelope-download-dialog";
import { EnvelopeDuplicateDialog } from "../documents/envelope-duplicate-dialog";
import { EnvelopeRedistributeDialog } from "../documents/envelope-redistribute-dialog";
import { EnvelopeDistributeDialog } from "./envelope-distribute-dialog";
import { EnvelopeEditorFieldsPage } from "./envelope-editor-fields-page";
import EnvelopeEditorHeader from "./envelope-editor-header";
import { EnvelopeEditorPreviewPage } from "./envelope-editor-preview-page";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import type { EnvelopeEditorStep } from "./envelope-editor-provider";
import { EnvelopeEditorSettingsDialog } from "./envelope-editor-settings-dialog";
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
  description: "See what the signed document will look like",
} satisfies EnvelopeEditorStepData;

export const EnvelopeEditor = () => {
  const router = useRouter();

  const {
    envelope,
    editorConfig,
    isDocument,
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

  const [requestedPage, setRequestedPage] = useState<EnvelopeEditorStep | "loading">(
    searchParamsStep,
  );

  // A sent document only has the preview, whatever the URL asks for.
  const pageToRender =
    requestedPage === "loading" || envelopeEditorSteps.some((step) => step.id === requestedPage)
      ? requestedPage
      : envelopeEditorSteps[0].id;

  const [stepRequest, setStepRequest] = useState<{ step: EnvelopeEditorStep } | null>(null);

  const stepParam = searchParams.get("step") || envelopeEditorSteps[0].id;
  const [previousStepParam, setPreviousStepParam] = useState<string | null>(null);

  // Follow the URL's step, showing the loader while pending edits are saved.
  if (stepParam !== previousStepParam) {
    setPreviousStepParam(stepParam);

    const foundStep = envelopeEditorSteps.find((step) => step.id === stepParam);

    if (foundStep && foundStep.id !== pageToRender) {
      setRequestedPage("loading");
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
      setRequestedPage(stepRequest.step);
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
              const isActive = currentStepData.id === step.id;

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

          <Divider className={classes.separator} />

          {/* Quick Actions. */}
          <div className={classes.actions}>
            {!minimizeLeftSidebar && <h4 className={classes.actionsHeading}>Quick Actions</h4>}

            {editorConfig.settings && (
              <EnvelopeEditorSettingsDialog
                trigger={
                  <Button
                    variant="subtle"
                    color="gray"
                    size="xs"
                    className={classes.action}
                    title="Settings"
                  >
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
                  trigger={
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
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
                      variant="subtle"
                      color="gray"
                      size="xs"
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
                    variant="subtle"
                    color="gray"
                    size="xs"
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
                  <Button
                    variant="subtle"
                    color="gray"
                    size="xs"
                    className={classes.action}
                    title="Download PDF"
                  >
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
                title={envelope.title}
                canManageDocument={true}
                trigger={
                  <Button
                    type="button"
                    variant="subtle"
                    color="gray"
                    size="xs"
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
                  await router.visit(ESIGNATURE_PATH);
                }}
              />
            )}
          </div>

          {/* Footer of left sidebar. */}
          <div className={classes.footer}>
            <Button
              variant="subtle"
              color="gray"
              className={classes.action}
              component={Link}
              href={ESIGNATURE_PATH}
            >
              <ArrowLeftIcon className={classes.actionIcon} size={16} />

              {!minimizeLeftSidebar && (
                <span className={classes.actionLabel}>
                  {isDocument ? <>Return to documents</> : <>Return to templates</>}
                </span>
              )}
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
            .with({ pageToRender: "loading" }, () => (
              <Center className={classes.loading}>
                <Loader size={24} color="dimmed" />
              </Center>
            ))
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
