import { Button } from "@graffiti/ui/primitives/button";
import { Group, Stack, Text } from "@mantine/core";

import { RecipientRole } from "@graffiti/db/enums";
import { CaretDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { match } from "ts-pattern";

import { SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE } from "~/utils/scroll-to-signing-field";

import EnvelopeSignerForm from "../envelope-signing/envelope-signer-form";
import { EnvelopeSignerCompleteDialog } from "../envelope-signing/envelope-signing-complete-dialog";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { formatFieldsRemaining, SigningProgress } from "./signing-progress";

import classes from "./document-signing-mobile-widget.module.css";

export const DocumentSigningMobileWidget = () => {
  const [isExpanded, setIsExpanded] = useState(false);

  const { recipientFieldsRemaining, recipient, requiredRecipientFields } =
    useRequiredEnvelopeSigningContext();

  /**
   * Pre open the widget for assistants to let them know it's there.
   */
  useEffect(() => {
    if (recipient.role === RecipientRole.ASSISTANT) {
      setIsExpanded(true);
    }
  }, []);

  return (
    <div className={classes.dock}>
      <div className={classes.frame} {...{ [SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE]: "" }}>
        <div className={classes.card}>
          <div className={classes.header}>
            <Group gap="sm" wrap="nowrap" flex={1} miw={0}>
              {recipient.role !== RecipientRole.VIEWER && (
                <Button
                  variant="ghost"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className={classes.toggle}
                  aria-label={isExpanded ? "Collapse" : "Expand"}
                >
                  {isExpanded ? <CaretDownIcon size={18} /> : <CaretUpIcon size={18} />}
                </Button>
              )}

              <Stack gap={0} miw={0}>
                <Text component="h2" fw={600} size="sm" truncate>
                  {match(recipient.role)
                    .with(RecipientRole.VIEWER, () => <>View Document</>)
                    .with(RecipientRole.SIGNER, () => <>Sign Document</>)
                    .with(RecipientRole.APPROVER, () => <>Approve Document</>)
                    .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
                    .otherwise(() => null)}
                </Text>

                <Text c="dimmed" size="xs">
                  {recipientFieldsRemaining.length === 0
                    ? match(recipient.role)
                        .with(RecipientRole.VIEWER, () => <>Please mark as viewed to complete</>)
                        .with(RecipientRole.SIGNER, () => (
                          <>Please complete the document once reviewed</>
                        ))
                        .with(RecipientRole.APPROVER, () => (
                          <>Please complete the document once reviewed</>
                        ))
                        .with(RecipientRole.ASSISTANT, () => (
                          <>Please complete the document once reviewed</>
                        ))
                        .otherwise(() => null)
                    : formatFieldsRemaining(recipientFieldsRemaining.length)}
                </Text>
              </Stack>
            </Group>

            <div>
              <EnvelopeSignerCompleteDialog />
            </div>
          </div>

          {recipient.role !== RecipientRole.VIEWER &&
            recipient.role !== RecipientRole.ASSISTANT && (
              <div className={classes.progress}>
                <SigningProgress
                  remaining={recipientFieldsRemaining.length}
                  required={requiredRecipientFields.length}
                  hideCount
                />
              </div>
            )}

          {isExpanded && (
            <div className={classes.body}>
              <EnvelopeSignerForm />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
