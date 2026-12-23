import { LogViewer } from "@graffiti/charts/log-viewer/LogViewer.tsx";
import { RocketLaunchIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { DEPLOY_LOG, LOG_SOURCES, LOG_TOTAL, requestSpanLine, workerLog } from "./logViewerData.ts";

/** Two million lines, a few more every 400 ms, as a Worker's live output arrives. */
function LiveWorkerLog() {
  const [count, setCount] = useState(LOG_TOTAL);
  useEffect(() => {
    const timer = window.setInterval(() => setCount((current) => current + 1 + (current % 3)), 400);
    return () => window.clearInterval(timer);
  }, []);
  const lines = useMemo(() => workerLog(count), [count]);
  return (
    <LogViewer
      card={{ title: "Output of the threads Worker" }}
      lines={lines}
      live
      sourceColors={LOG_SOURCES}
      findSpan={requestSpanLine}
    />
  );
}

/** The log viewer's demo, on made-up output. */
export function LogViewerDemo() {
  return (
    <Entry
      name="LogViewer"
      from="@graffiti/charts/log-viewer/LogViewer.tsx"
      wide
      purpose="Shows millions of log lines a screen at a time. Each line is text people can select, copy, and find with the browser’s search, with its level marked beside it and a strip showing where warnings and errors cluster. Narrow by level, follow a live tail, click a line for its detail, and pick its span in a linked chart."
    >
      <Variant label="2 million lines, following a live tail">
        <LiveWorkerLog />
      </Variant>
      <Variant label="a deploy’s lines">
        <LogViewer
          card={{ title: "Deploy threads 4.19", icon: RocketLaunchIcon, color: "blue" }}
          lines={DEPLOY_LOG}
          maxHeight={240}
        />
      </Variant>
    </Entry>
  );
}
