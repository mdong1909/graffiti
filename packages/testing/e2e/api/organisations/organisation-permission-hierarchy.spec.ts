import { OrganisationGroupType } from '@graffiti/db/enums';
import type { OrganisationMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import {
  organisationGroupMembers,
  organisationGroups,
  organisationMemberInvites,
  organisationMembers,
} from '@graffiti/db/schema';
import { seedOrganisationMembers } from '@graffiti/db/seed/organisations';
import { seedUser } from '@graffiti/db/seed/users';
import { generateDatabaseId, nanoid } from '@graffiti/lib/universal/id';
import { and, eq } from 'drizzle-orm';
import { expect, test } from '../../fixtures/test';
import type { Page } from '../../fixtures/test';

import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { apiSignin } from '../../fixtures/authentication';
import { callFate } from '../../fixtures/fate';

/**
 * Calls a fate mutation directly using the cookies of whoever is currently
 * signed in on the page context. This deliberately bypasses the UI: the
 * authorisation checks under test live on the server, and the UI may simply
 * hide a button rather than reject the request, which would mask a backend gap.
 */
const fateMutation = async (page: Page, mutation: string, input: Record<string, unknown>) =>
  await callFate(page, {
    kind: 'mutation',
    name: mutation,
    input,
    select: ['id'],
  });

const getOrganisationMember = async (userId: number, organisationId: string) => {
  const member = await db.query.organisationMembers.findFirst({
    where: and(eq(organisationMembers.userId, userId), eq(organisationMembers.organisationId, organisationId)),
  });

  if (!member) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation member not found' });
  }

  return member;
};

const createCustomGroup = async (organisationId: string, organisationRole: OrganisationMemberRole) => {
  const [group] = await db
    .insert(organisationGroups)
    .values({
      id: generateDatabaseId('org_group'),
      organisationId,
      name: `custom-${organisationRole}-${nanoid()}`,
      type: OrganisationGroupType.CUSTOM,
      organisationRole,
    })
    .returning();

  return group;
};

const createPendingInvite = async (organisationId: string, organisationRole: OrganisationMemberRole) => {
  const [invite] = await db
    .insert(organisationMemberInvites)
    .values({
      id: generateDatabaseId('member_invite'),
      email: `invite-${nanoid()}@test.graffiti.test`,
      token: nanoid(32),
      organisationId,
      organisationRole,
    })
    .returning();

  return invite;
};

