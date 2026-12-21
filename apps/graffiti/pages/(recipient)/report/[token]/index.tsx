import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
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
      <div className="-mx-4 flex flex-col items-center px-4 pt-16 md:-mx-8 md:px-8 lg:pt-20 xl:pt-28">
        <h1 className="max-w-[35ch] text-center font-semibold text-2xl leading-normal md:text-3xl">Sender reported</h1>

        <p className="mt-4 max-w-[60ch] text-center text-muted-foreground leading-normal">
          Thank you for letting us know, we have flagged this sender for review.{' '}
        </p>
      </div>
    );
  }

  return (
    <div className="-mx-4 flex flex-col items-center px-4 pt-16 md:-mx-8 md:px-8 lg:pt-20 xl:pt-28">
      <h1 className="max-w-[35ch] text-center font-semibold text-2xl leading-normal md:text-3xl">
        Report this sender?
      </h1>

      <p className="mt-4 max-w-[60ch] text-center text-muted-foreground leading-normal">
        If you did not expect this email or believe it is spam, you can report the sender to our team for review.
      </p>

      <Button className="mt-6" loading={isPending} onClick={() => void onReportClick()}>
        Report sender
      </Button>
    </div>
  );
}
