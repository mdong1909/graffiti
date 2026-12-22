import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { isSignatureFieldType } from "@graffiti/shared/records/is-signature-field.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Input } from "@graffiti/ui/primitives/input";
import { Label } from "@graffiti/ui/primitives/label";
import { RadioGroup, RadioGroupItem } from "@graffiti/ui/primitives/radio-group";
import { SignaturePadDialog } from "@graffiti/ui/primitives/signature-pad/signature-pad-dialog";
import { Group, Stack, Text } from "@mantine/core";
import { useMemo } from "react";

import { useRequiredEnvelopeSigningContext } from "../document-signing/envelope-signing-provider";

import classes from "./envelope-signer-form.module.css";

export default function EnvelopeSignerForm() {
  const {
    fullName,
    signature,
    setFullName,
    setSignature,
    envelope,
    recipientFields,
    recipient,
    assistantFields,
    assistantRecipients,
    selectedAssistantRecipient,
    setSelectedAssistantRecipientId,
  } = useRequiredEnvelopeSigningContext();

  const hasSignatureField = useMemo(() => {
    return recipientFields.some((field) => isSignatureFieldType(field.type));
  }, [recipientFields]);

  const isSubmitting = false;

  if (recipient.role === RecipientRole.VIEWER) {
    return null;
  }

  if (recipient.role === RecipientRole.ASSISTANT) {
    return (
      <fieldset className={cn("embed--DocumentWidgetForm", classes.assistantFieldset)}>
        <RadioGroup
          className={classes.assistantGroup}
          value={selectedAssistantRecipient?.id?.toString()}
          onValueChange={(value) => {
            setSelectedAssistantRecipientId(Number(value));
          }}
        >
          {assistantRecipients
            .filter((r) => r.fields.length > 0)
            .map((r) => (
              <div key={r.id} className={classes.assistant}>
                <Group justify="space-between" wrap="nowrap">
                  <Group gap="sm" wrap="nowrap">
                    <RadioGroupItem
                      id={r.id.toString()}
                      value={r.id.toString()}
                      className={classes.assistantRadio}
                    />

                    <Stack gap={4} flex={1}>
                      <Label className={classes.assistantName} htmlFor={r.id.toString()}>
                        {r.name}

                        {r.id === recipient.id && <span className={classes.you}>(You)</span>}
                      </Label>
                      <Text c="dimmed" size="xs">
                        {r.email}
                      </Text>
                    </Stack>
                  </Group>
                  <div className={classes.fieldCount}>
                    {assistantFields.filter((field) => field.recipientId === r.id).length === 1
                      ? `${assistantFields.filter((field) => field.recipientId === r.id).length} field`
                      : `${assistantFields.filter((field) => field.recipientId === r.id).length} fields`}
                  </div>
                </Group>
              </div>
            ))}
        </RadioGroup>
      </fieldset>
    );
  }

  return (
    <fieldset disabled={isSubmitting} className={classes.form}>
      <Stack gap="md" flex={1}>
        <div>
          <Label htmlFor="full-name">Full Name</Label>

          <Input
            type="text"
            id="full-name"
            className={classes.nameInput}
            value={fullName}
            onChange={(e) => setFullName(e.target.value.trimStart())}
          />
        </div>

        {hasSignatureField && (
          <div>
            <Label htmlFor="Signature">Signature</Label>

            <SignaturePadDialog
              className={classes.signaturePad}
              disabled={isSubmitting}
              fullName={fullName}
              value={signature ?? ""}
              onChange={(v) => setSignature(v ?? "")}
              typedSignatureEnabled={envelope.documentMeta.typedSignatureEnabled}
              uploadSignatureEnabled={envelope.documentMeta.uploadSignatureEnabled}
              drawSignatureEnabled={envelope.documentMeta.drawSignatureEnabled}
            />
          </div>
        )}
      </Stack>
    </fieldset>
  );
}
