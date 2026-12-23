import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { isSignatureFieldType } from "@graffiti/shared/records/is-signature-field.ts";
import { Input, Stack, TextInput } from "@mantine/core";

import { SignaturePadDialog } from "~/client/ui/signature-pad/signature-pad-dialog";

import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";

import classes from "./envelope-signer-form.module.css";

export default function EnvelopeSignerForm() {
  const { fullName, signature, setFullName, setSignature, envelope, recipientFields, recipient } =
    useRequiredEnvelopeSigningContext();

  const hasSignatureField = recipientFields.some((field) => isSignatureFieldType(field.type));

  const isSubmitting = false;

  if (recipient.role === RecipientRole.VIEWER) {
    return null;
  }

  return (
    <fieldset disabled={isSubmitting} className={classes.form}>
      <Stack gap="md" flex={1}>
        <TextInput
          type="text"
          id="full-name"
          label="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value.trimStart())}
        />

        {hasSignatureField && (
          <Input.Wrapper label="Signature">
            <SignaturePadDialog
              disabled={isSubmitting}
              fullName={fullName}
              value={signature ?? ""}
              onChange={(v) => setSignature(v ?? "")}
              typedSignatureEnabled={envelope.documentMeta.typedSignatureEnabled}
              uploadSignatureEnabled={envelope.documentMeta.uploadSignatureEnabled}
              drawSignatureEnabled={envelope.documentMeta.drawSignatureEnabled}
            />
          </Input.Wrapper>
        )}
      </Stack>
    </fieldset>
  );
}
