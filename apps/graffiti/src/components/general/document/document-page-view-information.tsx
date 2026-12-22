import { useIsMounted } from '@graffiti/lib/client-only/hooks/use-is-mounted';
import { cn } from '@graffiti/ui/lib/utils';
import { DateTime } from 'luxon';
import { useMemo } from 'react';
import type { TDocumentPageEnvelope } from '~/client/envelope/records';

import classes from './document-page-view-card.module.css';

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
    <section className={classes.card}>
      <h1 className={classes.title}>Information</h1>

      <ul className={cn(classes.list, classes.listClosed)}>
        {documentInformation.map((item, i) => (
          <li key={i} className={classes.row}>
            <span className={classes.label}>{item.description}</span>
            <span>{item.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};
