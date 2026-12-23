import {
  DIAGRAM_MAX_HEIGHT,
  DIAGRAM_PADDING,
  drawDiagram,
} from "@graffiti/shared/markdown/diagrams.ts";
import type { Diagram } from "@graffiti/shared/markdown/diagrams.ts";
import { CodeIcon, TreeStructureIcon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useState } from "react";

import { CopyButton } from "../CopyButton.tsx";
import { ZoomView } from "../ZoomView.tsx";
import { CodeBlock } from "./CodeBlock.tsx";
import { CodeButton } from "./CodeButton.tsx";
import { codeChrome } from "./codeChrome.ts";
import { CodeFrame } from "./CodeFrame.tsx";
import { CodeHeader } from "./CodeHeader.tsx";

import classes from "./diagram.module.css";

/**
 * Pele's lazy renderer, which loads only the code for the kind of diagram it draws. Only the
 * browser draws diagrams, and a dynamic import the server never runs would still put Pele in the
 * Worker unless the branch is dead there.
 */
const loadPele = import.meta.env.SSR ? undefined : () => import("pele/lazy");

/**
 * A Mermaid fence as a diagram, drawn by Pele (`diagrams.ts`) in a `ZoomView`: readable at its own
 * size, zoomed and panned in place, or opened full screen. Show code swaps it for the fence's
 * `<CodeBlock>` and back. A fence Pele can't draw is that `<CodeBlock>` alone.
 *
 * It loads `pele/lazy` and draws in the browser, leaving the fence's code, the placeholder under it,
 * in place until then.
 */
export function DiagramBlock({
  contents,
  lang,
  name,
  title,
  id,
  block,
  onDrawn,
}: {
  contents: string;
  lang?: string | undefined;
  /** The file's name, as `<CodeBlock>` takes it. */
  name?: string | undefined;
  /** A label, as `<CodeBlock>` takes it. */
  title?: string | undefined;
  /** The fence's key, which prefixes the SVG's ids. */
  id: string;
  /** The code's name in the address when lines are selected. */
  block?: string | undefined;
  /** Called once the diagram or its code shows, so a placeholder under it can go. */
  onDrawn?: (() => void) | undefined;
}) {
  const [drawn, setDrawn] = useState<Diagram | null | undefined>(undefined);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    if (drawn !== undefined || !loadPele) {
      return;
    }
    let current = true;
    void loadPele()
      .then(({ renderAsync }) => drawDiagram(contents, id, renderAsync))
      .catch(() => null)
      .then((result) => {
        if (current) {
          setDrawn(result);
        }
      });
    return () => {
      current = false;
    };
  }, [contents, id, drawn]);

  // The diagram looks like the placeholder from its first render, so it can go at once.
  const showsDiagram = Boolean(drawn) && !showCode;
  useLayoutEffect(() => {
    if (showsDiagram) {
      onDrawn?.();
    }
  }, [showsDiagram, onDrawn]);

  if (drawn === undefined) {
    return null;
  }
  if (!drawn || showCode) {
    return (
      <CodeBlock
        contents={contents}
        lang={lang}
        name={name}
        title={title}
        block={block}
        onDrawn={onDrawn}
        actions={
          drawn && (
            <CodeButton label="Show diagram" onClick={() => setShowCode(false)}>
              <TreeStructureIcon size={14} />
            </CodeButton>
          )
        }
      />
    );
  }

  const chrome = codeChrome({ contents, lang, name, title });
  return (
    <CodeFrame>
      <CodeHeader file={chrome.file} label={chrome.label} mono={chrome.mono}>
        <CodeButton label="Show code" onClick={() => setShowCode(true)}>
          <CodeIcon size={14} />
        </CodeButton>
        <CopyButton value={contents} label="Copy code" size="sm" />
      </CodeHeader>
      <div className={classes.diagram}>
        <ZoomView
          width={drawn.width}
          height={drawn.height}
          label="Diagram"
          title={title ?? chrome.label}
          maxHeight={DIAGRAM_MAX_HEIGHT}
          padding={DIAGRAM_PADDING}
        >
          {/* Pele's SVG: labels escaped, links and images off, and rebuilt by `sanitizeDiagramSvg`. */}
          <div className={classes.svg} dangerouslySetInnerHTML={{ __html: drawn.svg }} />
        </ZoomView>
      </div>
    </CodeFrame>
  );
}
