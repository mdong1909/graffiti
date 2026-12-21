import { toSafeHref } from '@graffiti/lib/utils/is-http-url';
import { Button } from '@graffiti/ui/primitives/button';
import { Popover, PopoverContent, PopoverTrigger } from '@graffiti/ui/primitives/popover';
import { ExternalLink, PaperclipIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { fetchAttachmentsByToken } from '~/client/signing/sign-routes';

export type DocumentSigningAttachmentsPopoverProps = {
  envelopeId: string;
  token: string;
  trigger?: React.ReactNode;
};

export const DocumentSigningAttachmentsPopover = ({
  envelopeId,
  token,
  trigger,
}: DocumentSigningAttachmentsPopoverProps) => {
  const attachments = useAttachmentsByToken(envelopeId, token);

  if (attachments.length === 0) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button variant="outline" className="gap-2">
            <PaperclipIcon className="h-4 w-4" />
            <span>
              Attachments <span className="ml-1">({attachments.length})</span>
            </span>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent className="w-96" align="start">
        <div className="space-y-4">
          <div>
            <h4 className="font-medium">Attachments</h4>
            <p className="mt-1 text-muted-foreground text-sm">Documents and resources related to this envelope.</p>
          </div>

          <div className="space-y-2">
            {attachments.map((attachment) => (
              <a
                key={attachment.id}
                href={toSafeHref(attachment.data)}
                title={attachment.data}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between rounded-md border border-border px-3 py-2.5 transition duration-200 hover:bg-muted/50"
              >
                <div className="flex flex-1 items-center gap-2.5">
                  <div className="rounded bg-muted p-2">
                    <PaperclipIcon className="h-4 w-4" />
                  </div>

                  <span className="block truncate text-muted-foreground text-sm underline hover:text-foreground">
                    {attachment.label}
                  </span>
                </div>

                <ExternalLink className="h-4 w-4 opacity-0 transition duration-200 group-hover:opacity-100" />
              </a>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

const useAttachmentsByToken = (envelopeId: string, token: string) => {
  const [attachments, setAttachments] = useState<Awaited<ReturnType<typeof fetchAttachmentsByToken>>>([]);

  useEffect(() => {
    let isCurrent = true;

    fetchAttachmentsByToken(token, envelopeId)
      .then((data) => {
        if (isCurrent) {
          setAttachments(data);
        }
      })
      .catch(() => {
        // The popover stays hidden when the attachments cannot be read, as it did when the query failed.
      });

    return () => {
      isCurrent = false;
    };
  }, [envelopeId, token]);

  return attachments;
};
