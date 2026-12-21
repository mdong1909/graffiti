import { DocumentStatus } from '@graffiti/db/enums';
import type { EnvelopeItem } from '@graffiti/db/types';
import { downloadPDF } from '@graffiti/lib/client-only/download-pdf';
import { logger } from '@graffiti/lib/utils/logger';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { DownloadIcon, FileTextIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useFateClient } from 'react-fate';

import { loadEnvelopeItems } from '~/client/envelope/envelope-items';
import { fetchEnvelopeItemsByToken } from '~/client/signing/sign-routes';
import { useOptionalCurrentTeam } from '~/providers/team';

type EnvelopeItemToDownload = Pick<EnvelopeItem, 'id' | 'envelopeId' | 'title' | 'order'>;

type EnvelopeDownloadDialogProps = {
  envelopeId: string;
  envelopeStatus: DocumentStatus;
  envelopeItems?: Array<EnvelopeItemToDownload>;

  /**
   * The recipient token to download the document.
   *
   * If not provided, it will be assumed that the current user can access the document.
   */
  token?: string;
  trigger: React.ReactNode;
};

const generateDownloadKey = (envelopeItemId: string, version: 'original' | 'signed' | 'pending') =>
  `${envelopeItemId}-${version}`;

export const EnvelopeDownloadDialog = ({
  envelopeId,
  envelopeStatus,
  envelopeItems: initialEnvelopeItems,
  token,
  trigger,
}: EnvelopeDownloadDialogProps) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const [isDownloadingState, setIsDownloadingState] = useState<{
    [envelopeItemIdAndVersion: string]: boolean;
  }>({});

  // The dialog shows the original document alongside one of:
  //   - "Signed" (when the envelope is COMPLETED)
  //   - "Partial" (when the envelope is PENDING and we are on the team/owner side;
  //     recipients are intentionally not offered this since the partial PDF carries
  //     no PKI signature and would create a leak vector for half-executed contracts)
  //   - nothing (DRAFT, REJECTED, or PENDING with recipient token)
  const secondaryDownload = useMemo<{ version: 'signed' | 'pending'; label: string } | null>(() => {
    if (envelopeStatus === DocumentStatus.COMPLETED) {
      return {
        version: 'signed',
        label: 'Signed',
      };
    }

    if (envelopeStatus === DocumentStatus.PENDING && !token) {
      return {
        version: 'pending',
        label: 'Partial',
      };
    }

    return null;
  }, [envelopeStatus, token]);

  const { envelopeItems, isLoadingEnvelopeItems } = useEnvelopeItemsToDownload({
    envelopeId,
    token,
    initialEnvelopeItems,
    isOpen: open,
  });

  const onDownload = async (envelopeItem: EnvelopeItemToDownload, version: 'original' | 'signed' | 'pending') => {
    const { id: envelopeItemId } = envelopeItem;

    if (isDownloadingState[generateDownloadKey(envelopeItemId, version)]) {
      return;
    }

    setIsDownloadingState((prev) => ({
      ...prev,
      [generateDownloadKey(envelopeItemId, version)]: true,
    }));

    try {
      await downloadPDF({
        envelopeItem,
        token,
        fileName: envelopeItem.title,
        version,
      });

      setIsDownloadingState((prev) => ({
        ...prev,
        [generateDownloadKey(envelopeItemId, version)]: false,
      }));
    } catch (error) {
      setIsDownloadingState((prev) => ({
        ...prev,
        [generateDownloadKey(envelopeItemId, version)]: false,
      }));

      logger.error(error);

      toast({
        title: 'Something went wrong',
        description: 'This document could not be downloaded at this time. Please try again.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => setOpen(value)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Download Files</DialogTitle>
          <DialogDescription>Select the files you would like to download.</DialogDescription>
        </DialogHeader>

        <div className="flex w-full flex-col gap-4 overflow-hidden">
          {isLoadingEnvelopeItems
            ? Array.from({ length: 1 }).map((_, index) => (
                <div key={index} className="flex items-center gap-2 rounded-lg border border-border bg-card p-4">
                  <Skeleton className="h-10 w-10 flex-shrink-0 rounded-lg" />

                  <div className="flex w-full flex-col gap-2">
                    <Skeleton className="h-4 w-28 rounded-lg" />
                    <Skeleton className="h-4 w-20 rounded-lg" />
                  </div>

                  <Skeleton className="h-10 w-20 flex-shrink-0 rounded-lg" />
                </div>
              ))
            : envelopeItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/50"
                >
                  <div className="flex-shrink-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <FileTextIcon className="h-5 w-5 text-primary" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    {/* Todo: Envelopes - Fix overflow */}
                    <h4 className="truncate font-medium text-foreground text-sm" title={item.title}>
                      {item.title}
                    </h4>
                    <p className="mt-0.5 text-muted-foreground text-xs">PDF Document</p>
                  </div>

                  <div className="flex flex-shrink-0 items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={async () => onDownload(item, 'original')}
                      loading={isDownloadingState[generateDownloadKey(item.id, 'original')]}
                    >
                      {!isDownloadingState[generateDownloadKey(item.id, 'original')] && (
                        <DownloadIcon className="mr-2 h-4 w-4" />
                      )}
                      Original
                    </Button>

                    {secondaryDownload && (
                      <Button
                        variant="default"
                        size="sm"
                        className="text-xs"
                        onClick={async () => onDownload(item, secondaryDownload.version)}
                        loading={isDownloadingState[generateDownloadKey(item.id, secondaryDownload.version)]}
                      >
                        {!isDownloadingState[generateDownloadKey(item.id, secondaryDownload.version)] && (
                          <DownloadIcon className="mr-2 h-4 w-4" />
                        )}
                        {secondaryDownload.label}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

type UseEnvelopeItemsToDownloadOptions = {
  envelopeId: string;
  token?: string;
  initialEnvelopeItems?: Array<EnvelopeItemToDownload>;
  isOpen: boolean;
};

/**
 * The items to offer, read once the dialog opens: by the recipient's token, or as the signed-in viewer in the team
 * they have open. Items the caller already has are shown until then.
 */
const useEnvelopeItemsToDownload = ({
  envelopeId,
  token,
  initialEnvelopeItems,
  isOpen,
}: UseEnvelopeItemsToDownloadOptions) => {
  const fate = useFateClient();
  const teamUrl = useOptionalCurrentTeam()?.url;

  const [envelopeItems, setEnvelopeItems] = useState<Array<EnvelopeItemToDownload> | undefined>(initialEnvelopeItems);
  const [isLoadingEnvelopeItems, setIsLoadingEnvelopeItems] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let isCurrent = true;

    const load = async () => {
      if (token) {
        return await fetchEnvelopeItemsByToken(token, envelopeId);
      }

      if (!teamUrl) {
        throw new Error('Downloading without a token needs the team the envelope is in');
      }

      return await loadEnvelopeItems(fate, teamUrl, envelopeId);
    };

    setIsLoadingEnvelopeItems(true);

    load()
      .then((items) => {
        if (isCurrent) {
          setEnvelopeItems(items);
        }
      })
      .catch((error: unknown) => {
        logger.error(error);
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingEnvelopeItems(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [isOpen, envelopeId, token, teamUrl, fate]);

  return {
    envelopeItems: envelopeItems ?? [],
    isLoadingEnvelopeItems: isLoadingEnvelopeItems && !envelopeItems,
  };
};
