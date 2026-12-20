import { generateEmailDomainRecords } from '@documenso/lib/utils/email-domains';
import { trpc } from '@documenso/trpc/react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@documenso/ui/primitives/alert-dialog';
import { Badge } from '@documenso/ui/primitives/badge';
import { Button } from '@documenso/ui/primitives/button';
import type { DataTableColumnDef } from '@documenso/ui/primitives/data-table';
import { DataTable } from '@documenso/ui/primitives/data-table';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { EmailDomainStatus } from '@prisma/client';
import { CheckCircle2Icon, ClockIcon, CopyIcon, RotateCcwIcon } from 'lucide-react';
import { DateTime } from 'luxon';
import { useMemo } from 'react';
import { Link, redirect } from 'react-router';
import { match } from 'ts-pattern';

import { formatDate } from '@documenso/lib/utils/format-date';
import { SettingsHeader } from '~/components/general/settings-header';
import type { Route } from './+types/email-domains.$id';

export function loader({ params }: Route.LoaderArgs) {
  const id = params.id;

  if (!id) {
    throw redirect('/admin/email-domains');
  }

  return { emailDomainId: id };
}

export default function AdminEmailDomainDetailPage({ loaderData }: Route.ComponentProps) {
  const { emailDomainId } = loaderData;

  const { toast } = useToast();

  const { data: emailDomain, isPending: isLoading, refetch } = trpc.admin.emailDomain.get.useQuery({ emailDomainId });

  const { mutate: reregisterDomain, isPending: isReregistering } = trpc.admin.emailDomain.reregister.useMutation({
    onSuccess: () => {
      toast({
        title: 'Domain re-registered',
        description:
          'The SES identity has been deleted and recreated with the same keys. DNS records remain unchanged.',
      });

      void refetch();
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to re-register email domain',
        variant: 'destructive',
      });
    },
  });

  const dnsRecords = useMemo(() => {
    if (!emailDomain) {
      return [];
    }

    return generateEmailDomainRecords(emailDomain.selector, emailDomain.publicKey);
  }, [emailDomain]);

  const emailColumns = useMemo(() => {
    return [
      {
        header: 'Email',
        accessorKey: 'email',
      },
      {
        header: 'Display Name',
        accessorKey: 'emailName',
      },
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
    ] satisfies Array<DataTableColumnDef<NonNullable<typeof emailDomain>['emails'][number]>>;
  }, []);

  const onCopyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);

    toast({
      title: 'Copied to clipboard',
    });
  };

  if (isLoading || !emailDomain) {
    return (
      <div>
        <SettingsHeader hideDivider title="Email Domain" subtitle="Loading..." />
      </div>
    );
  }

  const pendingDuration =
    emailDomain.status === EmailDomainStatus.PENDING
      ? DateTime.fromJSDate(new Date(emailDomain.createdAt)).toRelative()
      : null;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={emailDomain.domain}
        badge={match(emailDomain.status)
          .with(EmailDomainStatus.ACTIVE, () => (
            <Badge>
              <CheckCircle2Icon className="mr-2 h-4 w-4 text-green-500 dark:text-green-300" />
              Active
            </Badge>
          ))
          .with(EmailDomainStatus.PENDING, () => (
            <Badge variant="warning">
              <ClockIcon className="mr-2 h-4 w-4 text-yellow-500 dark:text-yellow-200" />
              Pending
            </Badge>
          ))
          .exhaustive()}
        subtitle={<>ID: {emailDomain.id}</>}
      />

      <div className="text-muted-foreground text-sm">
        <div>
          Organisation:{' '}
          <Link to={`/admin/organisations/${emailDomain.organisation.id}`} className="hover:underline">
            {emailDomain.organisation.name}
          </Link>
        </div>
        <div>Selector: {emailDomain.selector}</div>
        <div>Created: {formatDate(emailDomain.createdAt, DateTime.DATETIME_MED)}</div>
        <div>
          Last Verified:{' '}
          {emailDomain.lastVerifiedAt ? formatDate(emailDomain.lastVerifiedAt, DateTime.DATETIME_MED) : '-'}
        </div>
        {pendingDuration && (
          <div className="mt-1 text-yellow-600 dark:text-yellow-400">Pending since: {pendingDuration}</div>
        )}
      </div>

      <hr className="my-4" />

      <h3 className="font-semibold text-lg">Admin Actions</h3>

      <div className="mt-2 flex gap-x-4">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" loading={isReregistering}>
              <RotateCcwIcon className="mr-2 h-4 w-4" />
              Re-register
            </Button>
          </AlertDialogTrigger>

          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Re-register Email Domain</AlertDialogTitle>

              <AlertDialogDescription>
                This will delete the existing SES identity for <strong>{emailDomain.domain}</strong> and recreate it
                using the same DKIM keys. The user will not need to update their DNS records. The domain status will be
                reset to Pending.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>

              <AlertDialogAction onClick={() => reregisterDomain({ emailDomainId: emailDomain.id })}>
                Re-register
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <hr className="my-4" />

      <h3 className="font-semibold text-lg">DNS Records</h3>

      <div className="mt-4 space-y-4">
        {dnsRecords.map((record, index) => (
          <div key={index} className="rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <div className="font-medium text-sm">{record.type} Record</div>

              <Button variant="ghost" size="sm" onClick={() => void onCopyToClipboard(record.value)}>
                <CopyIcon className="mr-2 h-4 w-4" />
                Copy Value
              </Button>
            </div>

            <div className="mt-2 space-y-1 text-sm">
              <div>
                <span className="text-muted-foreground">Name: </span>
                <code className="rounded bg-muted px-1 py-0.5">{record.name}</code>
              </div>
              <div>
                <span className="text-muted-foreground">Value: </span>
                <code className="block break-all rounded bg-muted px-1 py-0.5">{record.value}</code>
              </div>
            </div>
          </div>
        ))}
      </div>

      <hr className="my-4" />

      <h3 className="font-semibold text-lg">Emails ({emailDomain.emails.length})</h3>

      <div className="mt-4">
        {emailDomain.emails.length > 0 ? (
          <DataTable
            columns={emailColumns}
            data={emailDomain.emails}
            perPage={emailDomain.emails.length}
            currentPage={1}
            totalPages={1}
            onPaginationChange={() => {}}
          />
        ) : (
          <p className="text-muted-foreground text-sm">No emails configured for this domain.</p>
        )}
      </div>
    </div>
  );
}
