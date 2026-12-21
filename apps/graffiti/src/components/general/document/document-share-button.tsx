import { getAppUrl } from '@graffiti/lib/constants/app';
import { generateTwitterIntent } from '@graffiti/lib/universal/generate-twitter-intent';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Copy, Sparkles } from 'lucide-react';
import type React from 'react';
import type { HTMLAttributes } from 'react';
import { useState } from 'react';
import { FaXTwitter } from 'react-icons/fa6';

import { useCopyShareLink, useCreateShareLink } from '~/client/envelope/use-copy-share-link';

export type DocumentShareButtonProps = HTMLAttributes<HTMLButtonElement> & {
  token?: string;
  envelopeId: string;
  trigger?: (_props: { loading: boolean; disabled: boolean }) => React.ReactNode;
};

export const DocumentShareButton = ({ token, envelopeId, className, trigger }: DocumentShareButtonProps) => {
  const { toast } = useToast();

  const { copyShareLink, createAndCopyShareLink, isCopyingShareLink } = useCopyShareLink({
    onSuccess: () =>
      toast({
        title: 'Copied to clipboard',
        description: 'The sharing link has been copied to your clipboard.',
      }),
    onError: () =>
      toast({
        title: 'Something went wrong',
        description: 'The sharing link could not be created at this time. Please try again.',
        variant: 'destructive',
        duration: 5000,
      }),
  });

  const createShareLink = useCreateShareLink();

  const [isOpen, setIsOpen] = useState(false);

  const [shareLink, setShareLink] = useState<{ slug: string } | null>(null);
  const [isCreatingOrGettingShareLink, setIsCreatingOrGettingShareLink] = useState(false);

  const createOrGetShareLink = async (target: { token?: string; envelopeId: string }) => {
    setIsCreatingOrGettingShareLink(true);

    try {
      const result = await createShareLink(target);

      setShareLink(result);

      return result;
    } finally {
      setIsCreatingOrGettingShareLink(false);
    }
  };

  const isLoading = isCreatingOrGettingShareLink || isCopyingShareLink;

  const onOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      void createOrGetShareLink({
        token,
        envelopeId,
      });
    }

    setIsOpen(nextOpen);
  };

  const onCopyClick = async () => {
    if (shareLink) {
      await copyShareLink(`${getAppUrl()}/share/${shareLink.slug}`);
    } else {
      await createAndCopyShareLink({
        token,
        envelopeId,
      });
    }

    setIsOpen(false);
  };

  const onTweetClick = async () => {
    let { slug = '' } = shareLink || {};

    if (!slug) {
      const result = await createOrGetShareLink({
        token,
        envelopeId,
      });

      slug = result.slug;
    }

    // Ensuring we've prewarmed the opengraph image for the Twitter
    await fetch(`${getAppUrl()}/share/${slug}/opengraph`, {
      // We don't care about the response, so we can use no-cors
      mode: 'no-cors',
    });

    window.open(
      generateTwitterIntent(
        `I just ${token ? 'signed' : 'sent'} a document in style with @documenso. Check it out!`,
        `${getAppUrl()}/share/${slug}`,
      ),
      '_blank',
    );

    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild>
        {trigger?.({
          disabled: !envelopeId,
          loading: isLoading,
        }) || (
          <Button
            variant="outline"
            disabled={!token || !envelopeId}
            className={cn('h-11 w-full max-w-lg flex-1', className)}
            loading={isLoading}
          >
            {!isLoading && <Sparkles className="mr-2 h-5 w-5" />}
            Share
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="end">
        <DialogHeader>
          <DialogTitle className="w-full max-w-full whitespace-pre-line break-words">
            Share your signing experience!
          </DialogTitle>

          <DialogDescription className="mt-4">
            Rest assured, your document is strictly confidential and will never be shared. Only your signing experience
            will be highlighted. Share your personalized signing card to showcase your signature!
          </DialogDescription>
        </DialogHeader>

        <div className="flex w-full flex-col">
          <div className="rounded-md border p-4">
            I just {token ? 'signed' : 'sent'} a document in style with{' '}
            <span className="font-medium text-blue-400">@documenso</span>. Check it out!
            <span className="mt-2 block" />
            <span
              className={cn('break-all font-medium text-blue-400', {
                'animate-pulse': !shareLink?.slug,
              })}
            >
              {getAppUrl()}/share/{shareLink?.slug || '...'}
            </span>
            <div
              className={cn('mt-4 aspect-[1200/630] overflow-hidden rounded-lg border bg-muted/40', {
                'animate-pulse': !shareLink?.slug,
              })}
            >
              {shareLink?.slug && (
                <img
                  src={`${getAppUrl()}/share/${shareLink.slug}/opengraph`}
                  alt="sharing link"
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-4">
            <Button variant="outline" className="flex-1" onClick={onTweetClick}>
              <FaXTwitter className="mr-2 h-4 w-4" />
              Tweet
            </Button>

            <Button variant="outline" className="flex-1" onClick={onCopyClick}>
              <Copy className="mr-2 h-4 w-4" />
              Copy Link
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
