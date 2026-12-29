import type { ReferredIssue } from "@graffiti/shared/issues/issueReferences.ts";
import { createContext } from "react";

/** The other issues the viewer sees, which `#` offers and a number in the text links to. Any other number stays text. */
export const ReferredIssuesContext = createContext<ReadonlyArray<ReferredIssue>>([]);
