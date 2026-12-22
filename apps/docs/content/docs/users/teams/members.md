---
title: Team Members
description: Invite and remove team members, change their roles, and transfer team ownership.
---

# Team Members

Invite and remove team members, change their roles, and transfer team ownership.

## Team Roles

Every team member has one of three roles. The person who created the team is also its **owner**.

| Role        | Manage Settings and SSO | Manage Members | Billing | Delete Team |
| ----------- | ----------------------- | -------------- | ------- | ----------- |
| **Owner**   | Yes                     | Yes            | Yes     | Yes         |
| **Admin**   | Yes                     | Yes            | Yes     | Yes         |
| **Manager** | Yes                     | Yes            | No      | No          |
| **Member**  | No                      | No             | No      | No          |

Members can access team documents and templates shared with everyone in the team. See [Document Visibility](#document-visibility).

### Role hierarchy

Higher roles can manage users at or below their level:

- Admins can invite, update, or remove **Admins**, **Managers**, and **Members**
- Managers can invite, update, or remove **Managers** and **Members**
- Members cannot manage other team members

## Inviting Members

People join a team by accepting an invitation, or by signing in through the team's [SSO portal](/docs/users/teams/single-sign-on/).

<div class="steps">

<div class="step">

Go to **Team Settings > Members** and click **Invite members**.

</div>

<div class="step">

Enter each person's email address and choose their team role.

</div>

<div class="step">

Click **Invite**. Each person receives an email with a link to join the team.

</div>

</div>

Pending invitations are listed on the same page. From there you can resend an invitation or delete it before it is accepted.

### Bulk invite via CSV

You can invite multiple members at once by uploading a CSV file. The CSV should have the following structure:

| Email address       | Role    |
| ------------------- | ------- |
| admin@example.com   | Admin   |
| manager@example.com | Manager |
| member@example.com  | Member  |

## Accepting Invitations

When someone invites you to a team:

<div class="steps">

<div class="step">

Check your email for the invitation and click the link.

</div>

<div class="step">

Sign in or create a Documenso account.

</div>

<div class="step">

Accept the invitation. You join the team with the role you were invited with.

</div>

</div>

If you do not want to join, use the decline link in the same email.

## Changing Member Roles

<div class="steps">

<div class="step">

Go to **Team Settings > Members** and find the member in the list.

</div>

<div class="step">

Click the actions menu (three dots) and select **Update role**.

</div>

<div class="step">

Choose the new role and click **Update**.

</div>

</div>

::: warning
You can only change roles for members at or below your own role level. For example, managers
cannot change an admin's role.
:::

## Removing Members

<div class="steps">

<div class="step">

Go to **Team Settings > Members** and find the member in the list.

</div>

<div class="step">

Click the actions menu (three dots) and select **Remove from team**.

</div>

<div class="step">

Confirm the removal.

</div>

</div>

The removed person loses access to the team's documents and templates straight away. Invite them again to add them back.

::: info
The team owner cannot be removed.
:::

## Leaving a Team

Go to **Settings > Teams**, find the team, and click **Leave**. The team owner cannot leave their own team; transfer ownership first.

## Transferring Team Ownership

Team ownership cannot be transferred from the team settings. Only a Documenso instance administrator can transfer ownership through the admin panel.

If you are using Documenso Cloud, contact support to request an ownership transfer. If you are self-hosting, an instance administrator can follow the steps below.

The target user must already be a member of the team.

<div class="steps">

<div class="step">

Navigate to **Admin > Teams** and select the team.

</div>

<div class="step">

In the **Team Members** table, find the target member and click **Update role**.

</div>

<div class="step">

Select **Owner** from the role dropdown and click **Update**.

</div>

</div>

After the transfer:

- The new owner is promoted to Admin if they previously held a lower role (Manager or Member).
- The previous owner keeps their Admin role and remains a member of the team.
- Only one user can be the owner at a time.

::: warning
The current owner cannot be demoted below Admin. Transfer ownership to another member first.
:::

## Member Limits

Member limits depend on the team's plan. The Teams plan includes 5 members, with additional members charged per seat.

| Plan           | Included Members | Additional Members |
| -------------- | ---------------- | ------------------ |
| **Platform**   | Unlimited        | N/A                |
| **Teams**      | 5                | Per-seat pricing   |
| **Enterprise** | Custom           | Per agreement      |

When you invite new members on a seat-based plan, the team's billing adjusts automatically. Check the team's [billing](/docs/users/teams/billing) settings to see your current member count and limits.

## Document Visibility

Team documents have visibility settings that control which roles can access them:

| Visibility            | Who can see         |
| --------------------- | ------------------- |
| **Admin only**        | Only team admins    |
| **Manager and above** | Admins and managers |
| **Everyone**          | All team members    |

Admins can set default visibility for new documents in the team's [document preferences](/docs/users/teams/preferences/document).

---

## See Also

- [Single Sign-On](/docs/users/teams/single-sign-on/) - Add members through your identity provider
- [Create a Team](/docs/users/teams/create-team) - Set up additional teams
