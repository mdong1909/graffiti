import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { generateTwitterIntent } from "@graffiti/shared/generate-twitter-intent.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Box, Button } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { CheckIcon, CopyIcon, LinkIcon, SparkleIcon, XLogoIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useEffect, useEffectEvent, useState } from "react";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { useCopyShareLink, useCreateShareLink } from "./use-copy-share-link";

import classes from "./document-share-button.module.css";

export type DocumentShareButtonProps = {
  token?: string;
  envelopeId: string;
  /** Opens it from outside, such as a menu, in place of its own button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const SHARE_LINK_ERROR = "The sharing link could not be created at this time. Please try again.";

export const DocumentShareButton = ({
  token,
  envelopeId,
  open,
  onOpenChange,
}: DocumentShareButtonProps) => {
  const copied = useFlash();
  const [copyError, setCopyError] = useState<string | null>(null);

  const { copyShareLink, createAndCopyShareLink, isCopyingShareLink } = useCopyShareLink({
    onSuccess: () => {
      setCopyError(null);
      copied.flash();
    },
    onError: () => setCopyError(SHARE_LINK_ERROR),
  });

  const createShareLink = useCreateShareLink();

  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });

  const [shareLink, setShareLink] = useState<{ slug: string } | null>(null);

  const createOrGetShareLink = async (target: { token?: string; envelopeId: string }) => {
    const result = await createShareLink(target);

    setShareLink(result);

    return result;
  };

  const isLoading = isCopyingShareLink || (isOpen && !shareLink && !copyError);

  const close = () => {
    setCopyError(null);
    setIsOpen(false);
  };

  // However it opens, from its button or a menu, it starts from a fresh link.
  const loadShareLink = useEffectEvent(() => {
    if (isOpen) {
      createShareLink({ token, envelopeId })
        .then(setShareLink)
        .catch(() => setCopyError(SHARE_LINK_ERROR));
    }
  });

  useEffect(() => {
    loadShareLink();
  }, [isOpen]);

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

    close();
  };

  return (
    <>
      {open === undefined && (
        <DialogTrigger onOpen={() => setIsOpen(true)}>
          <Button size="xs" variant="default" disabled={!token || !envelopeId} loading={isLoading}>
            <SparkleIcon size={14} />
            Share
          </Button>
        </DialogTrigger>
      )}

      <Dialog
        opened={isOpen}
        onClose={close}
        icon={LinkIcon}
        title="Share your signing experience!"
        description="Rest assured, your document is strictly confidential and will never be shared. Only your signing experience will be highlighted. Share your personalized signing card to showcase your signature!"
      >
        <FormSection>
          <div className={classes.body}>
            <div className={classes.preview}>
              I just {token ? "signed" : "sent"} a document in style with{" "}
              <span className={classes.highlight}>@documenso</span>. Check it out!
              <span className={classes.spacer} />
              <span
                className={clsx(classes.highlight, classes.link)}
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
              <Button variant="default" className={classes.action} onClick={onTweetClick}>
                <XLogoIcon size={16} className={classes.actionIcon} />
                Tweet
              </Button>

              <Button variant="default" className={classes.action} onClick={onCopyClick}>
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
        </FormSection>
      </Dialog>
    </>
  );
};
