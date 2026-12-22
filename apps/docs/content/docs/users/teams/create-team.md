---
title: Create a Team
description: Set up a new team to collaborate on documents, templates, and settings.
---

# Create a Team

Set up a new team to collaborate on documents, templates, and settings.

## Prerequisites

- A Documenso account. Any signed-in user can create a team.

## Limitations

| Field         | Constraint                                                                                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Team name** | 3-30 characters                                                                                                                                                            |
| **Team URL**  | 3-30 characters; lowercase letters, numbers, dashes, and underscores only.<br />Cannot start or end with dashes or underscores.<br />No consecutive dashes or underscores. |

## Create a Team

<div class="steps">

<div class="step">

### Open the create team dialog

- Go to **Settings > Teams**
- Click **Create team**

</div>

<div class="step">

### Enter team details

Fill in the required information:

- **Team Name**: A display name for your team (3-30 characters)
- **Team URL**: A unique identifier used in URLs like `app.documenso.com/t/your-team-url`

The Team URL is automatically generated from your team name, but you can customize it.

</div>

<div class="step">

### Create the team

Click **Create Team** to finish. You become the team's owner with the Admin role, and you'll be taken to your new team's workspace.

New teams start on the free plan. See [Billing](/docs/users/teams/billing) to change it.

</div>

</div>

## Team Settings

After creating a team, you can configure additional settings from **Team Settings**:

**General**

| Setting         | Description                                                               |
| --------------- | ------------------------------------------------------------------------- |
| **Team Name**   | Update the display name.                                                  |
| **Team URL**    | Change the URL identifier (this changes all team links).                  |
| **Team Avatar** | Upload an image to identify your team.                                    |
| **Team Email**  | Add an email address for your team (see [Team Email](#team-email) below). |

**Branding**

Customize how your team's documents appear to recipients:

| Setting                    | Description                                                                |
| -------------------------- | -------------------------------------------------------------------------- |
| **Enable Custom Branding** | Turn branding on or off.                                                   |
| **Branding Logo**          | Upload your logo (max 5MB, JPG, PNG, or WebP) to display on signing pages. |
| **Brand Website**          | Link your logo to your website.                                            |
| **Brand Details**          | Additional information shown at the bottom of emails.                      |

**Other**

| Setting                  | Description                                 |
| ------------------------ | ------------------------------------------- |
| **Document Preferences** | Default settings for new documents.         |
| **Email Preferences**    | Customize email notifications.              |
| **Public Profile**       | Configure your team's public presence.      |
| **API Tokens**           | Generate tokens for API access.             |
| **Webhooks**             | Set up integrations with external services. |

![Document visibility settings in team preferences](/teams/document-visibility-settings.webp)

## Team Email

Adding a team email address enables several capabilities:

| Capability              | Description                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| **Team Inbox**          | View signing requests sent to this email address.                                                |
| **Send on behalf**      | Documents sent from the team appear to come from the team email rather than your personal email. |
| **Track documents**     | See documents sent from this email in the team's document list.                                  |
| **Consistent branding** | Recipients see the team identity rather than individual sender details.                          |

To configure a team email:

<div class="steps">

<div class="step">

Go to **Team Settings** > **General**.

</div>

<div class="step">

Enter the email address in the **Team Email** field.

</div>

<div class="step">

Click **Update** to save.

</div>

</div>

::: info
The team email is used as the sender identity for documents sent from the team. Recipients will
see this email address in signing notifications.
:::

---

## See Also

- [Manage Members](/docs/users/teams/members) - Invite team members and configure their roles
- [Create Templates](/docs/users/templates/create) - Set up reusable document templates for your team
- [Single Sign-On](/docs/users/teams/single-sign-on/) - Configure SSO for your team
