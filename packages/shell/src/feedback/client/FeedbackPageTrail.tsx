import type { FeedbackPage } from "@graffiti/shared/feedback/feedback.ts";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { Fragment } from "react";

import { FeedbackPageTitle } from "./FeedbackPageTitle.tsx";

/** The pages opened before the one feedback was sent from, oldest first, an arrow between each. */
export function FeedbackPageTrail({ trail }: { trail: ReadonlyArray<FeedbackPage> }) {
  return (
    <span>
      {trail.map((page, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <ArrowRightIcon
              size={12}
              aria-label="then"
              style={{ marginInline: "0.4em", verticalAlign: "-0.1em" }}
            />
          )}
          <FeedbackPageTitle title={page.title} />
        </Fragment>
      ))}
    </span>
  );
}
