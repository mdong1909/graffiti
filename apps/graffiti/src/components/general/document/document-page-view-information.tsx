import { useIsMounted } from '@graffiti/lib/client-only/hooks/use-is-mounted';
import { DateTime } from 'luxon';
import { useMemo } from 'react';
import type { TDocumentPageEnvelope } from '~/client/envelope/records';

export type DocumentPageViewInformationProps = {
  userId: number;
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewInformation = ({ envelope, userId }: DocumentPageViewInformationProps) => {
  // The page is server-rendered: the dates wait for the browser's clock and time zone so hydration matches.
  const isMounted = useIsMounted();

  const documentInformation = useMemo(() => {
    return [
      {
        description: 'Uploaded by',
        value: userId === envelope.userId ? 'You' : (envelope.user.name ?? envelope.user.email),
      },
      {
        description: 'Created',
        value: isMounted ? DateTime.fromJSDate(envelope.createdAt).setLocale('en-US').toFormat('MMMM d, yyyy') : null,
      },
      {
        description: 'Last modified',
        value: isMounted ? DateTime.fromJSDate(envelope.updatedAt).setLocale('en-US').toRelative() : null,
      },
    ];
  }, [isMounted, envelope, userId]);

  return (
    <section className="flex flex-col rounded-xl border border-border bg-widget text-foreground dark:bg-background">
      <h1 className="px-4 py-3 font-medium">Information</h1>

      <ul className="divide-y border-t">
        {documentInformation.map((item, i) => (
          <li key={i} className="flex items-center justify-between px-4 py-2.5 text-sm last:border-b">
            <span className="text-muted-foreground">{item.description}</span>
            <span>{item.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};
