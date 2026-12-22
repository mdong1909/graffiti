import { useIsMounted } from '@graffiti/lib/client-only/hooks/use-is-mounted';
import type { TAdminTagSubject } from '@graffiti/lib/types/admin/tags';
import { Button } from '@graffiti/ui/primitives/button';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import { Group, Stack, Text, Title } from '@mantine/core';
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
} from '~/client/admin/tags-views';
import { AdminTagCreateDialog } from '~/components/dialogs/admin-tag-create-dialog';
import { AdminTagDeleteDialog } from '~/components/dialogs/admin-tag-delete-dialog';
import { AdminTagUpdateDialog } from '~/components/dialogs/admin-tag-update-dialog';
import { AdminTagTypeBadge } from '~/components/general/admin-tag-type-badge';

import classes from './admin-tags-section.module.css';

export type AdminTagsSectionProps = {
  subject: TAdminTagSubject;
  className?: string;
};

/**
 * The tags on a user or a team. They load in the browser, after the page around them, as a section of
 * that page.
 */
export const AdminTagsSection = ({ subject, className }: AdminTagsSectionProps) => {
  const isMounted = useIsMounted();
  const refetch = useRefetch(adminSubjectTagsRequest(subject));

  const reloadTags = async () => {
    await refetch();
  };

  const isTeam = subject.type === 'team';

  return (
    <section className={className} aria-labelledby="admin-tags-heading">
      <Group justify="space-between" gap="md" wrap="nowrap" className={classes.header}>
        <div>
          <Title id="admin-tags-heading" order={3} size="h4">
            Admin tags
          </Title>
          <Text mt={6} size="sm" c="dimmed">
            {isTeam ? (
              <>Tags on this team. Only admins can see them.</>
            ) : (
              <>Tags on this user. Only admins can see them.</>
            )}
          </Text>
        </div>

        <AdminTagCreateDialog subject={subject} onCreated={reloadTags} defaultType="note" />
      </Group>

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

const AdminTagsSkeleton = () => <Skeleton className={classes.skeleton} />;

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
      <div className={classes.empty}>
        {subject.type === 'team' ? <>This team has no tags.</> : <>This user has no tags.</>}
      </div>
    );
  }

  return (
    <ul className={classes.list}>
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
    teamId: number | null;
    createdByUserEmail: string | null;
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
    <li data-testid="admin-tag" className={classes.item}>
      <Stack gap={6} className={classes.details}>
        <AdminTagTypeBadge type={tag.type} />

        <Text size="sm" className={classes.description}>
          {tag.description}
        </Text>

        <Text size="xs" c="dimmed">
          {creatorEmail ? <>Added by {creatorEmail}</> : <>Added by a deleted user</>}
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
        </Text>
      </Stack>

      <Group gap="xs" wrap="nowrap" className={classes.actions}>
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
      </Group>
    </li>
  );
};
