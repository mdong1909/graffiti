import { PDF_VIEWER_PAGE_SELECTOR } from "@graffiti/shared/constants/pdf-viewer.ts";
import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { FIELD_META_DEFAULT_VALUES } from "@graffiti/shared/types/field-meta.ts";
import { FIELD_BUTTON_SELECTOR } from "@graffiti/ui/signing/FieldsPanel";
import { useEffect, useEffectEvent, useState } from "react";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { findPlaceNear, getNewFieldBox, getNewFieldSize } from "./place-field";

type Point = { x: number; y: number };

/**
 * Puts new fields on the pages: dragged there from a button, or picked with a click and placed with the next.
 *
 * With a mouse, and for a tap on the page, it places on `mouseup`, which reaches the window after the canvas
 * has handled the click and dropped its selection, so the new field ends up selected. A touch dragged from a
 * button sends no mouse events, so that one places on `pointerup`.
 */
export const useFieldPlacement = (envelopeItemId: string | null) => {
  const { editorFields, setIsPlacingItem } = useCurrentEnvelopeEditor();

  const [picked, setPicked] = useState<FieldType | null>(null);
  const [point, setPoint] = useState<Point | null>(null);

  const isPlacing = picked !== null;

  // Lets the canvas get its selection out of the way of the click that places the field.
  useEffect(() => {
    setIsPlacingItem(isPlacing);

    return () => setIsPlacingItem(false);
  }, [isPlacing, setIsPlacingItem]);

  const stop = () => {
    setPicked(null);
    setPoint(null);
  };

  const place = (type: FieldType, page: Element, at: Point) => {
    const recipient = editorFields.selectedRecipient;

    if (!recipient || !envelopeItemId) {
      return;
    }

    editorFields.addField({
      envelopeItemId,
      type,
      page: Number(page.getAttribute("data-page-number")),
      recipientId: recipient.id,
      ...getNewFieldBox(page.getBoundingClientRect(), at),
      fieldMeta: structuredClone(FIELD_META_DEFAULT_VALUES[type]),
    });
  };

  const putDown = (at: Point) => {
    // Not the event's target: a touch keeps sending events to where it began.
    const under = document.elementsFromPoint(at.x, at.y);

    if (!picked || under[0]?.closest(FIELD_BUTTON_SELECTOR)) {
      return;
    }

    const page = under.find((element) => element.matches(PDF_VIEWER_PAGE_SELECTOR));

    if (page) {
      place(picked, page, at);
    }

    stop();
  };

  const onMouseUp = useEffectEvent((event: MouseEvent) => {
    putDown({ x: event.clientX, y: event.clientY });
  });

  const onPointerUp = useEffectEvent((event: PointerEvent) => {
    if (isTouchFromButton(event)) {
      putDown({ x: event.clientX, y: event.clientY });
    }
  });

  // The browser took the touch to scroll the row of buttons.
  const onPointerCancel = useEffectEvent((event: PointerEvent) => {
    if (isTouchFromButton(event)) {
      stop();
    }
  });

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape") {
      stop();
    }
  });

  useEffect(() => {
    if (!isPlacing) {
      return;
    }

    const onPointerMove = (event: PointerEvent) => setPoint({ x: event.clientX, y: event.clientY });

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isPlacing]);

  return {
    picked,
    /** Where the picked field is being held, once the pointer has moved. */
    held: picked && point ? { type: picked, point, size: getSizeAt(point) } : null,
    pick: setPicked,
    placeInView: (type: FieldType) => {
      stop();

      const pages = getPages();
      const nearest = findPlaceNear(
        pages.map((page) => page.getBoundingClientRect()),
        window.innerHeight / 2,
      );

      if (nearest) {
        place(type, pages[nearest.pageIndex], nearest.point);
      }
    },
  };
};

const isTouchFromButton = ({ pointerType, target }: PointerEvent) =>
  pointerType === "touch" &&
  target instanceof Element &&
  target.closest(FIELD_BUTTON_SELECTOR) !== null;

const getPages = () => [...document.querySelectorAll(PDF_VIEWER_PAGE_SELECTOR)];

const getSizeAt = ({ y }: Point) => {
  const pages = getPages().map((page) => page.getBoundingClientRect());
  const page = pages.find(({ bottom }) => bottom > y) ?? pages.at(-1);

  return getNewFieldSize(page?.width ?? 0);
};
