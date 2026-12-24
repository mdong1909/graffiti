import { Group, Stack, Text, Button } from "@mantine/core";
import { CaretDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import { useState } from "react";

import EnvelopeSignerForm from "./envelope-signer-form";
import { EnvelopeSignerCompleteDialog } from "./envelope-signing-complete-dialog";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE } from "./scroll-to-signing-field";
import { formatFieldsRemaining, SigningProgress } from "./signing-progress";

import classes from "./document-signing-mobile-widget.module.css";

export const DocumentSigningMobileWidget = () => {
  const { recipientFieldsRemaining, requiredRecipientFields } = useRequiredEnvelopeSigningContext();

  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={classes.dock}>
      <div className={classes.frame} {...{ [SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE]: "" }}>
        <div className={classes.card}>
          <div className={classes.header}>
            <Group gap="sm" wrap="nowrap" flex={1} miw={0}>
              <Button
                variant="subtle"
                color="gray"
                onClick={() => setIsExpanded(!isExpanded)}
                className={classes.toggle}
                aria-label={isExpanded ? "Collapse" : "Expand"}
              >
                {isExpanded ? <CaretDownIcon size={18} /> : <CaretUpIcon size={18} />}
              </Button>

              <Stack gap={0} miw={0}>
                <Text component="h2" fw={600} size="sm" truncate>
                  Sign Document
                </Text>

                <Text c="dimmed" size="xs">
                  {recipientFieldsRemaining.length === 0
                    ? "Please complete the document once reviewed"
                    : formatFieldsRemaining(recipientFieldsRemaining.length)}
                </Text>
              </Stack>
            </Group>

            <div>
              <EnvelopeSignerCompleteDialog />
            </div>
          </div>

          <div className={classes.progress}>
            <SigningProgress
              remaining={recipientFieldsRemaining.length}
              required={requiredRecipientFields.length}
              hideCount
            />
          </div>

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
