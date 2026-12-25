import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { parseMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Estate, Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EstateMap } from "@graffiti/ui/estate-map/EstateMap";
import { Button, VisuallyHidden } from "@mantine/core";
import { MapTrifoldIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { ImportMap } from "./import-map";
import type { MapPinInput } from "./schema";
import { EstateMapView } from "./views";

type MapPageProps = {
  /** The estate's map as a map file's text, or null before there is one. */
  file: string | null;
  /** The first map was imported, so the page has to ask for it. */
  onImported: () => Promise<void>;
};

/** The estate's map, or the import of one. */
export const MapPage = ({ file, onImported }: MapPageProps) => {
  const { access } = useCurrentTeam();
  const canManage = hasPermission(access, "map.manage");
  const [isReplacing, setIsReplacing] = useState(false);
  const estate = useMemo(() => (file === null ? null : readSavedMap(file)), [file]);

  if (!estate && !canManage) {
    return (
      <MapFrame>
        <EmptyNote icon={MapTrifoldIcon} bordered>
          The estate’s map isn’t here yet. An admin can import it.
        </EmptyNote>
      </MapFrame>
    );
  }

  if (!estate || isReplacing) {
    return (
      <MapFrame>
        <ImportMap
          current={estate}
          onCancel={estate ? () => setIsReplacing(false) : undefined}
          onImported={async () => {
            await onImported();
            setIsReplacing(false);
          }}
        />
      </MapFrame>
    );
  }

  return (
    <MapFrame>
      <SavedMap
        estate={estate}
        canAnnotate={hasPermission(access, "map.annotate")}
        onReplace={canManage ? () => setIsReplacing(true) : undefined}
      />
    </MapFrame>
  );
};

const MapFrame = ({ children }: { children: ReactNode }) => (
  <TilesPage isWide>
    <VisuallyHidden component="h1">Map</VisuallyHidden>
    {children}
  </TilesPage>
);

type SavedMapProps = {
  estate: Estate;
  canAnnotate: boolean;
  onReplace: (() => void) | undefined;
};

const SavedMap = ({ estate, canAnnotate, onReplace }: SavedMapProps) => {
  const { estateMap } = useFateClient().mutations;

  const onSave = async (marker: Marker, isNew: boolean) => {
    const save = isNew ? estateMap.addPin : estateMap.updatePin;

    try {
      await unwrapMutation(
        save({
          input: toPinInput(marker),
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
      isReadOnly={!canAnnotate}
      onSave={onSave}
      onRemove={onRemove}
      actions={
        onReplace && (
          <Button
            variant="subtle"
            size="xs"
            leftSection={<UploadSimpleIcon size={14} />}
            onClick={onReplace}
          >
            Replace map
          </Button>
        )
      }
    />
  );
};

const toPinInput = ({ kind, equipmentId: _, ...marker }: Marker): MapPinInput => ({
  ...marker,
  kind: kind === "camera" ? "camera" : "note",
});

/** The server only saves a map that passes the same checks, so one that can't be read is a fault. */
const readSavedMap = (file: string) => {
  const { estate, problems } = parseMapFile(file);

  if (!estate) {
    throw new Error(`The saved map can't be read: ${problems[0]}`);
  }

  return estate;
};
