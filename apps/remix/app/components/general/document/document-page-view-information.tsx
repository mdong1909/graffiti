import { useIsMounted } from '@documenso/lib/client-only/hooks/use-is-mounted';
import type { TEnvelope } from '@documenso/lib/types/envelope';
import { mapSecondaryIdToDocumentId } from '@documenso/lib/utils/envelope';
import { DateTime } from 'luxon';
import { useMemo } from 'react';

export type DocumentPageViewInformationProps = {
  userId: number;
  envelope: TEnvelope;
};

export const DocumentPageViewInformation = ({ envelope, userId }: DocumentPageViewInformationProps) => {
  const isMounted = useIsMounted();

  const documentInformation = useMemo(() => {
    return [
      {
        description: 'Uploaded by',
        value: userId === envelope.userId ? 'You' : (envelope.user.name ?? envelope.user.email),
      },
      {
        description: 'Created',
        value: DateTime.fromJSDate(envelope.createdAt).setLocale('en-US').toFormat('MMMM d, yyyy'),
      },
      {
        description: 'Last modified',
        value: DateTime.fromJSDate(envelope.updatedAt).setLocale('en-US').toRelative(),
      },
      {
        description: 'Document ID (Legacy)',
        value: mapSecondaryIdToDocumentId(envelope.secondaryId),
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
