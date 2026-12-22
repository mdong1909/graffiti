import type { DefaultTheme } from 'vitepress';

// Navigation order for the docs. Each key is a section of the site; the longest matching prefix wins.
export const sidebar: DefaultTheme.SidebarMulti = {
  '/docs/users/': [
    {
      text: 'Users',
      items: [
        {
          text: 'Overview',
          link: '/docs/users/',
        },
      ],
    },
    {
      text: 'Getting Started',
      link: '/docs/users/getting-started/',
      collapsed: false,
      items: [
        {
          text: 'Create an Account',
          link: '/docs/users/getting-started/create-account',
        },
        {
          text: 'Send Your First Document',
          link: '/docs/users/getting-started/send-first-document',
        },
      ],
    },
    {
      text: 'Documents',
      link: '/docs/users/documents/',
      collapsed: false,
      items: [
        {
          text: 'Upload Documents',
          link: '/docs/users/documents/upload',
        },
        {
          text: 'Add Recipients',
          link: '/docs/users/documents/add-recipients',
        },
        {
          text: 'Add Fields',
          link: '/docs/users/documents/add-fields',
        },
        {
          text: 'Send Documents',
          link: '/docs/users/documents/send',
        },
        {
          text: 'Direct Links',
          link: '/docs/users/documents/direct-links',
        },
        {
          text: 'Advanced',
          link: '/docs/users/documents/advanced/',
          collapsed: true,
          items: [
            {
              text: 'PDF Placeholders',
              link: '/docs/users/documents/advanced/pdf-placeholders',
            },
            {
              text: 'AI Recipient & Field Detection',
              link: '/docs/users/documents/advanced/ai-detection',
            },
            {
              text: 'Field Groups',
              link: '/docs/users/documents/advanced/field-groups',
            },
            {
              text: 'Default Document Recipients',
              link: '/docs/users/documents/advanced/default-recipients',
            },
            {
              text: 'Document Visibility',
              link: '/docs/users/documents/advanced/document-visibility',
            },
            {
              text: 'Recipient Expiration',
              link: '/docs/users/documents/advanced/recipient-expiration',
            },
            {
              text: 'Signing Reminders',
              link: '/docs/users/documents/advanced/signing-reminders',
            },
          ],
        },
      ],
    },
    {
      text: 'Templates',
      link: '/docs/users/templates/',
      collapsed: false,
      items: [
        {
          text: 'Create Templates',
          link: '/docs/users/templates/create',
        },
        {
          text: 'Use Templates',
          link: '/docs/users/templates/use',
        },
      ],
    },
    {
      text: 'Teams',
      link: '/docs/users/teams/',
      collapsed: false,
      items: [
        {
          text: 'Overview',
          link: '/docs/users/teams/overview',
        },
        {
          text: 'Create a Team',
          link: '/docs/users/teams/create-team',
        },
        {
          text: 'Team Members',
          link: '/docs/users/teams/members',
        },
        {
          text: 'Email Domains',
          link: '/docs/users/teams/email-domains',
        },
        {
          text: 'Preferences',
          link: '/docs/users/teams/preferences/',
          collapsed: true,
          items: [
            {
              text: 'Document',
              link: '/docs/users/teams/preferences/document',
            },
            {
              text: 'Branding',
              link: '/docs/users/teams/preferences/branding',
            },
            {
              text: 'Email',
              link: '/docs/users/teams/preferences/email',
            },
          ],
        },
        {
          text: 'Single Sign-On',
          link: '/docs/users/teams/single-sign-on/',
          collapsed: true,
          items: [
            {
              text: 'Configuration',
              link: '/docs/users/teams/single-sign-on/configuration',
            },
            {
              text: 'Microsoft Entra ID',
              link: '/docs/users/teams/single-sign-on/microsoft-entra-id',
            },
          ],
        },
        {
          text: 'Billing',
          link: '/docs/users/teams/billing',
        },
      ],
    },
    {
      text: 'Settings',
      link: '/docs/users/settings/',
      collapsed: false,
      items: [
        {
          text: 'Profile',
          link: '/docs/users/settings/profile',
        },
        {
          text: 'Public Profile',
          link: '/docs/users/settings/public-profile',
        },
        {
          text: 'Security',
          link: '/docs/users/settings/security',
        },
        {
          text: 'Sessions & Activity',
          link: '/docs/users/settings/sessions',
        },
        {
          text: 'API Tokens',
          link: '/docs/users/settings/api-tokens',
        },
        {
          text: 'Delete Account',
          link: '/docs/users/settings/delete-account',
        },
      ],
    },
  ],
  '/docs/developers/': [
    {
      text: 'Developers',
      items: [
        {
          text: 'Overview',
          link: '/docs/developers/',
        },
      ],
    },
    {
      text: 'Getting Started',
      link: '/docs/developers/getting-started/',
      collapsed: false,
      items: [
        {
          text: 'Authentication',
          link: '/docs/developers/getting-started/authentication',
        },
        {
          text: 'First API Call',
          link: '/docs/developers/getting-started/first-api-call',
        },
      ],
    },
    {
      text: 'API Reference',
      link: '/docs/developers/api/',
      collapsed: false,
      items: [
        {
          text: 'Documents API',
          link: '/docs/developers/api/documents',
        },
        {
          text: 'Recipients API',
          link: '/docs/developers/api/recipients',
        },
        {
          text: 'Fields API',
          link: '/docs/developers/api/fields',
        },
        {
          text: 'Templates API',
          link: '/docs/developers/api/templates',
        },
        {
          text: 'Team-Scoped API Access',
          link: '/docs/developers/api/teams',
        },
        {
          text: 'Rate Limits',
          link: '/docs/developers/api/rate-limits',
        },
        {
          text: 'API Versioning',
          link: '/docs/developers/api/versioning',
        },
        {
          text: 'Migrating to Envelopes',
          link: '/docs/developers/api/migrate-to-envelopes',
        },
        {
          text: 'Developer Mode',
          link: '/docs/developers/api/developer-mode',
        },
        {
          text: 'Common Errors',
          link: '/docs/developers/api/common-errors',
        },
      ],
    },
    {
      text: 'Webhooks',
      link: '/docs/developers/webhooks/',
      collapsed: false,
      items: [
        {
          text: 'Webhook Setup',
          link: '/docs/developers/webhooks/setup',
        },
        {
          text: 'Webhook Events',
          link: '/docs/developers/webhooks/events',
        },
        {
          text: 'Webhook Verification',
          link: '/docs/developers/webhooks/verification',
        },
        {
          text: 'Version 2 Webhooks',
          link: '/docs/developers/webhooks/version-2',
        },
      ],
    },
    {
      text: 'Examples',
      link: '/docs/developers/examples/',
      collapsed: false,
      items: [
        {
          text: 'Common Workflows',
          link: '/docs/developers/examples/common-workflows',
        },
      ],
    },
    {
      text: 'Local Development',
      link: '/docs/developers/local-development/',
      collapsed: false,
      items: [
        {
          text: 'Developer Quickstart',
          link: '/docs/developers/local-development/quickstart',
        },
        {
          text: 'Manual Setup',
          link: '/docs/developers/local-development/manual',
        },
        {
          text: 'Signing Certificate',
          link: '/docs/developers/local-development/signing-certificate',
        },
        {
          text: 'Run in Gitpod',
          link: '/docs/developers/local-development/gitpod',
        },
      ],
    },
    {
      text: 'Contributing',
      items: [
        {
          text: 'Contributing',
          link: '/docs/developers/contributing/',
        },
      ],
    },
    {
      text: 'Demo Environment',
      items: [
        {
          text: 'Demo Environment',
          link: '/docs/developers/demo-environment/',
        },
      ],
    },
  ],
  '/docs/self-hosting/': [
    {
      text: 'Self-Hosting',
      items: [
        {
          text: 'Overview',
          link: '/docs/self-hosting/',
        },
      ],
    },
    {
      text: 'Getting Started',
      link: '/docs/self-hosting/getting-started/',
      collapsed: false,
      items: [
        {
          text: 'Requirements',
          link: '/docs/self-hosting/getting-started/requirements',
        },
        {
          text: 'Quick Start',
          link: '/docs/self-hosting/getting-started/quick-start',
        },
        {
          text: 'Tips & Common Pitfalls',
          link: '/docs/self-hosting/getting-started/tips',
        },
      ],
    },
    {
      text: 'Deployment',
      link: '/docs/self-hosting/deployment/',
      collapsed: false,
      items: [
        {
          text: 'Docker',
          link: '/docs/self-hosting/deployment/docker',
        },
        {
          text: 'Docker Compose',
          link: '/docs/self-hosting/deployment/docker-compose',
        },
        {
          text: 'Railway',
          link: '/docs/self-hosting/deployment/railway',
        },
        {
          text: 'Kubernetes',
          link: '/docs/self-hosting/deployment/kubernetes',
        },
        {
          text: 'Manual Deployment',
          link: '/docs/self-hosting/deployment/manual',
        },
      ],
    },
    {
      text: 'Configuration',
      link: '/docs/self-hosting/configuration/',
      collapsed: false,
      items: [
        {
          text: 'Environment Variables',
          link: '/docs/self-hosting/configuration/environment',
        },
        {
          text: 'Database Configuration',
          link: '/docs/self-hosting/configuration/database',
        },
        {
          text: 'Email Configuration',
          link: '/docs/self-hosting/configuration/email',
        },
        {
          text: 'Storage Configuration',
          link: '/docs/self-hosting/configuration/storage',
        },
        {
          text: 'Background Jobs',
          link: '/docs/self-hosting/configuration/background-jobs',
        },
        {
          text: 'Signing Certificate',
          link: '/docs/self-hosting/configuration/signing-certificate/',
          collapsed: true,
          items: [
            {
              text: 'Local Certificate',
              link: '/docs/self-hosting/configuration/signing-certificate/local',
            },
            {
              text: 'Google Cloud HSM',
              link: '/docs/self-hosting/configuration/signing-certificate/google-cloud-hsm',
            },
            {
              text: 'CSC (AES / QES)',
              link: '/docs/self-hosting/configuration/signing-certificate/csc-qes',
            },
            {
              text: 'Timestamp Server',
              link: '/docs/self-hosting/configuration/signing-certificate/timestamp-server',
            },
            {
              text: 'Troubleshooting',
              link: '/docs/self-hosting/configuration/signing-certificate/troubleshooting',
            },
          ],
        },
        {
          text: 'Team Limits',
          link: '/docs/self-hosting/configuration/team-limits',
        },
        {
          text: 'Advanced',
          link: '/docs/self-hosting/configuration/advanced/',
          collapsed: true,
          items: [
            {
              text: 'Setting up OAuth Providers',
              link: '/docs/self-hosting/configuration/advanced/oauth-providers',
            },
            {
              text: 'Document Conversion',
              link: '/docs/self-hosting/configuration/advanced/document-conversion',
            },
            {
              text: 'AI Recipient & Field Detection',
              link: '/docs/self-hosting/configuration/advanced/ai-features',
            },
          ],
        },
      ],
    },
    {
      text: 'Maintenance',
      link: '/docs/self-hosting/maintenance/',
      collapsed: false,
      items: [
        {
          text: 'Upgrades',
          link: '/docs/self-hosting/maintenance/upgrades',
        },
        {
          text: 'Backups',
          link: '/docs/self-hosting/maintenance/backups',
        },
        {
          text: 'Troubleshooting',
          link: '/docs/self-hosting/maintenance/troubleshooting',
        },
      ],
    },
  ],
  '/docs/': [
    {
      text: 'Documentation',
      items: [
        {
          text: 'Overview',
          link: '/docs/',
        },
      ],
    },
    {
      text: 'Guides',
      items: [
        {
          text: 'Users',
          link: '/docs/users/',
        },
        {
          text: 'Developers',
          link: '/docs/developers/',
        },
        {
          text: 'Self-Hosting',
          link: '/docs/self-hosting/',
        },
      ],
    },
    {
      text: 'Resources',
      items: [
        {
          text: 'Concepts',
          link: '/docs/concepts/',
          collapsed: true,
          items: [
            {
              text: 'Document Lifecycle',
              link: '/docs/concepts/document-lifecycle',
            },
            {
              text: 'Recipient Roles',
              link: '/docs/concepts/recipient-roles',
            },
            {
              text: 'Field Types',
              link: '/docs/concepts/field-types',
            },
            {
              text: 'Signing Workflow',
              link: '/docs/concepts/signing-workflow',
            },
            {
              text: 'Signing Certificates',
              link: '/docs/concepts/signing-certificates',
            },
          ],
        },
        {
          text: 'Compliance',
          link: '/docs/compliance/',
          collapsed: true,
          items: [
            {
              text: 'E-Sign Compliance',
              link: '/docs/compliance/esign',
            },
            {
              text: 'Standards & Regulations',
              link: '/docs/compliance/standards',
            },
            {
              text: 'Signature Levels',
              link: '/docs/compliance/signature-levels',
            },
            {
              text: 'GDPR',
              link: '/docs/compliance/gdpr',
            },
            {
              text: 'Certifications & Regulatory Compliance',
              link: '/docs/compliance/certifications',
            },
          ],
        },
        {
          text: 'Policies',
          link: '/docs/policies/',
          collapsed: true,
          items: [
            {
              text: 'Fair Use Policy',
              link: '/docs/policies/fair-use',
            },
            {
              text: 'Privacy Policy',
              link: '/docs/policies/privacy',
            },
            {
              text: 'Terms of Service',
              link: '/docs/policies/terms',
            },
            {
              text: 'Security',
              link: '/docs/policies/security',
            },
            {
              text: 'Verifying Emails from Documenso',
              link: '/docs/policies/verify-email',
            },
            {
              text: 'Support',
              link: '/docs/policies/support',
            },
          ],
        },
      ],
    },
  ],
};
