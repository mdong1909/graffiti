import { formatPath } from '@graffiti/lib/constants/app';
import { Button } from '@graffiti/ui/primitives/button';
import { StatusPage } from '@graffiti/ui/primitives/centered-page';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { LockSimpleIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { auth } from 'void/client';

export type DocumentSigningAuthPageViewProps = {
  email?: string;
  emailHasAccount?: boolean;
};

export const DocumentSigningAuthPageView = ({ email, emailHasAccount }: DocumentSigningAuthPageViewProps) => {
  const { toast } = useToast();

  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleChangeAccount = async (email?: string) => {
    try {
      setIsSigningOut(true);

      let redirectPath = formatPath('/signin');

      if (email) {
        redirectPath = emailHasAccount ? formatPath(`/signin#email=${email}`) : formatPath(`/signup#email=${email}`);
      }

      await auth.signOut();

      window.location.assign(redirectPath);
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to log you out at this time.',
        duration: 10_000,
        variant: 'destructive',
      });
    }

    setIsSigningOut(false);
  };

  return (
    <StatusPage
      icon={LockSimpleIcon}
      color="yellow"
      title="Authentication required"
      actions={
        <Button type="button" size="sm" onClick={async () => handleChangeAccount(email)} loading={isSigningOut}>
          {emailHasAccount ? <>Login</> : <>Sign up</>}
        </Button>
      }
    >
      <p>
        {email ? (
          <>
            You need to be logged in as <strong>{email}</strong> to view this page.
          </>
        ) : (
          <>You need to be logged in to view this page.</>
        )}
      </p>
    </StatusPage>
  );
};
