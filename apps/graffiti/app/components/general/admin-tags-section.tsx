import { trpc } from '@graffiti/trpc/react';
import type {
  TGetAdminTagsRequest,
  TGetAdminTagsResponse,
} from '@graffiti/trpc/server/admin-router/tags/get-admin-tags.types';
import { Button } from '@graffiti/ui/primitives/button';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { Link } from '@void/react';
import { DateTime } from 'luxon';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { AdminTagCreateDialog } from '~/components/dialogs/admin-tag-create-dialog';
import { AdminTagDeleteDialog } from '~/components/dialogs/admin-tag-delete-dialog';
import { AdminTagUpdateDialog } from '~/components/dialogs/admin-tag-update-dialog';
import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';

export type AdminTagsSectionProps = {
  subject: TGetAdminTagsRequest;
  className?: string;
};

export const AdminTagsSection = ({ subject, className }: AdminTagsSectionProps) => {
  const { data: tags, isLoading, isLoadingError } = trpc.admin.tag.getMany.useQuery(subject);

  const isOrganisation = subject.type === 'organisation';

  return (
    <section className={className} aria-labelledby="admin-tags-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h3 id="admin-tags-heading" className="font-semibold text-lg leading-none tracking-tight">
            Admin tags
          </h3>
          <p className="mt-1.5 text-muted-foreground text-sm">
            {isOrganisation ? (
              <>Tags on this organisation. Only admins can see them.</>
            ) : (
              <>Tags on this user. Only admins can see them.</>
            )}
          </p>
        </div>

        <AdminTagCreateDialog subject={subject} defaultType="note" />
      </div>

      {isLoading ? (
        <Skeleton className="h-[88px] w-full rounded-lg" />
      ) : isLoadingError ? (
        <div className="rounded-lg border border-destructive/50 px-4 py-6 text-center text-destructive text-sm">
          We couldn't load the tags. Reload the page to try again.
        </div>
      ) : !tags || tags.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-6 text-center text-muted-foreground text-sm">
          {isOrganisation ? <>This organisation has no tags.</> : <>This user has no tags.</>}
        </div>
      ) : (
        <ul className="divide-y rounded-lg border">
          {tags.map((tag) => (
            <AdminTagListItem key={tag.id} tag={tag} />
          ))}
        </ul>
      )}
    </section>
  );
};

type AdminTagListItemProps = {
  tag: TGetAdminTagsResponse[number];
};

const formatRelative = (date: Date) => DateTime.fromJSDate(date).setLocale('en-US').toRelative();

const formatFull = (date: Date) => formatDate(date, { dateStyle: 'medium', timeStyle: 'short' });

const AdminTagListItem = ({ tag }: AdminTagListItemProps) => {
  const creatorEmail = tag.createdByUser?.email;
  const editedAt = formatRelative(tag.updatedAt);

  // Create writes both timestamps from one clock read on create, so any difference means an edit.
  const isEdited = tag.updatedAt.getTime() !== tag.createdAt.getTime();

  return (
    <li
      data-testid="admin-tag"
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <div className="min-w-0 space-y-1.5">
        <AdminTagTypeBadge type={tag.type} />

        <p className="whitespace-pre-wrap text-foreground text-sm [overflow-wrap:anywhere]">{tag.description}</p>

        <p className="text-muted-foreground text-xs">
          {tag.adminRule ? (
            <>
              Added by rule{' '}
              <Link
                href={`/admin/rules/${tag.adminRule.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {tag.adminRule.name}
              </Link>
            </>
          ) : creatorEmail ? (
            <>Added by {creatorEmail}</>
          ) : (
            <>Added by a deleted user or rule</>
          )}
          {' · '}
          <time dateTime={tag.createdAt.toISOString()} title={formatFull(tag.createdAt)}>
            {formatRelative(tag.createdAt)}
          </time>
          {isEdited && (
            <>
              {' · '}
              <time dateTime={tag.updatedAt.toISOString()} title={formatFull(tag.updatedAt)}>
                Edited {editedAt}
              </time>
            </>
          )}
        </p>
      </div>

      <div className="flex shrink-0 gap-2">
        <AdminTagUpdateDialog
          tag={tag}
          trigger={
            <Button variant="outline" size="sm">
              Edit
            </Button>
          }
        />

        <AdminTagDeleteDialog
          tag={tag}
          trigger={
            <Button variant="outline" size="sm">
              Remove
            </Button>
          }
        />
      </div>
    </li>
  );
};
