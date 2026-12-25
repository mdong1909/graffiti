import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { writeMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { MapSection } from "@graffiti/ui/estate-map/MapSection";
import { useMemo } from "react";
import { useFateClient, useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { useSession } from "../../client/auth/session";
import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { readSavedMap } from "./read-saved-map";
import { EstateMapView, mapRequest } from "./views";

/** The estate's map, in its settings. Only for someone who may add and replace it. */
export const MapSettings = ({ mode }: { mode: FatePageMode }) => {
  const { estateMap } = usePageRequest(mapRequest(), { mode });
  const refetch = useRefetch(mapRequest());
  const map = useView(EstateMapView, estateMap);
  const file = map?.file ?? null;

  const fate = useFateClient();
  const { refreshSession } = useSession();

  const estate = useMemo(() => (file === null ? null : readSavedMap(file)), [file]);

  const onImport = async (next: Estate) => {
    try {
      await unwrapMutation(
        fate.mutations.estateMap.import({
          input: {
            file: writeMapFile(next),
          },
          view: EstateMapView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t save the map. Try again.";
    }

    // The session says whether there is a map, which takes the lock off the tool.
    await Promise.all([refetch(), refreshSession()]);
  };

  return <MapSection estate={estate} onImport={onImport} />;
};
