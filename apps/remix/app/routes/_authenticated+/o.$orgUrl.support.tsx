import { BookIcon, HelpCircleIcon, Link2Icon } from 'lucide-react';
import { Link } from 'react-router';

import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Support');
}

export default function SupportPage() {
  return (
    <div className="mx-auto w-full max-w-screen-xl px-4 md:px-8">
      <div className="mb-8">
        <h1 className="flex flex-row items-center gap-2 font-bold text-3xl">
          <HelpCircleIcon className="h-8 w-8 text-muted-foreground" />
          Support
        </h1>

        <p className="mt-2 text-muted-foreground">Your current plan includes the following support channels:</p>

        <div className="mt-6 flex flex-col gap-4">
          <div className="rounded-lg border p-4">
            <h2 className="flex items-center gap-2 font-bold text-lg">
              <BookIcon className="h-5 w-5 text-muted-foreground" />
              <Link
                to="https://docs.documenso.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                Documentation
              </Link>
            </h2>
            <p className="mt-1 text-muted-foreground">Read our documentation to get started with Documenso.</p>
          </div>
          <div className="rounded-lg border p-4">
            <h2 className="flex items-center gap-2 font-bold text-lg">
              <Link2Icon className="h-5 w-5 text-muted-foreground" />
              <Link
                to="https://documen.so/discord"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                Discord
              </Link>
            </h2>
            <p className="mt-1 text-muted-foreground">
              Join our community on{' '}
              <Link
                to="https://documen.so/discord"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                Discord
              </Link>{' '}
              for community support and discussion.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
