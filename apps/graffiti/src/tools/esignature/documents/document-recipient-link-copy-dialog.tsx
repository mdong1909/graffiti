import { useCopyToClipboard } from "@graffiti/client/hooks/use-copy-to-clipboard.ts";
import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { formatSigningLink } from "@graffiti/shared/utils/recipients.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Group, Button } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { CheckIcon, LinkIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent } from "react";

import { AvatarWithText } from "~/client/ui/avatar-with-text";
import { CopyTextButton } from "~/client/ui/copy-text-button";

import { useSearchParams } from "../../../client/url/use-search-params";
import { useUpdateSearchParams } from "../../../client/url/use-update-search-params";

import classes from "./document-recipient-link-copy-dialog.module.css";

export type DocumentRecipientLinkCopyDialogProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  recipients: Array<TRecipientLite>;
};

export const DocumentRecipientLinkCopyDialog = ({
  open: openProp,
  onOpenChange,
  recipients,
}: DocumentRecipientLinkCopyDialogProps) => {
  const bulkCopied = useFlash();

  const [, copy] = useCopyToClipboard();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [open, setOpen] = useUncontrolled({
    value: openProp,
    defaultValue: false,
    onChange: onOpenChange,
  });

  const actionSearchParam = searchParams?.get("action");

  const onBulkCopy = async () => {
    const generatedString = recipients
      .filter((recipient) => recipient.role !== RecipientRole.CC)
      .map((recipient) => `${recipient.email}\n${getAppUrl()}/sign/${recipient.token}`)
      .join("\n\n");

    await copy(generatedString).then(() => bulkCopied.flash());
  };

  const isViewSigningLinksRequested = actionSearchParam === "view-signing-links";

  const openWhenRequested = useEffectEvent(() => {
    if (isViewSigningLinksRequested && openProp === undefined) {
      setOpen(true);
      updateSearchParams({ action: null });
    }
  });

  useEffect(() => {
    openWhenRequested();
  }, [isViewSigningLinksRequested]);

  return (
    <Dialog
      opened={open}
      onClose={() => setOpen(false)}
      icon={LinkIcon}
      title="Copy Signing Links"
      description="You can copy and share these links to recipients so they can action the document."
      footer={
        <>
          <Button onClick={() => setOpen(false)} type="button" variant="default">
            Close
          </Button>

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
        </>
      }
    >
      <FormSection>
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
      </FormSection>
    </Dialog>
  );
};
