import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { createCallable } from "react-call";

import { SignaturePad } from "~/client/ui/signature-pad";

import { DocumentSigningDisclosure } from "../document-signing-disclosure";

export type SignFieldSignatureDialogProps = {
  initialSignature?: string;
  fullName?: string;
  typedSignatureEnabled?: boolean;
  uploadSignatureEnabled?: boolean;
  drawSignatureEnabled?: boolean;
};

export const SignFieldSignatureDialog = createCallable<
  SignFieldSignatureDialogProps,
  string | null
>(
  ({
    call,
    fullName,
    typedSignatureEnabled,
    uploadSignatureEnabled,
    drawSignatureEnabled,
    initialSignature,
  }) => {
    const [localSignature, setLocalSignature] = useState(initialSignature);

    return (
      <Dialog
        opened={true}
        onClose={() => call.end(null)}
        size="md"
        icon={SignatureIcon}
        title="Sign Signature Field"
        footer={
          <>
            <Button type="button" variant="default" onClick={() => call.end(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!localSignature}
              onClick={() => call.end(localSignature || null)}
            >
              Sign
            </Button>
          </>
        }
      >
        <FormSection>
          <SignaturePad
            fullName={fullName}
            value={localSignature ?? ""}
            onChange={({ value }) => setLocalSignature(value)}
            typedSignatureEnabled={typedSignatureEnabled}
            uploadSignatureEnabled={uploadSignatureEnabled}
            drawSignatureEnabled={drawSignatureEnabled}
          />

          <DocumentSigningDisclosure />
        </FormSection>
      </Dialog>
    );
  },
);
