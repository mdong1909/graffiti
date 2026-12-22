import { RecipientRole } from "@graffiti/db/enums";
import { useCopyToClipboard } from "@graffiti/lib/client-only/hooks/use-copy-to-clipboard";
import { getAppUrl } from "@graffiti/lib/constants/app";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/lib/constants/recipient-roles";
import type { TRecipientLite } from "@graffiti/lib/types/recipient";
import { formatSigningLink } from "@graffiti/lib/utils/recipients";
import { CopyTextButton } from "@graffiti/ui/components/common/copy-text-button";
import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { Group } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { useSearchParams } from "../../../../src/client/use-search-params";
import { useUpdateSearchParams } from "../../../../src/client/use-update-search-params";

import classes from "./document-recipient-link-copy-dialog.module.css";

export type DocumentRecipientLinkCopyDialogProps = {
  trigger?: React.ReactNode;
  recipients: Array<TRecipientLite>;
};

export const DocumentRecipientLinkCopyDialog = ({
  trigger,
  recipients,
}: DocumentRecipientLinkCopyDialogProps) => {
  const bulkCopied = useFlash();

  const [, copy] = useCopyToClipboard();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [open, setOpen] = useState(false);

  const actionSearchParam = searchParams?.get("action");

  const onBulkCopy = async () => {
    const generatedString = recipients
      .filter((recipient) => recipient.role !== RecipientRole.CC)
      .map((recipient) => `${recipient.email}\n${getAppUrl()}/sign/${recipient.token}`)
      .join("\n\n");

    await copy(generatedString).then(() => bulkCopied.flash());
  };

  const isViewSigningLinksRequested = actionSearchParam === "view-signing-links";
  const [wasViewSigningLinksRequested, setWasViewSigningLinksRequested] = useState(false);

  if (isViewSigningLinksRequested !== wasViewSigningLinksRequested) {
    setWasViewSigningLinksRequested(isViewSigningLinksRequested);

    if (isViewSigningLinksRequested) {
      setOpen(true);
    }
  }

  useEffect(() => {
    if (isViewSigningLinksRequested) {
      updateSearchParams({ action: null });
    }
  }, [isViewSigningLinksRequested]);

  return (
    <Dialog open={open} onOpenChange={(value) => setOpen(value)}>
      <DialogTrigger asChild onClick={(e) => e.stopPropagation()}>
        {trigger}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle className={classes.title}>Copy Signing Links</DialogTitle>

          <DialogDescription>
            You can copy and share these links to recipients so they can action the document.
          </DialogDescription>
        </DialogHeader>

        <ul className={classes.list}>
          {recipients.length === 0 && <li className={classes.empty}>No recipients</li>}

          {recipients.map((recipient) => (
            <li key={recipient.id} className={classes.row}>
              <AvatarWithText
                avatarFallback={recipient.email.slice(0, 1).toUpperCase()}
                primaryText={<p className={classes.email}>{recipient.email}</p>}
                secondaryText={
                  <p className={classes.role}>
                    {RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
                  </p>
                }
              />

              {recipient.role !== RecipientRole.CC && (
                <CopyTextButton
                  value={formatSigningLink(recipient.token)}
                  badgeContentUncopied={<p className={classes.badge}>Copy</p>}
                  badgeContentCopied={<p className={classes.badge}>Copied</p>}
                />
              )}
            </li>
          ))}
        </ul>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Close
            </Button>
          </DialogClose>

          <Button type="button" onClick={onBulkCopy}>
            {bulkCopied.isOn ? (
              <Group component="span" gap={6} wrap="nowrap">
                <CheckIcon size={16} />
                Copied
              </Group>
            ) : (
              "Bulk Copy"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
