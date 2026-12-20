import { RecipientRole } from '@graffiti/db/enums';
import { useCopyToClipboard } from '@graffiti/lib/client-only/hooks/use-copy-to-clipboard';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import type { TRecipientLite } from '@graffiti/lib/types/recipient';
import { formatSigningLink } from '@graffiti/lib/utils/recipients';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useEffect, useState } from 'react';
import { useSearchParams } from '../../../../src/client/use-search-params';
import { useUpdateSearchParams } from '../../../../src/client/use-update-search-params';

export type DocumentRecipientLinkCopyDialogProps = {
  trigger?: React.ReactNode;
  recipients: Array<TRecipientLite>;
};

export const DocumentRecipientLinkCopyDialog = ({ trigger, recipients }: DocumentRecipientLinkCopyDialogProps) => {
  const { toast } = useToast();

  const [, copy] = useCopyToClipboard();

  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();

  const [open, setOpen] = useState(false);

  const actionSearchParam = searchParams?.get('action');

  const onBulkCopy = async () => {
    const generatedString = recipients
      .filter((recipient) => recipient.role !== RecipientRole.CC)
      .map((recipient) => `${recipient.email}\n${NEXT_PUBLIC_WEBAPP_URL()}/sign/${recipient.token}`)
      .join('\n\n');

    await copy(generatedString).then(() => {
      toast({
        title: 'Copied to clipboard',
        description: 'All signing links have been copied to your clipboard.',
      });
    });
  };

  useEffect(() => {
    if (actionSearchParam === 'view-signing-links') {
      setOpen(true);
      updateSearchParams({ action: null });
    }
  }, [actionSearchParam, open]);

  return (
    <Dialog open={open} onOpenChange={(value) => setOpen(value)}>
      <DialogTrigger asChild onClick={(e) => e.stopPropagation()}>
        {trigger}
      </DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle className="pb-0.5">Copy Signing Links</DialogTitle>

          <DialogDescription>
            You can copy and share these links to recipients so they can action the document.
          </DialogDescription>
        </DialogHeader>

        <ul className="divide-y rounded-lg border text-muted-foreground">
          {recipients.length === 0 && (
            <li className="flex flex-col items-center justify-center py-6 text-sm">No recipients</li>
          )}

          {recipients.map((recipient) => (
            <li key={recipient.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <AvatarWithText
                avatarFallback={recipient.email.slice(0, 1).toUpperCase()}
                primaryText={<p className="text-muted-foreground text-sm">{recipient.email}</p>}
                secondaryText={
                  <p className="text-muted-foreground/70 text-xs">
                    {RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
                  </p>
                }
              />

              {recipient.role !== RecipientRole.CC && (
                <CopyTextButton
                  value={formatSigningLink(recipient.token)}
                  onCopySuccess={() => {
                    toast({
                      title: 'Copied to clipboard',
                      description: 'The signing link has been copied to your clipboard.',
                    });
                  }}
                  badgeContentUncopied={<p className="ml-1 text-xs">Copy</p>}
                  badgeContentCopied={<p className="ml-1 text-xs">Copied</p>}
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
            Bulk Copy
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
