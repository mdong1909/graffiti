import { getImprintUrl, getPrivacyPolicyUrl, getTermsOfServiceUrl } from '@graffiti/lib/constants/app';
import { cn } from '@graffiti/ui/lib/utils';
import { DropdownMenuItem, DropdownMenuSeparator } from '@graffiti/ui/primitives/dropdown-menu';
import { Link } from '@void/react';
import { toHref } from '~/client/href';

export type PublicLegalLinksProps = {
  className?: string;
};

export const PublicLegalLinks = ({ className }: PublicLegalLinksProps) => {
  const links = getPublicLegalLinks();

  if (links.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-muted-foreground text-xs',
        className,
      )}
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={toHref(link.href)}
          target="_blank"
          rel="noopener noreferrer"
          className="duration-200 hover:text-foreground hover:underline"
        >
          {link.label}
        </Link>
      ))}
    </div>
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
        <DropdownMenuItem key={link.href} asChild className="text-muted-foreground text-xs">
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
