import { Suspense } from "react";
import { renderToReadableStream } from "react-dom/server";
import { expect, it } from "vite-plus/test";

import { KeepScreen, PromptSuspense } from "./PromptSuspense.tsx";

it("lets the server finish a page, whose fallbacks React draws too once it's large", async () => {
  // As Void draws one: its own boundary around everything, then the page's.
  const stream = await renderToReadableStream(
    <Suspense>
      <main>
        <PromptSuspense fallback="Loading">
          <Suspense fallback={<KeepScreen />}>
            <p>{"A long page. ".repeat(100)}</p>
          </Suspense>
        </PromptSuspense>
      </main>
    </Suspense>,
  );

  expect(await new Response(stream).text()).toContain("A long page.");
}, 2000);
