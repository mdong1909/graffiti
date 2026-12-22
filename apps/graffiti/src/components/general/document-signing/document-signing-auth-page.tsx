import { formatPath } from '@graffiti/lib/constants/app';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Text, Title } from '@mantine/core';
import { useState } from 'react';
import { auth } from 'void/client';

import classes from './document-signing.module.css';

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
    <div className={classes.authPage}>
      <div className={classes.fullWidth}>
        <Title order={1}>Authentication required</Title>

        <Text c="dimmed" size="sm" mt="xs">
          {email ? (
            <>
              You need to be logged in as <strong>{email}</strong> to view this page.
            </>
          ) : (
            <>You need to be logged in to view this page.</>
          )}
        </Text>

        <Button
          className={classes.authButton}
          type="submit"
          onClick={async () => handleChangeAccount(email)}
          loading={isSigningOut}
        >
          {emailHasAccount ? <>Login</> : <>Sign up</>}
        </Button>
      </div>
    </div>
  );
};
