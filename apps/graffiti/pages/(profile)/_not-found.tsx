import { Button } from "@graffiti/ui/primitives/button";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { GenericErrorLayout } from "../../src/components/general/generic-error-layout";

import pageClasses from "../../src/components/pages/page.module.css";
import classes from "../../src/components/pages/profile/profile.module.css";

const ERROR_CODE_MAP = {
  404: {
    subHeading: "404 Profile not found",
    heading: "Oops! Something went wrong.",
    message: "The profile you are looking for could not be found.",
  },
};

export default function ProfileNotFoundPage() {
  return (
    <GenericErrorLayout
      errorCode={404}
      errorCodeMap={ERROR_CODE_MAP}
      secondaryButton={null}
      primaryButton={
        <Button asChild className={classes.backButton}>
          <Link href="/">
            <CaretLeftIcon size={24} className={pageClasses.icon} />
            Go Back
          </Link>
        </Button>
      }
    />
  );
}
