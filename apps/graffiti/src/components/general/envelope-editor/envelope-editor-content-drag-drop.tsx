import { DocumentStatus } from "@graffiti/db/enums";
import { getBoundingClientRect } from "@graffiti/lib/client-only/get-bounding-client-rect";
import { useDocumentElement } from "@graffiti/lib/client-only/hooks/use-document-element";
import { useLatestRef } from "@graffiti/lib/client-only/hooks/use-latest-ref";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { PDF_VIEWER_PAGE_SELECTOR } from "@graffiti/lib/constants/pdf-viewer";
import {
  CONTENT_HIGHLIGHT_META_DEFAULT_VALUES,
  CONTENT_IMAGE_META_DEFAULT_VALUES,
  CONTENT_LINE_META_DEFAULT_VALUES,
  CONTENT_SHAPE_META_DEFAULT_VALUES_BY_SHAPE,
  CONTENT_TEXT_META_DEFAULT_VALUES,
  CONTENT_TYPE_DATA_CONTENT_TYPE,
  EnvelopeContentShapeType,
  EnvelopeContentType,
} from "@graffiti/lib/types/envelope-content-meta";
import type { TEnvelopeContentMeta } from "@graffiti/lib/types/envelope-content-meta";
import { CONTENT_IMAGE_DEFAULT_SIZE } from "@graffiti/lib/universal/content-renderer/content-image-box";
import { canContentBeChanged } from "@graffiti/lib/utils/envelope";
import { resolveEnvelopeContentLimits } from "@graffiti/lib/utils/envelope-content";
import { getRecipientColorStyles } from "@graffiti/ui/lib/recipient-color-classes";
import { cn } from "@graffiti/ui/lib/utils";
import { Notice } from "@graffiti/ui/primitives/notice";
import {
  HighlighterIcon,
  ImageIcon,
  ScanIcon,
  SquareIcon,
  TextAlignLeftIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { match } from "ts-pattern";

import { useCurrentTeam } from "~/providers/team";

import classes from "./envelope-editor-drag-drop.module.css";

const MIN_HEIGHT_PX = 12;
const MIN_WIDTH_PX = 36;

const DEFAULT_HEIGHT_PX = MIN_HEIGHT_PX * 2.5;
const DEFAULT_WIDTH_PX = MIN_WIDTH_PX * 2.5;

export type ContentDragDropItem = {
  key: string;
  type: EnvelopeContentType;
  shape?: EnvelopeContentShapeType;
  icon: Icon;
  name: string;
};

export const contentButtonList: Array<ContentDragDropItem> = [
  {
    key: EnvelopeContentType.TEXT,
    type: EnvelopeContentType.TEXT,
    icon: TextAlignLeftIcon,
    name: "Text",
  },
  {
    key: EnvelopeContentType.LINE,
    type: EnvelopeContentType.LINE,
    icon: ScanIcon,
    name: "Line",
  },
  {
    key: `${EnvelopeContentType.SHAPE}:${EnvelopeContentShapeType.RECTANGLE}`,
    type: EnvelopeContentType.SHAPE,
    shape: EnvelopeContentShapeType.RECTANGLE,
    icon: SquareIcon,
    name: "Rectangle",
  },
  {
    key: EnvelopeContentType.HIGHLIGHT,
    type: EnvelopeContentType.HIGHLIGHT,
    icon: HighlighterIcon,
    name: "Highlight",
  },
  {
    key: EnvelopeContentType.IMAGE,
    type: EnvelopeContentType.IMAGE,
    icon: ImageIcon,
    name: "Image",
  },
];

type EnvelopeEditorContentDragDropProps = {
  selectedEnvelopeItemId: string | null;
};

export const EnvelopeEditorContentDragDrop = ({
  selectedEnvelopeItemId,
}: EnvelopeEditorContentDragDropProps) => {
  const { envelope, editorContents, setIsPlacingItem } = useCurrentEnvelopeEditor();

  const team = useCurrentTeam();

  const contentLimits = resolveEnvelopeContentLimits(
    editorContents.localContents.map((content) => content.contentMeta.type),
    team.teamClaim,
  );

  const [selectedContent, setSelectedContent] = useState<ContentDragDropItem | null>(null);

  // Lets the canvas get its selection out of the way of the placement click.
  useEffect(() => {
    setIsPlacingItem(selectedContent !== null);

    return () => {
      setIsPlacingItem(false);
    };
  }, [selectedContent, setIsPlacingItem]);

  const { isWithinPageBounds, getPage } = useDocumentElement();

  const [isContentWithinBounds, setIsContentWithinBounds] = useState(false);
  const [coords, setCoords] = useState({
    x: 0,
    y: 0,
  });

  const [contentBounds, setContentBounds] = useState({
    height: 0,
    width: 0,
  });

  const measureContentBounds = useCallback((item: ContentDragDropItem | null) => {
    const $page = document.querySelector(PDF_VIEWER_PAGE_SELECTOR);

    if (!$page) {
      return;
    }

    const next = resolveDragBounds(item, $page);

    setContentBounds((previous) =>
      previous.width === next.width && previous.height === next.height ? previous : next,
    );
  }, []);

  const selectContent = (content: ContentDragDropItem) => {
    setSelectedContent(content);
    measureContentBounds(content);
  };

  const onMouseMove = useCallback(
    (event: MouseEvent) => {
      setIsContentWithinBounds(
        isWithinPageBounds(
          event,
          PDF_VIEWER_PAGE_SELECTOR,
          contentBounds.width,
          contentBounds.height,
        ),
      );

      setCoords({
        x: event.clientX - contentBounds.width / 2,
        y: event.clientY - contentBounds.height / 2,
      });
    },
    [isWithinPageBounds, contentBounds],
  );

  const onMouseClick = useCallback(
    (event: MouseEvent) => {
      if (!selectedContent || !selectedEnvelopeItemId) {
        return;
      }

      const $page = getPage(event, PDF_VIEWER_PAGE_SELECTOR);

      if (
        !$page ||
        !isWithinPageBounds(
          event,
          PDF_VIEWER_PAGE_SELECTOR,
          contentBounds.width,
          contentBounds.height,
        )
      ) {
        setSelectedContent(null);
        return;
      }

      const { top, left, height, width } = getBoundingClientRect($page);

      const pageNumber = Number.parseInt($page.getAttribute("data-page-number") ?? "1", 10);

      let pageX = ((event.pageX - left) / width) * 100;
      let pageY = ((event.pageY - top) / height) * 100;

      const contentPageWidth = (contentBounds.width / width) * 100;
      const contentPageHeight = (contentBounds.height / height) * 100;

      pageX -= contentPageWidth / 2;
      pageY -= contentPageHeight / 2;

      editorContents.addContent({
        envelopeItemId: selectedEnvelopeItemId,
        contentMeta: buildContentMeta({
          item: selectedContent,
          page: pageNumber,
          positionX: pageX,
          positionY: pageY,
          width: contentPageWidth,
          height: contentPageHeight,
        }),
      });

      setIsContentWithinBounds(false);
      setSelectedContent(null);
    },
    [
      isWithinPageBounds,
      contentBounds,
      selectedContent,
      selectedEnvelopeItemId,
      getPage,
      editorContents,
    ],
  );

  const selectedContentRef = useLatestRef(selectedContent);

  useEffect(() => {
    const observer = new MutationObserver((_mutations) => {
      measureContentBounds(selectedContentRef.current);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
    };
  }, [measureContentBounds]);

  useEffect(() => {
    if (selectedContent) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseClick);
    }

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseClick);
    };
  }, [onMouseClick, onMouseMove, selectedContent]);

  if (!canContentBeChanged(envelope)) {
    return (
      <Notice tone="warning">
        {match(envelope.status)
          .with(DocumentStatus.COMPLETED, () => (
            <>This document has been completed, so its content can no longer be changed.</>
          ))
          .with(DocumentStatus.REJECTED, () => (
            <>This document has been rejected, so its content can no longer be changed.</>
          ))
          .otherwise(() => (
            <>Content cannot be changed because the document has already been sent.</>
          ))}
      </Notice>
    );
  }

  // Only adding is blocked: existing contents stay editable and removable so an
  // envelope which went over its plan limit can be brought back down.
  if (contentLimits.isContentLimitReached || contentLimits.isImageLimitReached) {
    return (
      <Notice tone="warning" data-testid="content-limit-reached-alert">
        {contentLimits.isContentLimitReached
          ? contentLimits.contentLimit === 1
            ? `This envelope cannot have more than ${contentLimits.contentLimit} content. Remove some, or contact support if you need more.`
            : `This envelope cannot have more than ${contentLimits.contentLimit} contents. Remove some, or contact support if you need more.`
          : contentLimits.imageLimit === 1
            ? `This envelope cannot have more than ${contentLimits.imageLimit} image content. Remove some, or contact support if you need more.`
            : `This envelope cannot have more than ${contentLimits.imageLimit} image contents. Remove some, or contact support if you need more.`}
      </Notice>
    );
  }

  return (
    <>
      <div className={classes.buttons}>
        {contentButtonList.map((content) => (
          <button
            key={content.key}
            type="button"
            onClick={() => selectContent(content)}
            onMouseDown={() => selectContent(content)}
            data-selected={selectedContent?.key === content.key ? true : undefined}
            className={classes.button}
          >
            <p className={classes.buttonLabel}>
              <content.icon size={16} />
              {content.name}
            </p>
          </button>
        ))}
      </div>

      {selectedContent && (
        <div
          data-outside={!isContentWithinBounds || undefined}
          className={cn(classes.ghost, getRecipientColorStyles("green").base)}
          style={{
            top: coords.y,
            left: coords.x,
            height: contentBounds.height,
            width: contentBounds.width,
          }}
        >
          <span className={classes.ghostLabel}>{selectedContent.name}</span>
        </div>
      )}
    </>
  );
};

