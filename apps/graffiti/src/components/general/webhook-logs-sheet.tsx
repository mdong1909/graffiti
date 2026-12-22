import { WebhookCallStatus } from '@graffiti/db/enums';
import { isWebhookDocumentEventType } from '@graffiti/lib/types/webhook-event';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Button } from '@graffiti/ui/primitives/button';
import { Sheet, SheetContent, SheetTitle } from '@graffiti/ui/primitives/sheet';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { ArrowClockwiseIcon } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createCallable } from 'react-call';
import { useFateClient } from 'react-fate';
import { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { WebhookCallView } from '~/client/webhook/views';
import { useCurrentTeam } from '~/providers/team';

import classes from './webhook-logs-sheet.module.css';

export type WebhookLogsSheetProps = {
  webhookCall: {
    id: string;
    webhookId: string;
    status: WebhookCallStatus;
    eventType: string;
    url: string;
    responseCode: number;
    createdAt: string;
    /**
     * JSON text, as fate sends it.
     */
    requestBody: string;
    responseHeaders: string;
    responseBody: string;
  };
};

// Stored as JSON; anything that is not a string map renders as no headers.
const ZResponseHeadersSchema = z.record(z.string(), z.string()).catch({});

const parseResponseHeaders = (json: string) => {
  try {
    return ZResponseHeadersSchema.parse(JSON.parse(json));
  } catch {
    return {};
  }
};

export const WebhookLogsSheet = createCallable<WebhookLogsSheetProps, string | null>(({ call, webhookCall }) => {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'request' | 'response'>('request');

  const fate = useFateClient();
  const team = useCurrentTeam();

  const [isResending, setIsResending] = useState(false);

  const resendWebhookCall = async () => {
    setIsResending(true);

    try {
      await unwrapMutation(
        fate.mutations.webhook.resendCall({
          input: {
            teamId: team.id,
            webhookId: webhookCall.webhookId,
            webhookCallId: webhookCall.id,
          },
          view: WebhookCallView,
        }),
      );

      toast({ title: 'Webhook queued for resend' });
    } catch {
      toast({ title: 'Something went wrong' });
    } finally {
      setIsResending(false);
    }
  };

  const generalWebhookDetails = useMemo(() => {
    return [
      {
        header: 'Status',
        value: webhookCall.status === WebhookCallStatus.SUCCESS ? 'Success' : 'Failed',
      },
      {
        header: 'Event',
        value: webhookCall.eventType,
      },
      {
        header: 'Sent',
        value: new Date(webhookCall.createdAt).toLocaleString(),
      },
      {
        header: 'Response Code',
        value: webhookCall.responseCode,
      },
      {
        header: 'Destination',
        value: webhookCall.url,
      },
    ];
  }, [webhookCall]);

  return (
    <Sheet open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
      <SheetContent position="right" size="lg" className={classes.sheet}>
        <SheetTitle>
          <h2 className={classes.title}>Webhook Details</h2>
          <p className={classes.id}>{webhookCall.id}</p>
        </SheetTitle>

        <div className={classes.body}>
          <div className={classes.details}>
            <div className={classes.detailsHeader}>
              <h4 className={classes.sectionHeading}>Details</h4>

              {/* Other events are stored with their credentials redacted, so they cannot be sent again. */}
              {isWebhookDocumentEventType(webhookCall.eventType) && (
                <Button
                  onClick={() => void resendWebhookCall()}
                  tabIndex={-1}
                  loading={isResending}
                  size="sm"
                  className={classes.resend}
                >
                  {!isResending && <ArrowClockwiseIcon size={14} className={classes.resendIcon} />}
                  Resend
                </Button>
              )}
            </div>

            <DetailsTable rows={generalWebhookDetails.map(({ header, value }) => [header, value])} />
          </div>

          <div className={classes.payload}>
            <div className={classes.tabs}>
              <button
                type="button"
                onClick={() => setActiveTab('request')}
                className={classes.tab}
                data-active={activeTab === 'request'}
              >
                Request
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('response')}
                className={classes.tab}
                data-active={activeTab === 'response'}
              >
                Response
              </button>
            </div>

            <div className={classes.codeBlock}>
              <div className={classes.copy}>
                <CopyTextButton
                  value={activeTab === 'request' ? webhookCall.requestBody : webhookCall.responseBody}
                  onCopySuccess={() => toast({ title: 'Copied to clipboard' })}
                />
              </div>
              <pre className={classes.code}>
                {activeTab === 'request' ? webhookCall.requestBody : webhookCall.responseBody}
              </pre>
            </div>

            {activeTab === 'response' && (
              <div className={classes.details}>
                <h4 className={classes.sectionHeading}>Response Headers</h4>

                <DetailsTable rows={Object.entries(parseResponseHeaders(webhookCall.responseHeaders))} />
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
});

type DetailsTableProps = {
  rows: Array<[string, ReactNode]>;
};

const DetailsTable = ({ rows }: DetailsTableProps) => (
  <div className={classes.tableWrapper}>
    <table className={classes.table}>
      <tbody>
        {rows.map(([key, value], index) => (
          <tr key={`${key}-${index}`}>
            <td className={classes.keyCell}>{key}</td>
            <td className={classes.valueCell}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