test.describe('[ORGANISATION_PERMISSION_HIERARCHY]: member deletion', () => {
  test('a manager cannot delete an admin via member.delete', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser, adminUser] = await seedOrganisationMembers({
      members: [
        { name: 'Manager', organisationRole: 'MANAGER' },
        { name: 'Admin', organisationRole: 'ADMIN' },
      ],
      organisationId: organisation.id,
    });

    const adminMember = await getOrganisationMember(adminUser.id, organisation.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationMember.delete', {
      organisationId: organisation.id,
      organisationMemberId: adminMember.id,
    });

    expect(res.ok).toBe(false);

    // The admin must still be a member of the organisation.
    const stillExists = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, adminMember.id),
    });

    expect(stillExists).toBeDefined();
  });

  test('a manager cannot delete an admin via member.deleteMany', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser, adminUser] = await seedOrganisationMembers({
      members: [
        { name: 'Manager', organisationRole: 'MANAGER' },
        { name: 'Admin', organisationRole: 'ADMIN' },
      ],
      organisationId: organisation.id,
    });

    const adminMember = await getOrganisationMember(adminUser.id, organisation.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationMember.deleteMany', {
      organisationId: organisation.id,
      organisationMemberIds: [adminMember.id],
    });

    expect(res.ok).toBe(false);

    const stillExists = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, adminMember.id),
    });

    expect(stillExists).toBeDefined();
  });

  test('a manager cannot delete the organisation owner', async ({ page }) => {
    const { user: ownerUser, organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser] = await seedOrganisationMembers({
      members: [{ name: 'Manager', organisationRole: 'MANAGER' }],
      organisationId: organisation.id,
    });

    const ownerMember = await getOrganisationMember(ownerUser.id, organisation.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationMember.deleteMany', {
      organisationId: organisation.id,
      organisationMemberIds: [ownerMember.id],
    });

    expect(res.ok).toBe(false);

    const stillExists = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, ownerMember.id),
    });

    expect(stillExists).toBeDefined();
  });

  test('an admin cannot delete the organisation owner', async ({ page }) => {
    const { user: ownerUser, organisation } = await seedUser({ isPersonalOrganisation: false });

    const [adminUser] = await seedOrganisationMembers({
      members: [{ name: 'Admin', organisationRole: 'ADMIN' }],
      organisationId: organisation.id,
    });

    const ownerMember = await getOrganisationMember(ownerUser.id, organisation.id);

    await apiSignin({ page, email: adminUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationMember.deleteMany', {
      organisationId: organisation.id,
      organisationMemberIds: [ownerMember.id],
    });

    expect(res.ok).toBe(false);

    const stillExists = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, ownerMember.id),
    });

    expect(stillExists).toBeDefined();
  });

  test('a manager can still delete a regular member (positive control)', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser, memberUser] = await seedOrganisationMembers({
      members: [
        { name: 'Manager', organisationRole: 'MANAGER' },
        { name: 'Member', organisationRole: 'MEMBER' },
      ],
      organisationId: organisation.id,
    });

    const member = await getOrganisationMember(memberUser.id, organisation.id);

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationMember.deleteMany', {
      organisationId: organisation.id,
      organisationMemberIds: [member.id],
    });

    expect(res.ok).toBe(true);

    const deleted = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, member.id),
    });

    expect(deleted).toBeUndefined();
  });
});

test.describe('[ORGANISATION_PERMISSION_HIERARCHY]: group deletion', () => {
  test('a manager cannot delete an admin-role group', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser] = await seedOrganisationMembers({
      members: [{ name: 'Manager', organisationRole: 'MANAGER' }],
      organisationId: organisation.id,
    });

    const adminGroup = await createCustomGroup(organisation.id, 'ADMIN');

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationGroup.delete', {
      organisationId: organisation.id,
      groupId: adminGroup.id,
    });

    expect(res.ok).toBe(false);

    const stillExists = await db.query.organisationGroups.findFirst({
      where: eq(organisationGroups.id, adminGroup.id),
    });

    expect(stillExists).toBeDefined();
  });

  test('a manager can delete a member-role group (positive control)', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser] = await seedOrganisationMembers({
      members: [{ name: 'Manager', organisationRole: 'MANAGER' }],
      organisationId: organisation.id,
    });

    const memberGroup = await createCustomGroup(organisation.id, 'MEMBER');

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationGroup.delete', {
      organisationId: organisation.id,
      groupId: memberGroup.id,
    });

    expect(res.ok).toBe(true);

    const deleted = await db.query.organisationGroups.findFirst({
      where: eq(organisationGroups.id, memberGroup.id),
    });

    expect(deleted).toBeUndefined();
  });
});

test.describe('[ORGANISATION_PERMISSION_HIERARCHY]: invite resend', () => {
  test('a manager cannot resend an admin-role invite', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser] = await seedOrganisationMembers({
      members: [{ name: 'Manager', organisationRole: 'MANAGER' }],
      organisationId: organisation.id,
    });

    const adminInvite = await createPendingInvite(organisation.id, 'ADMIN');

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationInvite.resend', {
      organisationId: organisation.id,
      invitationId: adminInvite.id,
    });

    expect(res.ok).toBe(false);
  });

  test('a manager can resend a member-role invite (positive control)', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [managerUser] = await seedOrganisationMembers({
      members: [{ name: 'Manager', organisationRole: 'MANAGER' }],
      organisationId: organisation.id,
    });

    const memberInvite = await createPendingInvite(organisation.id, 'MEMBER');

    await apiSignin({ page, email: managerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationInvite.resend', {
      organisationId: organisation.id,
      invitationId: memberInvite.id,
    });

    expect(res.ok).toBe(true);
  });
});