type BuildContentMetaOptions = {
  item: ContentDragDropItem;
  page: number;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
};

// Image contents preview at their page relative default size so the preview
// matches the box which gets created.
const resolveDragBounds = (item: ContentDragDropItem | null, $page: Element) => {
  if (item !== null && CONTENT_TYPE_DATA_CONTENT_TYPE[item.type] !== undefined) {
    const { width, height } = getBoundingClientRect($page);

    return {
      width: (width * CONTENT_IMAGE_DEFAULT_SIZE.width) / 100,
      height: (height * CONTENT_IMAGE_DEFAULT_SIZE.height) / 100,
    };
  }

  return {
    width: DEFAULT_WIDTH_PX,
    height: DEFAULT_HEIGHT_PX,
  };
};

const buildContentMeta = ({
  item,
  page,
  positionX,
  positionY,
  width,
  height,
}: BuildContentMetaOptions): TEnvelopeContentMeta => {
  const { type } = item;

  return match(type)
    .with(EnvelopeContentType.LINE, () => ({
      ...structuredClone(CONTENT_LINE_META_DEFAULT_VALUES),
      page,
      x1: positionX,
      x2: positionX + width,
      y1: positionY + height / 2,
      y2: positionY + height / 2,
    }))
    .with(EnvelopeContentType.IMAGE, () => ({
      ...structuredClone(CONTENT_IMAGE_META_DEFAULT_VALUES),
      page,
      // A fixed page relative default size, so whether the author has resized
      // the box can be told when an image is attached.
      positionX: positionX + width / 2 - CONTENT_IMAGE_DEFAULT_SIZE.width / 2,
      positionY: positionY + height / 2 - CONTENT_IMAGE_DEFAULT_SIZE.height / 2,
      ...CONTENT_IMAGE_DEFAULT_SIZE,
    }))
    .with(EnvelopeContentType.SHAPE, () => ({
      ...structuredClone(
        CONTENT_SHAPE_META_DEFAULT_VALUES_BY_SHAPE[
          item.shape ?? EnvelopeContentShapeType.RECTANGLE
        ],
      ),
      page,
      positionX,
      positionY,
      width,
      height,
    }))
    .with(EnvelopeContentType.TEXT, () => ({
      ...structuredClone(CONTENT_TEXT_META_DEFAULT_VALUES),
      text: "",
      page,
      positionX,
      positionY,
      width,
      height,
    }))
    .with(EnvelopeContentType.HIGHLIGHT, () => ({
      ...structuredClone(CONTENT_HIGHLIGHT_META_DEFAULT_VALUES),
      page,
      positionX,
      positionY,
      width,
      height,
    }))
    .exhaustive();
};
