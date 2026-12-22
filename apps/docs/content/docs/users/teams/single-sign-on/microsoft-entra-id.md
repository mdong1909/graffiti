---
title: Microsoft Entra ID
description: Learn how to configure Microsoft Entra ID (Azure AD) for your team's SSO portal.
---

# Microsoft Entra ID

Learn how to configure Microsoft Entra ID (Azure AD) for your team's SSO portal.

::: warning
SSO is only available on the Enterprise plan.
:::

## Overview

Microsoft Entra ID (formerly Azure Active Directory) is a popular identity provider for enterprise SSO. This guide will walk you through creating an app registration and configuring it for use with your Documenso SSO portal.

## Prerequisites

- Access to Microsoft Entra ID (Azure AD) admin center
- The Admin or Manager role in your Documenso team

::: warning
Each user in your Azure AD will need an email associated with it.
:::

## Creating an App Registration

<div class="steps">

<div class="step">

### Access Azure portal

- Navigate to the Azure Portal
- Sign in with your Microsoft Entra ID administrator account
- Search for "Azure Active Directory" or "Microsoft Entra ID" in the search bar
- Click on "Microsoft Entra ID" from the results

</div>

<div class="step">

### Create app registration

- In the left sidebar, click on "App registrations"
- Click the "New registration" button

</div>

<div class="step">

### Configure app registration

Fill in the registration form with the following details:

- **Name**: Your preferred name (e.g. `Documenso SSO Portal`)
- **Supported account types**: Choose based on your needs
- **Redirect URI (Web)**: Found in the Documenso SSO portal settings page

Click "Register" to create the app registration.

</div>

<div class="step">

### Get client ID

After registration, you'll be taken to the app's overview page. The **Application (client) ID** is displayed prominently - this is your Client ID for Documenso.

</div>

<div class="step">

### Create client secret

- In the left sidebar, click on "Certificates & secrets"
- Click "New client secret"
- Add a description (e.g., "Documenso SSO Secret")
- Choose an expiration period (recommended 12-24 months)
- Click "Add"

::: info
Copy the **Secret value**, not the **Secret ID**. You won't be able to access it again after you
leave the page.
:::

</div>

</div>

## Getting Your OpenID Configuration URL

<div class="steps">

<div class="step">

### Open Microsoft Entra ID

In the Azure portal, go to **Microsoft Entra ID**.

</div>

<div class="step">

### Go to overview

Click **Overview** in the left sidebar.

</div>

<div class="step">

### Open endpoints

Click **Endpoints** in the horizontal tab.

</div>

<div class="step">

### Copy the URL

Copy the **OpenID Connect metadata document** value.

</div>

</div>

## Configure Documenso SSO Portal

Now you have all the information needed to configure your Documenso SSO portal:

| Field             | Value                                                               |
| ----------------- | ------------------------------------------------------------------- |
| **Issuer URL**    | The "OpenID Connect metadata document" value from the previous step |
| **Client ID**     | The Application (client) ID from your app registration              |
| **Client Secret** | The secret value you copied during creation                         |

## See Also

- [Single Sign-On](/docs/users/teams/single-sign-on/) - General SSO configuration guide
- [OAuth Providers (Self-Hosting)](/docs/self-hosting/configuration/advanced/oauth-providers) - Configure OAuth for self-hosted instances
- [Security Settings](/docs/users/settings/security) - Manage account security options
