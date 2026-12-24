import Konva from "konva";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from "react";

import type { PageRenderData } from "./envelope-render-provider";
import { useCurrentEnvelopeRender } from "./envelope-render-provider";

type RenderFunction = (props: { stage: Konva.Stage; pageLayer: Konva.Layer }) => void;

export const usePageRenderer = (renderFunction: RenderFunction, pageData: PageRenderData) => {
  const { pageWidth, pageHeight, scale, imageLoadingState, pageNumber } = pageData;

  const { areFieldsVisible } = useCurrentEnvelopeRender().viewerControls;

  const konvaContainer = useRef<HTMLDivElement>(null);

  const isReady = imageLoadingState === "loaded";

  const stage = useRef<Konva.Stage | null>(null);
  const pageLayer = useRef<Konva.Layer | null>(null);

  /**
   * Renderers which re-render groups outside of page creation and visibility
   * changes must call this after drawing, or the new groups ignore the
   * current visibility.
   */
  const applyFieldsVisibility = useCallback(() => {
    const layer = pageLayer.current;

    if (!layer) {
      return;
    }

    for (const group of layer.find(".field-group")) {
      group.visible(areFieldsVisible);
    }

    layer.batchDraw();
  }, [areFieldsVisible]);

  /**
   * The raw viewport with no scaling. Basically the actual PDF size.
   */
  const unscaledViewport = {
    scale: 1,
    width: pageWidth,
    height: pageHeight,
  };

  /**
   * The viewport scaled according to page width.
   */
  const scaledViewport = useMemo(
    () => ({
      scale,
      width: pageWidth * scale,
      height: pageHeight * scale,
    }),
    [pageWidth, pageHeight, scale],
  );

  const createStage = useEffectEvent((container: HTMLDivElement) => {
    stage.current = new Konva.Stage({
      container,
      id: `page-${pageNumber}`,
      width: scaledViewport.width,
      height: scaledViewport.height,
      scale: {
        x: scale,
        y: scale,
      },
    });

    // Create the main layer for interactive elements.
    pageLayer.current = new Konva.Layer();

    stage.current.add(pageLayer.current);

    renderFunction({
      stage: stage.current,
      pageLayer: pageLayer.current,
    });

    applyFieldsVisibility();

    void document.fonts.ready.then(() => {
      pageLayer.current?.batchDraw();
    });
  });

  useEffect(() => {
    const { current: container } = konvaContainer;

    if (!container || !isReady) {
      return;
    }

    createStage(container);

    return () => {
      stage.current?.destroy();
      stage.current = null;
    };
  }, [isReady, scaledViewport]);

  useEffect(() => {
    applyFieldsVisibility();
  }, [applyFieldsVisibility]);

  return {
    konvaContainer,
    stage,
    pageLayer,
    unscaledViewport,
    scaledViewport,
    areFieldsVisible,
    applyFieldsVisibility,
  };
};
