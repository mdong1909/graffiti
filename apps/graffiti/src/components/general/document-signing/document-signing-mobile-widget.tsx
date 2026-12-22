import { Button } from '@graffiti/ui/primitives/button';
import { Box, Group, Text } from '@mantine/core';

import { RecipientRole } from '@graffiti/db/enums';
import { CaretDownIcon, CaretUpIcon } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';

import { SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE } from '~/utils/scroll-to-signing-field';

import EnvelopeSignerForm from '../envelope-signing/envelope-signer-form';
import { EnvelopeSignerCompleteDialog } from '../envelope-signing/envelope-signing-complete-dialog';
import { useRequiredEnvelopeSigningContext } from './envelope-signing-provider';

import classes from './document-signing-mobile-widget.module.css';

export const DocumentSigningMobileWidget = () => {
  const [isExpanded, setIsExpanded] = useState(false);

  const { recipientFieldsRemaining, recipient, requiredRecipientFields } = useRequiredEnvelopeSigningContext();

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
      <div className={classes.frame} {...{ [SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE]: '' }}>
        <div className={classes.card}>
          {/* Main Header Bar */}
          <div className={classes.header}>
            <Box flex={1}>
              <Group gap="sm" wrap="nowrap">
                {recipient.role !== RecipientRole.VIEWER && (
                  <Button
                    variant="outline"
                    onClick={() => setIsExpanded(!isExpanded)}
                    className={classes.toggle}
                    aria-label={isExpanded ? 'Collapse' : 'Expand'}
                  >
                    {isExpanded ? (
                      <CaretDownIcon size={24} className={classes.chevron} />
                    ) : (
                      <CaretUpIcon size={24} className={classes.chevron} />
                    )}
                  </Button>
                )}

                <div>
                  <Text component="h2" fw={600} size="lg">
                    {match(recipient.role)
                      .with(RecipientRole.VIEWER, () => <>View Document</>)
                      .with(RecipientRole.SIGNER, () => <>Sign Document</>)
                      .with(RecipientRole.APPROVER, () => <>Approve Document</>)
                      .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
                      .otherwise(() => null)}
                  </Text>

                  <Text c="dimmed" size="sm" mt={-2}>
                    {recipientFieldsRemaining.length === 0
                      ? match(recipient.role)
                          .with(RecipientRole.VIEWER, () => <>Please mark as viewed to complete</>)
                          .with(RecipientRole.SIGNER, () => <>Please complete the document once reviewed</>)
                          .with(RecipientRole.APPROVER, () => <>Please complete the document once reviewed</>)
                          .with(RecipientRole.ASSISTANT, () => <>Please complete the document once reviewed</>)
                          .otherwise(() => null)
                      : recipientFieldsRemaining.length === 1
                        ? '1 Field Remaining'
                        : `${recipientFieldsRemaining.length} Fields Remaining`}
                  </Text>
                </div>
              </Group>
            </Box>

            <div>
              <EnvelopeSignerCompleteDialog />
            </div>
          </div>

          {/* Progress Bar */}
          {recipient.role !== RecipientRole.VIEWER && recipient.role !== RecipientRole.ASSISTANT && (
            <div className={classes.progressWrap}>
              <div className={classes.progress}>
                <motion.div
                  layout="size"
                  layoutId="document-signing-mobile-widget-progress-bar"
                  className={classes.progressBar}
                  style={{
                    width: `${requiredRecipientFields.length === 0 ? 100 : 100 - (100 / requiredRecipientFields.length) * (recipientFieldsRemaining.length ?? 0)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Expandable Content */}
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
