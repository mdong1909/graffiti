import { Button } from '@graffiti/ui/primitives/button';
import { StatusPage } from '@graffiti/ui/primitives/centered-page';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { CheckCircleIcon, FlagIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { reportSender } from '~/client/signing/sign-routes';

import type { Props } from './index.server';

export default function ReportSenderPage({ token }: Props) {
  const { toast } = useToast();

  const [isReported, setIsReported] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const onReportClick = async () => {
    setIsPending(true);

    try {
      await reportSender(token);

      setIsReported(true);
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to report this sender at this time. Please try again later.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  if (isReported) {
    return (
      <StatusPage icon={CheckCircleIcon} color="positive" role="status" title="Sender reported">
        Thank you for letting us know, we have flagged this sender for review.
      </StatusPage>
    );
  }

  return (
    <StatusPage
      icon={FlagIcon}
      color="red"
      title="Report this sender?"
      actions={
        <Button type="button" size="sm" loading={isPending} onClick={() => void onReportClick()}>
          Report sender
        </Button>
      }
    >
      If you did not expect this email or believe it is spam, you can report the sender to our team for review.
    </StatusPage>
  );
}
