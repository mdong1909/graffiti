---
title: Email Domains
description: Learn how to create and manage email domains in Documenso.
---

# Email Domains

Learn how to create and manage email domains in Documenso.

## Overview

Email Domains allow you to send emails to recipients from your own domain instead of the default Documenso email address.

::: info
**Enterprise Only**: Email Domains is only available to Enterprise customers and custom plans
:::

## Creating Email Domains

Before setting up email domains, ensure you have:

- An Enterprise subscription
- Access to your domain's DNS settings
- The Admin or Manager role in your Documenso team

<div class="steps">

<div class="step">

### Access email domains settings

Navigate to your team's email domains settings page and click the "Add Email Domain" button.

![Email Domains settings page](/email-domains/email-domains-settings-page.webp)

</div>

<div class="step">

### Configure DNS records

After adding your domain, Documenso will provide you with the following required DNS records that need to be configured on your domain:

- **SPF Record**: Specifies which servers are authorized to send emails from your domain
- **DKIM Record**: Provides email authentication and prevents tampering

![DNS configuration instructions](/email-domains/email-domains-record.webp)

::: info
If you already have an SPF record configured, you will need to update it to include Amazon SES as
an authorized server instead of creating a new record.
:::

Configure these records in your domain's DNS settings according to their specific instructions.

</div>

<div class="step">

### Verify domain configuration

Once you've added the DNS records, return to the Documenso email domains settings page and click the "Verify" button.

This will trigger a verification process which will check if the DNS records are properly configured. If successful, the domain will be marked as "Active".

![Domain verification process](/email-domains/email-domain-sync.webp)

::: info
Please note that it may take up to 48 hours for the DNS records to propagate.
:::

</div>

</div>

## Creating Emails

Once your email domain has been configured, you can create multiple email addresses which your members can use when sending documents to recipients.

<div class="steps">

<div class="step">

### Select the email domain you want to use

Navigate to the email domains settings page and click "Manage" on the domain you want to use.

![Email Domains settings page](/email-domains/email-domains-manage.webp)

</div>

<div class="step">

### Add a new email

Click on the "Add Email" button to begin the setup process.

![Create email](/email-domains/email-domains-manage-create-email.webp)

</div>

<div class="step">

### Use email

Once you have added an email, you can set it as the default email on the team's [email preferences](/docs/users/teams/preferences/email) page.

When a draft document is created, it uses the team's default email.

You can also configure the email address directly on the document to override the default email if required.

</div>

</div>

## Notes

- If you change the default email, it will not retroactively update any existing documents with the old default email.
- If the email domain becomes invalid, all emails using that domain will fail to send.

## Troubleshooting

::: details DNS Verification Fails
- Double-check all DNS record values
- Ensure records are added to the correct domain
- Wait for DNS propagation (up to 48 hours)
:::

::: details Emails Not Delivering
- Check domain reputation and blacklist status
- Verify SPF, DKIM, and DMARC records
- Review bounce and spam reports
:::

::: info
For additional support with Email Domains configuration, contact our support team at
support@documenso.com.
:::

## See Also

- [Email Preferences](/docs/users/teams/preferences/email) - Configure email notification defaults
- [Branding](/docs/users/teams/preferences/branding) - Customize emails and signing pages
