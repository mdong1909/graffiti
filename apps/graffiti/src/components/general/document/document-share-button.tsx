import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { generateTwitterIntent } from "@graffiti/shared/generate-twitter-intent.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Box } from "@mantine/core";
import { CheckIcon, CopyIcon, SparkleIcon, XLogoIcon } from "@phosphor-icons/react";
import type React from "react";
import type { HTMLAttributes } from "react";
import { useState } from "react";

import { useCopyShareLink, useCreateShareLink } from "~/client/envelope/use-copy-share-link";

import classes from "./document-share-button.module.css";

export type DocumentShareButtonProps = HTMLAttributes<HTMLButtonElement> & {
  token?: string;
  envelopeId: string;
  trigger?: (_props: { loading: boolean; disabled: boolean }) => React.ReactNode;
};

export const DocumentShareButton = ({
  token,
  envelopeId,
  className,
  trigger,
}: DocumentShareButtonProps) => {
  const copied = useFlash();
  const [copyError, setCopyError] = useState<string | null>(null);

  const { copyShareLink, createAndCopyShareLink, isCopyingShareLink } = useCopyShareLink({
    onSuccess: () => {
      setCopyError(null);
      copied.flash();
    },
    onError: () =>
      setCopyError("The sharing link could not be created at this time. Please try again."),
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
      setCopyError(null);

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
  };

  const onTweetClick = async () => {
    let { slug = "" } = shareLink || {};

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
      mode: "no-cors",
    });

    window.open(
      generateTwitterIntent(
        `I just ${token ? "signed" : "sent"} a document in style with @documenso. Check it out!`,
        `${getAppUrl()}/share/${slug}`,
      ),
      "_blank",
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
            className={cn(classes.trigger, className)}
            loading={isLoading}
          >
            {!isLoading && <SparkleIcon size={20} className={classes.icon} />}
            Share
          </Button>
        )}
      </DialogTrigger>

      <DialogContent position="end">
        <DialogHeader>
          <DialogTitle className={classes.title}>Share your signing experience!</DialogTitle>

          <DialogDescription className={classes.description}>
            Rest assured, your document is strictly confidential and will never be shared. Only your
            signing experience will be highlighted. Share your personalized signing card to showcase
            your signature!
          </DialogDescription>
        </DialogHeader>

        <div className={classes.body}>
          <div className={classes.preview}>
            I just {token ? "signed" : "sent"} a document in style with{" "}
            <span className={classes.highlight}>@documenso</span>. Check it out!
            <span className={classes.spacer} />
            <span
              className={cn(classes.highlight, classes.link)}
              data-loading={!shareLink?.slug || undefined}
            >
              {getAppUrl()}/share/{shareLink?.slug || "..."}
            </span>
            <div className={classes.image} data-loading={!shareLink?.slug || undefined}>
              {shareLink?.slug && (
                <img
                  src={`${getAppUrl()}/share/${shareLink.slug}/opengraph`}
                  alt="sharing link"
                  className={classes.imageContent}
                />
              )}
            </div>
          </div>

          <div className={classes.actions}>
            <Button variant="outline" className={classes.action} onClick={onTweetClick}>
              <XLogoIcon size={16} className={classes.actionIcon} />
              Tweet
            </Button>

            <Button variant="outline" className={classes.action} onClick={onCopyClick}>
              {copied.isOn ? (
                <CheckIcon size={16} className={classes.actionIcon} />
              ) : (
                <CopyIcon size={16} className={classes.actionIcon} />
              )}
              {copied.isOn ? "Copied" : "Copy Link"}
            </Button>
          </div>

          {copyError && (
            <Box mt="xs">
              <ControlNote>{copyError}</ControlNote>
            </Box>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
