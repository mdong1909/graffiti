import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { RequestSignaturesButton } from "@graffiti/ui/signing/FieldsPanel";
import { ShareLinksDialog } from "@graffiti/ui/signing/ShareLinksDialog";
import { SignerDot } from "@graffiti/ui/signing/SignerDot";
import { Button, Group, SegmentedControl, Stack, Text, Textarea } from "@mantine/core";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { countFields, getSignerColor, signerLabel } from "./signing-draft";
import type { SigningDraft } from "./use-signing-draft";

type RequestSignaturesProps = {
  draft: SigningDraft;
};

/** Finishes the document, with a last look before it goes: who gets it, and what the email says. */
export const RequestSignatures = ({ draft }: RequestSignaturesProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasLinks, setHasLinks] = useState(false);
  const [delivery, setDelivery] = useState("email");

  const onClose = () => setIsOpen(false);

  return (
    <>
      <RequestSignaturesButton missing={draft.missing} onClick={() => setIsOpen(true)} />
      <Dialog
        opened={isOpen}
        onClose={onClose}
        icon={PaperPlaneTiltIcon}
        title="Request signatures"
        note="The document can’t be changed once it’s sent."
        onSubmit={(event) => {
          event.preventDefault();
          onClose();

          if (delivery === "links") {
            setHasLinks(true);

            return;
          }

          draft.send();
        }}
        footer={
          <>
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{delivery === "email" ? "Send" : "Create links"}</Button>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <Stack gap="xs">
              {draft.signers.map((signer) => (
                <Group key={signer.id} gap="xs" wrap="nowrap">
                  {signer.role === RecipientRole.SIGNER && (
                    <SignerDot color={getSignerColor(signer)} />
                  )}
                  <Text size="sm" flex={1} truncate>
                    {signerLabel(signer, draft.signers)}{" "}
                    <Text span c="dimmed" inherit>
                      {signer.name && signer.email}
                    </Text>
                  </Text>
                  <Text size="xs" c="dimmed">
                    {signer.role === RecipientRole.SIGNER
                      ? countFields(
                          draft.fields.filter(({ signerId }) => signerId === signer.id).length,
                        )
                      : "Receives copy"}
                  </Text>
                </Group>
              ))}
            </Stack>
            <SegmentedControl
              fullWidth
              value={delivery}
              onChange={setDelivery}
              data={[
                { value: "email", label: "Email everyone" },
                { value: "links", label: "I’ll share the links" },
              ]}
            />
            {delivery === "email" && <Textarea label="Message (optional)" autosize minRows={3} />}
          </Stack>
        </FormSection>
      </Dialog>
      <ShareLinksDialog
        opened={hasLinks}
        onClose={draft.send}
        signers={draft.signers
          .filter(({ role }) => role === RecipientRole.SIGNER)
          .map((signer) => ({
            id: signer.id,
            label: signerLabel(signer, draft.signers),
            color: getSignerColor(signer),
            link: `https://graffiti.example/sign/${signer.id}`,
          }))}
      />
    </>
  );
};
