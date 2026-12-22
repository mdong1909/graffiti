import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { reportSender } from '~/client/signing/sign-routes';
import classes from '~/components/general/document-signing/signing-status.module.css';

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
      <div className={classes.page}>
        <h1 className={classes.title}>Sender reported</h1>

        <p className={cn(classes.text, classes.reportText, classes.mt4)}>
          Thank you for letting us know, we have flagged this sender for review.{' '}
        </p>
      </div>
    );
  }

  return (
    <div className={classes.page}>
      <h1 className={classes.title}>Report this sender?</h1>

      <p className={cn(classes.text, classes.reportText, classes.mt4)}>
        If you did not expect this email or believe it is spam, you can report the sender to our team for review.
      </p>

      <Button className={classes.mt6} loading={isPending} onClick={() => void onReportClick()}>
        Report sender
      </Button>
    </div>
  );
}
