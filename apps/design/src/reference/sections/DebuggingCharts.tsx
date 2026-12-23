import { SectionHeader } from "../Reference.tsx";
import { MemoryTimelineDemo } from "./engineering/MemoryTimelineDemo.tsx";
import { ProfileDiffDemo } from "./engineering/ProfileDiffDemo.tsx";
import { RetainerTreeDemo } from "./engineering/RetainerTreeDemo.tsx";
import { SequenceDiagramDemo } from "./engineering/SequenceDiagramDemo.tsx";
import { ThreadTracksDemo } from "./engineering/ThreadTracksDemo.tsx";

/** Charts for debugging a program: profiles, messages between services, and memory. */
export function DebuggingCharts() {
  return (
    <>
      <SectionHeader
        title="Debugging charts"
        description="Charts for finding out why a program is slow or holds on to memory: profiles compared between runs, threads on one timeline, messages between services, the heap over time, and what keeps an object alive. Each is a primitive in @graffiti/charts on the canvas core, with hover, selection, menus, and the arrow keys."
      />
      <ProfileDiffDemo />
      <ThreadTracksDemo />
      <SequenceDiagramDemo />
      <MemoryTimelineDemo />
      <RetainerTreeDemo />
    </>
  );
}
