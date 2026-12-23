import type {
  ContentImageStatus,
  ContentImageStatusMap,
} from "@graffiti/shared/content-renderer/content-image-status.ts";
import type {
  ContentImageMap,
  ContentImageSource,
} from "@graffiti/shared/content-renderer/content-renderer.ts";
import type { EnvelopeContent } from "@graffiti/shared/records/rows.ts";
import { getDataContentIds } from "@graffiti/shared/utils/envelope-content.ts";
import { getDataContentImageUrl } from "@graffiti/shared/utils/envelope-download.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { useEffect, useMemo, useRef, useState } from "react";

import { loadContentImage } from "../load-content-image.ts";
import type { ContentImageDetails } from "../load-content-image.ts";
import { useLatestRef } from "./use-latest-ref.ts";

export type ContentImages = {
  images: ContentImageMap;

  details: ReadonlyMap<string, ContentImageDetails>;

  loadingStatuses: ContentImageStatusMap;

  /**
   * Nothing is loaded for a sealed envelope since its contents are imprinted
   * on the PDF, so consumers need this to tell an image which is still on its
   * way from one which is never coming.
   */
  requestedDataContentIds: ReadonlySet<string>;

  setImage: (
    dataContentId: string,
    image: ContentImageSource,
    details: ContentImageDetails,
  ) => void;
};

type UseContentImagesOptions = {
  envelopeId: string;

  envelopeItemId: string | null;

  contents: Array<Pick<EnvelopeContent, "envelopeItemId" | "dataContentId">>;
  token: string | undefined;
};

type ContentImagesState = {
  images: Map<string, ContentImageSource>;
  details: Map<string, ContentImageDetails>;
  loadingStatuses: Map<string, ContentImageStatus>;
};

const createEmptyState = (): ContentImagesState => ({
  images: new Map(),
  details: new Map(),
  loadingStatuses: new Map(),
});

/**
 * Images are kept across item switches and only closed on unmount, since a
 * Konva node may still draw an image until its stage is destroyed and drawing
 * a closed bitmap throws.
 */
export const useContentImages = ({
  envelopeId,
  envelopeItemId,
  contents,
  token,
}: UseContentImagesOptions): ContentImages => {
  const [state, setState] = useState<ContentImagesState>(createEmptyState);

  const loadingStatusesRef = useLatestRef(state.loadingStatuses);
  const imagesRef = useLatestRef(state.images);

  // Bumped on unmount so a load started under a previous mount discards its
  // result rather than writing into state which has since been cleared.
  const mountIdRef = useRef(0);

  const requestedDataContentIdsKey = getDataContentIds(
    contents.filter((content) => content.envelopeItemId === envelopeItemId),
  )
    .sort()
    .join(",");

  // Built from the key so an edit that leaves the images alone keeps the same array.
  const requestedDataContentIds = useMemo(
    () => (requestedDataContentIdsKey ? requestedDataContentIdsKey.split(",") : []),
    [requestedDataContentIdsKey],
  );

  useEffect(() => {
    const unrequestedDataContentIds = requestedDataContentIds.filter(
      (dataContentId) => !loadingStatusesRef.current.has(dataContentId),
    );

    if (unrequestedDataContentIds.length === 0) {
      return;
    }

    const mountId = mountIdRef.current;

    setState((prev) => ({
      ...prev,
      loadingStatuses: setDataContentStatuses(
        prev.loadingStatuses,
        unrequestedDataContentIds,
        "loading",
      ),
    }));

    for (const dataContentId of unrequestedDataContentIds) {
      void loadContentImage(getDataContentImageUrl({ envelopeId, dataContentId, token }))
        .then(({ image, details }) => {
          if (mountIdRef.current !== mountId) {
            closeImage(image);
            return;
          }

          setState((prev) => ({
            images: new Map(prev.images).set(dataContentId, image),
            details: new Map(prev.details).set(dataContentId, details),
            loadingStatuses: setDataContentStatuses(
              prev.loadingStatuses,
              [dataContentId],
              "loaded",
            ),
          }));
        })
        .catch((error: unknown) => {
          if (mountIdRef.current !== mountId) {
            return;
          }

          logger.error({ err: error }, `Failed to load content image ${dataContentId}`);

          setState((prev) => ({
            ...prev,
            loadingStatuses: setDataContentStatuses(
              prev.loadingStatuses,
              [dataContentId],
              "failed",
            ),
          }));
        });
    }
  }, [envelopeId, requestedDataContentIds, token, loadingStatusesRef]);

  useEffect(() => {
    return () => {
      mountIdRef.current += 1;

      for (const image of imagesRef.current.values()) {
        closeImage(image);
      }

      // Reset the mirrors so a strict mode remount reloads everything rather
      // than reusing closed images.
      imagesRef.current = new Map();
      loadingStatusesRef.current = new Map();

      setState(createEmptyState());
    };
  }, [imagesRef, loadingStatusesRef]);

  const setImage = (
    dataContentId: string,
    image: ContentImageSource,
    details: ContentImageDetails,
  ) => {
    setState((prev) => ({
      images: new Map(prev.images).set(dataContentId, image),
      details: new Map(prev.details).set(dataContentId, details),
      loadingStatuses: setDataContentStatuses(prev.loadingStatuses, [dataContentId], "loaded"),
    }));
  };

  return {
    images: state.images,
    details: state.details,
    loadingStatuses: state.loadingStatuses,

    requestedDataContentIds: new Set(requestedDataContentIds),
    setImage,
  };
};

const setDataContentStatuses = (
  loadingStatuses: Map<string, ContentImageStatus>,
  dataContentIds: Array<string>,
  status: ContentImageStatus,
) => {
  const remappedLoadingStatuses = new Map(loadingStatuses);

  for (const dataContentId of dataContentIds) {
    remappedLoadingStatuses.set(dataContentId, status);
  }

  return remappedLoadingStatuses;
};

const closeImage = (image: ContentImageSource) => {
  if ("close" in image) {
    image.close();
  }
};
