import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { ChevronLeft } from 'lucide-react';

import { GenericErrorLayout } from '../../src/components/general/generic-error-layout';

const ERROR_CODE_MAP = {
  404: {
    subHeading: '404 Profile not found',
    heading: 'Oops! Something went wrong.',
    message: 'The profile you are looking for could not be found.',
  },
};

export default function ProfileNotFoundPage() {
  return (
    <GenericErrorLayout
      errorCode={404}
      errorCodeMap={ERROR_CODE_MAP}
      secondaryButton={null}
      primaryButton={
        <Button asChild className="w-32">
          <Link href="/">
            <ChevronLeft className="mr-2 h-4 w-4" />
            Go Back
          </Link>
        </Button>
      }
    />
  );
}
