import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { isSignatureFieldType } from "@graffiti/shared/records/is-signature-field.ts";
import { Group, Input, Radio, Stack, Text, TextInput } from "@mantine/core";
import { clsx } from "clsx";
import { useMemo } from "react";

import { SignaturePadDialog } from "~/client/ui/signature-pad/signature-pad-dialog";

import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";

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
      <fieldset className={clsx("embed--DocumentWidgetForm", classes.assistantFieldset)}>
        <Radio.Group
          value={selectedAssistantRecipient?.id?.toString() ?? null}
          onChange={(value) => setSelectedAssistantRecipientId(Number(value))}
        >
          <div className={classes.assistantGroup}>
            {assistantRecipients
              .filter((r) => r.fields.length > 0)
              .map((r) => (
                <Radio.Card
                  key={r.id}
                  id={r.id.toString()}
                  value={r.id.toString()}
                  aria-labelledby={`${r.id}-name`}
                  radius="lg"
                  className={classes.assistant}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Group gap="sm" wrap="nowrap">
                      <Radio.Indicator size="xs" className={classes.assistantRadio} />

                      <Stack gap={4} flex={1}>
                        <Text id={`${r.id}-name`} size="sm" fw={500}>
                          {r.name}

                          {r.id === recipient.id && <span className={classes.you}>(You)</span>}
                        </Text>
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
                </Radio.Card>
              ))}
          </div>
        </Radio.Group>
      </fieldset>
    );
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