test.describe('[ORGANISATION_PERMISSION_HIERARCHY]: leaving an organisation', () => {
  test('the owner cannot leave without transferring ownership first', async ({ page }) => {
    const { user: ownerUser, organisation } = await seedUser({ isPersonalOrganisation: false });

    const ownerMember = await getOrganisationMember(ownerUser.id, organisation.id);

    await apiSignin({ page, email: ownerUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisation.leave', {
      organisationId: organisation.id,
    });

    expect(res.ok).toBe(false);

    const stillExists = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, ownerMember.id),
    });

    expect(stillExists).toBeDefined();
  });

  test('a non-owner member can still leave (positive control)', async ({ page }) => {
    const { organisation } = await seedUser({ isPersonalOrganisation: false });

    const [memberUser] = await seedOrganisationMembers({
      members: [{ name: 'Member', organisationRole: 'MEMBER' }],
      organisationId: organisation.id,
    });

    const member = await getOrganisationMember(memberUser.id, organisation.id);

    await apiSignin({ page, email: memberUser.email, redirectPath: null });

    const res = await fateMutation(page, 'organisation.leave', {
      organisationId: organisation.id,
    });

    expect(res.ok).toBe(true);

    const deleted = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, member.id),
    });

    expect(deleted).toBeUndefined();
  });
});

test.describe('[ORGANISATION_PERMISSION_HIERARCHY]: group membership scoping', () => {
  test('cannot add a member from another organisation to a group', async ({ page }) => {
    // Organisation A, where the actor is the owner/admin.
    const { user: actor, organisation: organisationA } = await seedUser({
      isPersonalOrganisation: false,
    });

    // A separate organisation B with a member the actor has no authority over.
    const { organisation: organisationB } = await seedUser({ isPersonalOrganisation: false });
    const [foreignUser] = await seedOrganisationMembers({
      members: [{ name: 'Foreign', organisationRole: 'MEMBER' }],
      organisationId: organisationB.id,
    });

    const foreignMember = await getOrganisationMember(foreignUser.id, organisationB.id);

    // A custom group the actor legitimately controls in organisation A.
    const groupA = await createCustomGroup(organisationA.id, 'MEMBER');

    await apiSignin({ page, email: actor.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationGroup.update', {
      id: groupA.id,
      memberIds: [foreignMember.id],
    });

    expect(res.ok).toBe(false);

    const injectedMembership = await db.query.organisationGroupMembers.findFirst({
      where: and(
        eq(organisationGroupMembers.groupId, groupA.id),
        eq(organisationGroupMembers.organisationMemberId, foreignMember.id),
      ),
    });

    expect(injectedMembership).toBeUndefined();
  });

  test('can add a member from the same organisation to a group (positive control)', async ({ page }) => {
    const { user: actor, organisation } = await seedUser({ isPersonalOrganisation: false });

    const [memberUser] = await seedOrganisationMembers({
      members: [{ name: 'Member', organisationRole: 'MEMBER' }],
      organisationId: organisation.id,
    });

    const member = await getOrganisationMember(memberUser.id, organisation.id);

    const group = await createCustomGroup(organisation.id, 'MEMBER');

    await apiSignin({ page, email: actor.email, redirectPath: null });

    const res = await fateMutation(page, 'organisationGroup.update', {
      id: group.id,
      memberIds: [member.id],
    });

    expect(res.ok).toBe(true);

    const membership = await db.query.organisationGroupMembers.findFirst({
      where: and(
        eq(organisationGroupMembers.groupId, group.id),
        eq(organisationGroupMembers.organisationMemberId, member.id),
      ),
    });

    expect(membership).toBeDefined();
  });
});
