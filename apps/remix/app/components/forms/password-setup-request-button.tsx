import { usePasswordSetupRequest } from '@documenso/lib/client-only/hooks/use-password-setup-request';
import { useSession } from '@documenso/lib/client-only/providers/session';
import { Button } from '@documenso/ui/primitives/button';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { CheckIcon } from 'lucide-react';
import { match } from 'ts-pattern';

/**
 * Compact "send me a setup link" button that reports via toast, for settings
 * cards where the surrounding layout provides the explanation.
 */
export const PasswordSetupRequestButton = () => {
  const { toast } = useToast();
  const { user } = useSession();

  const { requestSetupLink, isPending, isSuccess } = usePasswordSetupRequest({
    onSuccess: () => {
      toast({
        title: 'Check your email',
        description: `We've sent a link to ${user.email}. Follow it to set your password.`,
        duration: 5000,
      });
    },
    onError: (errorCode) => {
      toast({
        title: 'An error occurred',
        description: match(errorCode)
          .with('SIGNIN_DISABLED', () => 'Password sign in is disabled for this instance.')
          .otherwise(() => 'We were unable to send the email. Please try again later.'),
        variant: 'destructive',
      });
    },
  });

  if (isSuccess) {
    return (
      <Button variant="outline" className="flex-shrink-0 bg-background" disabled>
        <CheckIcon className="mr-2 h-4 w-4" />
        Link sent
      </Button>
    );
  }

  return (
    <Button variant="outline" className="flex-shrink-0 bg-background" loading={isPending} onClick={requestSetupLink}>
      Send setup link
    </Button>
  );
};
