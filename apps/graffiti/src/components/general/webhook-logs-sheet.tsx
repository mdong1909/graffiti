import { WebhookCallStatus } from '@graffiti/db/enums';
import { isWebhookDocumentEventType } from '@graffiti/lib/types/webhook-event';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Sheet, SheetContent, SheetTitle } from '@graffiti/ui/primitives/sheet';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { RotateCwIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { createCallable } from 'react-call';
import { useFateClient } from 'react-fate';
import { z } from 'zod';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { WebhookCallView } from '~/client/webhook/views';
import { useCurrentTeam } from '~/providers/team';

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
      <SheetContent position="right" size="lg" className="max-w-2xl overflow-y-auto">
        <SheetTitle>
          <h2 className="font-semibold text-lg">Webhook Details</h2>
          <p className="font-mono text-muted-foreground text-xs">{webhookCall.id}</p>
        </SheetTitle>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="mt-6">
            <div className="flex items-end justify-between">
              <h4 className="mb-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Details</h4>

              {/* Other events are stored with their credentials redacted, so they cannot be sent again. */}
              {isWebhookDocumentEventType(webhookCall.eventType) && (
                <Button
                  onClick={() => void resendWebhookCall()}
                  tabIndex={-1}
                  loading={isResending}
                  size="sm"
                  className="mb-2"
                >
                  {!isResending && <RotateCwIcon className="mr-2 h-3.5 w-3.5" />}
                  Resend
                </Button>
              )}
            </div>
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-border bg-muted/30">
                  {generalWebhookDetails.map(({ header, value }, index) => (
                    <tr key={index}>
                      <td className="w-1/3 border-border border-r px-4 py-2 font-mono text-muted-foreground text-xs">
                        {header}
                      </td>
                      <td className="break-all px-4 py-2 font-mono text-foreground text-xs">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payload Tabs */}
          <div className="py-6">
            <div className="mb-4 flex items-center gap-4 border-border border-b">
              <button
                type="button"
                onClick={() => setActiveTab('request')}
                className={cn(
                  'relative pb-2 font-medium text-sm transition-colors',
                  activeTab === 'request'
                    ? 'text-foreground after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:bg-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Request
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('response')}
                className={cn(
                  'relative pb-2 font-medium text-sm transition-colors',
                  activeTab === 'response'
                    ? 'text-foreground after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:bg-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Response
              </button>
            </div>

            <div className="group relative">
              <div className="absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100">
                <CopyTextButton
                  value={activeTab === 'request' ? webhookCall.requestBody : webhookCall.responseBody}
                  onCopySuccess={() => toast({ title: 'Copied to clipboard' })}
                />
              </div>
              <pre className="overflow-x-auto rounded-lg border border-border bg-muted/50 p-4 font-mono text-foreground text-xs leading-relaxed">
                {activeTab === 'request' ? webhookCall.requestBody : webhookCall.responseBody}
              </pre>
            </div>

            {activeTab === 'response' && (
              <div className="mt-6">
                <h4 className="mb-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                  Response Headers
                </h4>
                <div className="overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-sm">
                    <tbody className="divide-y divide-border bg-muted/30">
                      {Object.entries(parseResponseHeaders(webhookCall.responseHeaders)).map(([key, value]) => (
                        <tr key={key}>
                          <td className="w-1/3 border-border border-r px-4 py-2 font-mono text-muted-foreground text-xs">
                            {key}
                          </td>
                          <td className="break-all px-4 py-2 font-mono text-foreground text-xs">{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
});
