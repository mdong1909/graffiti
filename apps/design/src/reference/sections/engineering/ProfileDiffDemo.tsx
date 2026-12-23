import { FlameGraph } from "@graffiti/charts/flame-graph/FlameGraph.tsx";

import { Entry, Variant } from "../../Reference.tsx";
import { PROFILE, PROFILE_AFTER } from "./profileData.ts";

/** The flame graph as an icicle, and as a differential flame graph between two runs. */
export function ProfileDiffDemo() {
  return (
    <Entry
      name="FlameGraph"
      from="@graffiti/charts/flame-graph/FlameGraph.tsx"
      wide
      purpose="A profile with every stack merged. As an icicle, the root sits on top and what each function called hangs below it. Given the run before, it opens as a differential flame graph: each bar is red where its stack grew and blue where it shrank, deeper the more it changed, and striped when only one run has it. Bars are sized by the run after; Sized by before shows the stacks that went away."
      props={[
        ["profile", "the run to draw"],
        ["previous", "the run before, which opens the graph compared with it"],
        ["initialIcicle", "opens with the root on top; its ⋯ menu turns it over"],
      ]}
    >
      <Variant label="icicle, the root on top">
        <FlameGraph card={{ title: "GET /threads/:thread" }} profile={PROFILE} initialIcicle />
      </Variant>
      <Variant label="differential, after the fix against before it">
        <FlameGraph
          card={{ title: "GET /threads/:thread, after the fix" }}
          profile={PROFILE_AFTER}
          previous={PROFILE}
        />
      </Variant>
    </Entry>
  );
}
