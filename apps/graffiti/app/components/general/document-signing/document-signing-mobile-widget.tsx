import { Button } from '@graffiti/ui/primitives/button';

import { RecipientRole } from '@graffiti/db/enums';
import { motion } from 'framer-motion';
import { LucideChevronDown, LucideChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';

import { SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE } from '~/utils/scroll-to-signing-field';

import EnvelopeSignerForm from '../envelope-signing/envelope-signer-form';
import { EnvelopeSignerCompleteDialog } from '../envelope-signing/envelope-signing-complete-dialog';
import { useRequiredEnvelopeSigningContext } from './envelope-signing-provider';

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
    <div className="pointer-events-none fixed right-0 bottom-0 left-0 z-50 flex justify-center px-2 pb-2 sm:px-4 sm:pb-6">
      <div className="pointer-events-auto w-full max-w-[760px]" {...{ [SIGNING_VIEWPORT_OVERLAY_ATTRIBUTE]: '' }}>
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
          {/* Main Header Bar */}
          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex-1">
              <div className="flex items-center gap-3">
                {recipient.role !== RecipientRole.VIEWER && (
                  <Button
                    variant="outline"
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="flex h-8 w-8 items-center justify-center"
                    aria-label={isExpanded ? 'Collapse' : 'Expand'}
                  >
                    {isExpanded ? (
                      <LucideChevronDown className="h-5 w-5 flex-shrink-0 text-muted-foreground" />
                    ) : (
                      <LucideChevronUp className="h-5 w-5 flex-shrink-0 text-muted-foreground" />
                    )}
                  </Button>
                )}

                <div>
                  <h2 className="font-semibold text-foreground text-lg">
                    {match(recipient.role)
                      .with(RecipientRole.VIEWER, () => <>View Document</>)
                      .with(RecipientRole.SIGNER, () => <>Sign Document</>)
                      .with(RecipientRole.APPROVER, () => <>Approve Document</>)
                      .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
                      .otherwise(() => null)}
                  </h2>

                  <p className="-mt-0.5 text-muted-foreground text-sm">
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
                  </p>
                </div>
              </div>
            </div>

            <div>
              <EnvelopeSignerCompleteDialog />
            </div>
          </div>

          {/* Progress Bar */}
          {recipient.role !== RecipientRole.VIEWER && recipient.role !== RecipientRole.ASSISTANT && (
            <div className="px-4 pb-3">
              <div className="relative h-[4px] rounded-md bg-muted">
                <motion.div
                  layout="size"
                  layoutId="document-signing-mobile-widget-progress-bar"
                  className="absolute inset-y-0 left-0 bg-primary"
                  style={{
                    width: `${requiredRecipientFields.length === 0 ? 100 : 100 - (100 / requiredRecipientFields.length) * (recipientFieldsRemaining.length ?? 0)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Expandable Content */}
          {isExpanded && (
            <div className="slide-in-from-bottom-2 animate-in border-border border-t p-4 duration-200">
              <EnvelopeSignerForm />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
