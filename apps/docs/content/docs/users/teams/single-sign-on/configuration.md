---
title: Configuration
description: Configure Single Sign-On for your team using any OpenID Connect (OIDC) identity provider.
---

# Configuration

Configure Single Sign-On for your team using any OpenID Connect (OIDC) identity provider.

::: warning
SSO is only available on the Enterprise plan.
:::

## Supported Providers

Documenso supports any identity provider that implements the OpenID Connect (OIDC) protocol. Common providers include:

- Microsoft Entra ID (formerly Azure AD)
- Google Workspace
- Okta
- Auth0
- OneLogin
- JumpCloud

## Setting Up SSO

::: info
You must be a team admin or manager to configure SSO.
:::

<div class="steps">

<div class="step">

### Access SSO settings

1. Navigate to your team settings
2. Select **Single Sign-On** from the sidebar

</div>

<div class="step">

### Get your redirect URI

At the top of the SSO settings page, you'll find the **Redirect URI** and **Required Scopes**. Copy these values - you'll need them when configuring your identity provider.

</div>

<div class="step">

### Configure your identity provider

In your identity provider's admin console, create a new OIDC application with:

- **Redirect URI**: The value from the Documenso SSO settings page
- **Scopes**: `openid`, `email`, `profile`

After creating the application, note down:

- Client ID
- Client Secret
- OpenID Connect discovery URL (also called "well-known" URL)

</div>

<div class="step">

### Enter SSO configuration

Back in Documenso, enter the following:

- **Issuer URL**: Your provider's OpenID Connect discovery endpoint
- **Client ID**: The application client ID from your provider
- **Client Secret**: The application secret from your provider

</div>

<div class="step">

### Set allowed domains and default role

Configure which email domains can authenticate and what role new users receive (see sections below).

</div>

<div class="step">

### Enable SSO

Toggle **Enable SSO portal** and click **Update** to activate SSO for your team.

</div>

</div>

## SSO Configuration Settings

### Issuer URL

The OpenID Connect discovery endpoint for your identity provider.

| Provider           | Issuer URL Format                                                                     |
| ------------------ | ------------------------------------------------------------------------------------- |
| Google Workspace   | `https://accounts.google.com/.well-known/openid-configuration`                        |
| Microsoft Entra ID | `https://login.microsoftonline.com/{tenant-id}/v2.0/.well-known/openid-configuration` |
| Okta               | `https://{your-domain}.okta.com/.well-known/openid-configuration`                     |
| Auth0              | `https://{your-domain}.auth0.com/.well-known/openid-configuration`                    |

### Client Credentials

- **Client ID**: The unique identifier for your OIDC application
- **Client Secret**: The secret key used to authenticate your application

::: warning
Store your client secret securely. If compromised, regenerate it immediately in your identity
provider.
:::

### Default Team Role

The team role assigned to users when they first sign in through SSO. You can change individual roles after they've joined.

**Member**

Can access team documents shared with all members.

**Manager**

Can manage team members and team settings.

**Admin**

Full access to the team, including billing and deleting the team.

### Allowed Email Domains

Restrict which email domains can authenticate through your SSO portal. Enter domains separated by spaces:

```
example.com subsidiary.example.com
```

Leave empty to allow any domain authenticated by your identity provider.

::: warning
Without domain restrictions, anyone who can authenticate with your identity provider can join your
team.
:::

### Allow Personal Teams

Controls whether users signing in via SSO for the first time also receive their own personal team in addition to joining your team.

- **Enabled**: New SSO users get a personal team where they can create and manage their own documents independently.
- **Disabled**: New SSO users only join your team and do not receive a personal team. This is the default.

## User Provisioning

When a user signs in through your SSO portal for the first time:

<div class="steps">

<div class="step">

### Verify identity

Documenso verifies their identity with your provider.

</div>

<div class="step">

### Create or link account

A new account is created, or linked if the email already exists.

</div>

<div class="step">

### Add to team

The user is added to your team as a member with the default team role.

</div>

<div class="step">

### Grant access

They can immediately access the team's documents.

</div>

</div>

Users provisioned through SSO:

- Cannot change their email address
- Cannot set a Documenso password (they must use SSO)
- Are removed from SSO access if removed from your identity provider

## Signing In with SSO

Once SSO is enabled, your team's SSO portal URL is displayed at the top of the SSO settings page. It has the form `https://app.documenso.com/t/your-team-url/signin`. Share this URL with your members so they can sign in through your identity provider.

::: info
SSO-only enforcement is not currently available. Users who have an existing Documenso account with a password can still sign in with their original method in addition to SSO.
:::

## Troubleshooting

::: details Invalid issuer URL
- Verify the URL is correct and publicly accessible

- Ensure the URL points to an OpenID Connect discovery document

- Check that the URL includes the full path (usually ending in `/.well-known/openid-configuration`)
:::

::: details Client authentication failed
- Verify the client ID and secret match your identity provider exactly

- Check that the OIDC application hasn't been deleted or disabled.

- Regenerate the client secret if you suspect it's incorrect.
:::

::: details Redirect URI mismatch
- Copy the redirect URI exactly from Documenso's SSO settings

- Check for trailing slashes. They must match exactly.

- Ensure you're using HTTPS.
:::

::: details User not provisioned
- Verify the user's email domain is in the allowed domains list

- Check that the user exists in your identity provider

- Ensure the user's account in your identity provider has an email address
:::

::: details User already exists
If a user already has a Documenso account with the same email, their existing account will be linked to your team and they can sign in through your SSO portal going forward.
:::

## Testing Your SSO Portal

After configuring SSO, verify it works correctly:

<div class="steps">

<div class="step">

### Open portal

Navigate to your portal URL (found at the top of the team's SSO settings page).

</div>

<div class="step">

### Sign in

Sign in with a test account from your configured domain.

</div>

<div class="step">

### Verify provisioning

Verify the user is added to the team with the correct team role.

</div>

</div>

### Custom Subdomain

To reduce friction for your users, create a custom subdomain that redirects to your SSO portal link. For example, `documenso.your-company.com` can redirect to the portal URL shown in your SSO settings.

---

## See Also

- [Manage Members](/docs/users/teams/members) - Configure team member roles and permissions
- [Create a Team](/docs/users/teams/create-team) - Set up additional teams
