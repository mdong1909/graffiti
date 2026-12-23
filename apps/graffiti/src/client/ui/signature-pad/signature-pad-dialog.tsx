import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import type { HTMLAttributes, ReactNode } from "react";
import { useState } from "react";

import { SignaturePad } from "./signature-pad";
import { SignatureRender } from "./signature-render";

import classes from "./signature-pad.module.css";

export type SignaturePadDialogProps = Omit<HTMLAttributes<HTMLCanvasElement>, "onChange"> & {
  disabled?: boolean;
  fullName?: string;
  value?: string;
  onChange: (_value: string) => void;
  dialogConfirmText?: string;
  disableAnimation?: boolean;
  typedSignatureEnabled?: boolean;
  uploadSignatureEnabled?: boolean;
  drawSignatureEnabled?: boolean;
  /** Opens the dialog, in place of the signature drawn as a button. */
  renderTrigger?: (open: () => void) => ReactNode;
};

export const SignaturePadDialog = ({
  className,
  fullName,
  value,
  onChange,
  disabled = false,
  disableAnimation = false,
  typedSignatureEnabled,
  uploadSignatureEnabled,
  drawSignatureEnabled,
  dialogConfirmText,
  renderTrigger,
}: SignaturePadDialogProps) => {
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [signature, setSignature] = useState<string>(value ?? "");

  const onOpenChange = (open: boolean) => {
    if (disabled) {
      return;
    }

    setSignature(value ?? "");
    setShowSignatureModal(open);
  };

  const dialog = (
    <Dialog
      opened={showSignatureModal}
      onClose={() => onOpenChange(false)}
      icon={SignatureIcon}
      title="Add your signature"
      footer={
        <>
          <Button variant="default" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>

          <Button
            disabled={!signature}
            onClick={() => {
              onChange(signature);
              onOpenChange(false);
            }}
          >
            {dialogConfirmText ? dialogConfirmText : <>Next</>}
          </Button>
        </>
      }
    >
      <FormSection>
        <SignaturePad
          id="signature"
          fullName={fullName}
          value={value}
          className={className}
          disabled={disabled}
          onChange={({ value }) => setSignature(value)}
          typedSignatureEnabled={typedSignatureEnabled}
          uploadSignatureEnabled={uploadSignatureEnabled}
          drawSignatureEnabled={drawSignatureEnabled}
        />
      </FormSection>
    </Dialog>
  );

  if (renderTrigger) {
    return (
      <>
        {renderTrigger(() => onOpenChange(true))}
        {dialog}
      </>
    );
  }

  return (
    <div
      className={clsx(classes.dialogTrigger, className, disabled && classes.dialogTriggerDisabled)}
    >
      {value && (
        <div className={classes.fill}>
          <SignatureRender value={value} />
        </div>
      )}

      <button
        data-testid="signature-pad-dialog-button"
        type="button"
        disabled={disabled}
        className={classes.dialogButton}
        onClick={() => onOpenChange(true)}
      >
        {!value && !disableAnimation && (
          <svg
            width="120"
            height="120"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={classes.dialogIllustration}
          >
            <path
              d="M1.5 11H14.5M1.5 14C1.5 14 8.72 2 4.86938 2H4.875C2.01 2 1.97437 14.0694 8 6.51188V6.5C8 6.5 9 11.3631 11.5 7.52375V7.5C11.5 7.5 11.5 9 14.5 9"
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className={classes.dialogStroke}
            />
          </svg>
        )}
      </button>

      {dialog}
    </div>
  );
};
