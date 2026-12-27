import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { EquipmentForMap } from "@graffiti/shared/equipment/equipment-for-map.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { Estate, Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EstateMap } from "@graffiti/ui/estate-map/EstateMap";
import { MapLocked } from "@graffiti/ui/estate-map/MapLocked";
import { VisuallyHidden } from "@mantine/core";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { RecordTags } from "../../client/tags/record-tags";
import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { formatEquipmentPath } from "../equipment/paths";
import { MAP_SETTINGS_PATH, OPEN_ON_MAP_PARAM } from "./paths";
import { readSavedMap } from "./read-saved-map";
import { EstateMapView } from "./views";

type MapPageProps = {
  /** The estate's map as a map file's text, or null before it's added. */
  file: string | null;
  equipment: ReadonlyArray<EquipmentForMap>;
};

/** The estate's map. It's locked until an admin adds one in the estate's settings. */
export const MapPage = ({ file, equipment }: MapPageProps) => {
  const { access } = useCurrentTeam();
  const estate = useMemo(() => (file === null ? null : readSavedMap(file)), [file]);

  return (
    <MapFrame>
      {estate ? (
        <SavedMap
          estate={estate}
          equipment={equipment}
          canAnnotate={hasPermission(access, "map.annotate")}
        />
      ) : (
        <MapLocked
          settingsHref={hasPermission(access, "map.manage") ? MAP_SETTINGS_PATH : undefined}
        />
      )}
    </MapFrame>
  );
};

const MapFrame = ({ children }: { children: ReactNode }) => (
  <TilesPage>
    <VisuallyHidden component="h1">Map</VisuallyHidden>
    {children}
  </TilesPage>
);

type SavedMapProps = {
  estate: Estate;
  equipment: ReadonlyArray<EquipmentForMap>;
  canAnnotate: boolean;
};

const SavedMap = ({ estate, equipment, canAnnotate }: SavedMapProps) => {
  const [searchParams] = useSearchParams();
  const { estateMap } = useFateClient().mutations;

  const onSave = async (marker: Marker, isNew: boolean) => {
    const save = isNew ? estateMap.addPin : estateMap.updatePin;

    try {
      await unwrapMutation(
        save({
          input: marker,
          view: EstateMapView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
    }
  };

  const onRemove = async (id: string) => {
    try {
      await unwrapMutation(
        estateMap.removePin({
          input: {
            id,
          },
          view: EstateMapView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t remove it. Try again.";
    }
  };

  return (
    <EstateMap
      estate={estate}
      equipment={
        equipment.length > 0
          ? equipment.map((each) => ({
              ...each,
              href: formatEquipmentPath(each.id),
              isOverdue: false,
            }))
          : undefined
      }
      key={searchParams.get(OPEN_ON_MAP_PARAM)}
      renderDetails={({ id }) => <RecordTags key={id} kind="Map" recordId={id} />}
      openOn={searchParams.get(OPEN_ON_MAP_PARAM)}
      isReadOnly={!canAnnotate}
      onSave={onSave}
      onRemove={onRemove}
    />
  );
};
