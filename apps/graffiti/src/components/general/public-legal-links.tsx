import { getImprintUrl, getPrivacyPolicyUrl, getTermsOfServiceUrl } from '@graffiti/lib/constants/app';
import { DropdownMenuItem, DropdownMenuSeparator } from '@graffiti/ui/primitives/dropdown-menu';
import { Anchor, Group } from '@mantine/core';
import { Link } from '@void/react';
import { toHref } from '~/client/href';

import classes from './public-legal-links.module.css';

export type PublicLegalLinksProps = {
  className?: string;
};

export const PublicLegalLinks = ({ className }: PublicLegalLinksProps) => {
  const links = getPublicLegalLinks();

  if (links.length === 0) {
    return null;
  }

  return (
    <Group justify="center" gap="md" className={className}>
      {links.map((link) => (
        <Anchor
          key={link.href}
          size="xs"
          c="dimmed"
          renderRoot={(props) => <Link href={toHref(link.href)} target="_blank" rel="noopener noreferrer" {...props} />}
        >
          {link.label}
        </Anchor>
      ))}
    </Group>
  );
};

export const PublicLegalLinksDropdownMenuItems = () => {
  const links = getPublicLegalLinks();

  if (links.length === 0) {
    return null;
  }

  return (
    <>
      <DropdownMenuSeparator />

      {links.map((link) => (
        <DropdownMenuItem key={link.href} asChild className={classes.menuLink}>
          <Link href={toHref(link.href)} target="_blank" rel="noopener noreferrer">
            {link.label}
          </Link>
        </DropdownMenuItem>
      ))}
    </>
  );
};

const getPublicLegalLinks = () => {
  const termsUrl = getTermsOfServiceUrl();
  const privacyUrl = getPrivacyPolicyUrl();
  const imprintUrl = getImprintUrl();

  const links = [
    termsUrl ? { label: 'Terms of Service', href: termsUrl } : null,
    privacyUrl ? { label: 'Privacy Policy', href: privacyUrl } : null,
    imprintUrl ? { label: 'Imprint', href: imprintUrl } : null,
  ];

  return links.filter((link) => link !== null);
};
