import { Section as AppSection } from "@graffiti/ui/Section";
import type { ComponentProps, ReactNode } from "react";

import { FailureBoundary } from "../errors/FailureBoundary.tsx";
import { RetriedFailure } from "../errors/RetriedFailure.tsx";
import { SectionFailure } from "../errors/SectionFailure.tsx";

/**
 * A page's `Section` (`@graffiti/ui/Section`) whose content fails in place: content that throws
 * in the browser shows `SectionError` under the heading, named by `title`, while the rest of the
 * page stays. In a `card` section the error card takes the section card's place, rather than
 * sitting inside it. Try again draws the content again and reads nothing, so what reads data of its own
 * goes in a `PagePart`, inside the section or around it. Use the bare `@graffiti/ui/Section` only for a
 * group with no heading, like a form's fields.
 */
export function Section({
  title,
  card,
  children,
  ...props
}: Omit<ComponentProps<typeof AppSection>, "title"> & { title: string }) {
  const section = (content: ReactNode, carded: boolean | undefined) => (
    <AppSection {...props} title={title} card={carded}>
      {content}
    </AppSection>
  );
  const boundary = (content: ReactNode, frame: (failed: ReactNode) => ReactNode) => (
    <FailureBoundary
      failed={{ kind: "section" }}
      where={title}
      look={(caught) =>
        frame(
          <RetriedFailure failure={caught} request={null}>
            {(failure) => <SectionFailure name={title} failure={failure} />}
          </RetriedFailure>,
        )
      }
    >
      {content}
    </FailureBoundary>
  );
  return card
    ? boundary(section(children, true), (failed) => section(failed, false))
    : section(
        boundary(children, (failed) => failed),
        card,
      );
}
