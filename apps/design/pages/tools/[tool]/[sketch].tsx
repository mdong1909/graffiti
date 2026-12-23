import { PhonePreview } from "../../../src/components/phone-preview";
import { SketchBar } from "../../../src/components/sketch-bar";
import { findSketch, getToolSketches } from "../../../src/sketches";
import type { Props } from "./[sketch].server";

export default function SketchPage({ tool, name, title, view }: Props) {
  const entry = findSketch(tool, name);

  if (!entry) {
    return null;
  }

  const { Sketch } = entry;

  if (view === "bare") {
    return <Sketch />;
  }

  return (
    <>
      <SketchBar current={entry} sketches={getToolSketches(tool)} view={view} />
      {view === "phone" ? <PhonePreview href={entry.href} title={title} /> : <Sketch />}
    </>
  );
}
