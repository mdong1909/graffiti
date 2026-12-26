import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { createCallable } from "react-call";

import { SignaturePad } from "~/client/ui/signature-pad";

export type SignFieldSignatureDialogProps = {
  initialSignature?: string;
  fullName?: string;
};

export const SignFieldSignatureDialog = createCallable<
  SignFieldSignatureDialogProps,
  string | null
>(({ call, fullName, initialSignature }) => {
  const [localSignature, setLocalSignature] = useState(initialSignature);

  return (
    <Dialog
      opened
      onClose={() => call.end(null)}
      size="md"
      icon={SignatureIcon}
      title="Your signature"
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
            Place signature
          </Button>
        </>
      }
    >
      <FormSection>
        <SignaturePad
          fullName={fullName}
          value={localSignature ?? ""}
          onChange={setLocalSignature}
        />
      </FormSection>
    </Dialog>
  );
});
