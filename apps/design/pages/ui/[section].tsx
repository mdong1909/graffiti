import { SECTION_COMPONENTS } from "../../src/reference/sections";
import type { Props } from "./[section].server";

/** One section of the design language, at `/ui/<id>`. */
export default function SectionPage({ section }: Props) {
  const Section = SECTION_COMPONENTS[section];
  return <Section />;
}
