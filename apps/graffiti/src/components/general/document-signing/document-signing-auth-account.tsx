import { RecipientRole } from '@graffiti/db/enums';
import { formatPath } from '@graffiti/lib/constants/app';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { DialogFooter } from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { match } from 'ts-pattern';
import { auth } from 'void/client';

import { useRequiredDocumentSigningAuthContext } from './document-signing-auth-provider';

import classes from './document-signing.module.css';

export type DocumentSigningAuthAccountProps = {
  actionTarget?: 'FIELD' | 'DOCUMENT';
  onOpenChange: (value: boolean) => void;
};

export const DocumentSigningAuthAccount = ({
  actionTarget = 'FIELD',
  onOpenChange,
}: DocumentSigningAuthAccountProps) => {
  const { recipient } = useRequiredDocumentSigningAuthContext();

  const { toast } = useToast();

  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleChangeAccount = async (email: string) => {
    try {
      setIsSigningOut(true);

      const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;

      const emailHash = `#email=${encodeURIComponent(email)}`;

      await auth.signOut();

      window.location.assign(formatPath(`/signin?returnTo=${encodeURIComponent(currentPath)}${emailHash}`));
    } catch {
      setIsSigningOut(false);

      toast({
        title: 'Something went wrong',
        description: 'We were unable to log you out at this time.',
        duration: 10_000,
        variant: 'destructive',
      });
    }
  };

  return (
    <fieldset disabled={isSigningOut} className={classes.stackFieldset}>
      <Alert variant="warning">
        <AlertDescription>
          <span>
            {match({ role: recipient.role, actionTarget })
              .with({ role: RecipientRole.SIGNER, actionTarget: 'FIELD' }, () => (
                <>
                  To sign this field, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.SIGNER, actionTarget: 'DOCUMENT' }, () => (
                <>
                  To sign this document, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.APPROVER, actionTarget: 'FIELD' }, () => (
                <>
                  To approve this field, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.APPROVER, actionTarget: 'DOCUMENT' }, () => (
                <>
                  To approve this document, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.VIEWER, actionTarget: 'FIELD' }, () => (
                <>
                  To view this field, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.VIEWER, actionTarget: 'DOCUMENT' }, () => (
                <>
                  To mark this document as viewed, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.CC, actionTarget: 'FIELD' }, () => (
                <>
                  To view this field, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.CC, actionTarget: 'DOCUMENT' }, () => (
                <>
                  To view this document, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.ASSISTANT, actionTarget: 'FIELD' }, () => (
                <>
                  To assist with this field, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .with({ role: RecipientRole.ASSISTANT, actionTarget: 'DOCUMENT' }, () => (
                <>
                  To assist with this document, you need to be logged in as <strong>{recipient.email}</strong>
                </>
              ))
              .exhaustive()}
          </span>
        </AlertDescription>
      </Alert>

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>

        <Button onClick={async () => handleChangeAccount(recipient.email)} loading={isSigningOut}>
          Login
        </Button>
      </DialogFooter>
    </fieldset>
  );
};
