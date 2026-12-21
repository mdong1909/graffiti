import { useIsMounted } from '@graffiti/lib/client-only/hooks/use-is-mounted';
import type { TAdminTagSubject } from '@graffiti/lib/types/admin/tags';
import { Button } from '@graffiti/ui/primitives/button';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { Link } from '@void/react';
import { DateTime } from 'luxon';
import { Suspense } from 'react';
import { useListView, useRefetch, useRequest, useView, useViews } from 'react-fate';

import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import { formatDate } from '@graffiti/lib/utils/format-date';
import {
  AdminSubjectTagsView,
  AdminTagListView,
  AdminTagView,
  adminSubjectTagsRequest,
} from '~/client/admin/rules-views';
import { AdminTagCreateDialog } from '~/components/dialogs/admin-tag-create-dialog';
import { AdminTagDeleteDialog } from '~/components/dialogs/admin-tag-delete-dialog';
import { AdminTagUpdateDialog } from '~/components/dialogs/admin-tag-update-dialog';
import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';

export type AdminTagsSectionProps = {
  subject: TAdminTagSubject;
  className?: string;
};

/**
 * The tags on a user or an organisation. They load in the browser, after the page around them, as a section of
 * that page.
 */
export const AdminTagsSection = ({ subject, className }: AdminTagsSectionProps) => {
  const isMounted = useIsMounted();
  const refetch = useRefetch(adminSubjectTagsRequest(subject));

  const reloadTags = async () => {
    await refetch();
  };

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

        <AdminTagCreateDialog subject={subject} onCreated={reloadTags} defaultType="note" />
      </div>

      {isMounted ? (
        <Suspense fallback={<AdminTagsSkeleton />}>
          <AdminTagList subject={subject} />
        </Suspense>
      ) : (
        <AdminTagsSkeleton />
      )}
    </section>
  );
};

const AdminTagsSkeleton = () => <Skeleton className="h-[88px] w-full rounded-lg" />;

const AdminTagList = ({ subject }: { subject: TAdminTagSubject }) => {
  const request = adminSubjectTagsRequest(subject);

  const { adminSubjectTags: subjectTagsRef } = useRequest(request);
  const refetch = useRefetch(request);

  const reloadTags = async () => {
    await refetch();
  };

  const subjectTags = useView(AdminSubjectTagsView, subjectTagsRef);
  const [items = []] = useListView(AdminTagListView, subjectTags?.tags);
  const tags = useViews(
    AdminTagView,
    items.map(({ node }) => node),
  );

  if (tags.length === 0) {
    return (
      <div className="rounded-lg border border-dashed px-4 py-6 text-center text-muted-foreground text-sm">
        {subject.type === 'organisation' ? <>This organisation has no tags.</> : <>This user has no tags.</>}
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {tags.map((tag) => (
        <AdminTagListItem key={tag.id} tag={tag} onDeleted={reloadTags} />
      ))}
    </ul>
  );
};

type AdminTagListItemProps = {
  tag: {
    id: string;
    type: TAdminTagType;
    description: string;
    organisationId: string | null;
    createdByUserEmail: string | null;
    adminRuleId: string | null;
    adminRuleName: string | null;
    createdAt: string;
    updatedAt: string;
  };
  onDeleted: () => Promise<void>;
};

const formatRelative = (date: string) => DateTime.fromISO(date).setLocale('en-US').toRelative();

const formatFull = (date: string) => formatDate(date, { dateStyle: 'medium', timeStyle: 'short' });

const AdminTagListItem = ({ tag, onDeleted }: AdminTagListItemProps) => {
  const creatorEmail = tag.createdByUserEmail;
  const editedAt = formatRelative(tag.updatedAt);

  // Create writes both timestamps from one clock read on create, so any difference means an edit.
  const isEdited = tag.updatedAt !== tag.createdAt;

  return (
    <li
      data-testid="admin-tag"
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <div className="min-w-0 space-y-1.5">
        <AdminTagTypeBadge type={tag.type} />

        <p className="whitespace-pre-wrap text-foreground text-sm [overflow-wrap:anywhere]">{tag.description}</p>

        <p className="text-muted-foreground text-xs">
          {tag.adminRuleId ? (
            <>
              Added by rule{' '}
              <Link href={`/admin/rules/${tag.adminRuleId}`} className="font-medium underline-offset-4 hover:underline">
                {tag.adminRuleName}
              </Link>
            </>
          ) : creatorEmail ? (
            <>Added by {creatorEmail}</>
          ) : (
            <>Added by a deleted user or rule</>
          )}
          {' · '}
          <time dateTime={tag.createdAt} title={formatFull(tag.createdAt)}>
            {formatRelative(tag.createdAt)}
          </time>
          {isEdited && (
            <>
              {' · '}
              <time dateTime={tag.updatedAt} title={formatFull(tag.updatedAt)}>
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
          onDeleted={onDeleted}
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
