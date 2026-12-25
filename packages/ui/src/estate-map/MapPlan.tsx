import { getTypeColor, listPoints } from "@graffiti/shared/estate-map/estate.ts";
import type { ShownMarker } from "@graffiti/shared/estate-map/estate.ts";
import type { Estate, Floor } from "@graffiti/shared/estate-map/map-file.ts";
import {
  getBayLines,
  getBounds,
  getCentre,
  getMiddle,
  getView,
  toLine,
  toPath,
} from "@graffiti/shared/estate-map/shapes.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import type { MouseEvent } from "react";

import { MapShape, Pin, PlaceName, TowerLabel } from "./MapShape.tsx";

import classes from "./estate-map.module.css";

type MapPlanProps = {
  estate: Estate;
  floor: Floor;
  /** The ones to show, on any floor. */
  markers: ReadonlyArray<ShownMarker>;
  pickedId: string | null;
  onPick: (id: string) => void;
  /** While something is being put on the map: pressing anywhere gives the point instead of picking. */
  onPlace?: ((at: Point) => void) | undefined;
};

/** One floor of the estate from straight above. */
export const MapPlan = ({ estate, floor, markers, pickedId, onPick, onPlace }: MapPlanProps) => {
  // Every floor takes the same view, so going between them keeps things in line.
  const { left, top, width, height } = getBounds(listPoints(estate));
  const isGround = floor.id === estate.floors[0]?.id;

  const onClickCapture = (event: MouseEvent<SVGSVGElement>) => {
    const toScreen = event.currentTarget.getScreenCTM();

    if (!onPlace || !toScreen) {
      return;
    }

    event.stopPropagation();

    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(toScreen.inverse());

    onPlace([Math.round(x), Math.round(y)]);
  };

  return (
    <svg
      viewBox={`${left - MARGIN} ${top - MARGIN} ${width + MARGIN * 2} ${height + MARGIN * 2}`}
      className={classes.plan}
      data-placing={onPlace ? true : undefined}
      role="group"
      aria-label={`Plan of the estate, ${floor.name}`}
      onClickCapture={onClickCapture}
    >
      <FloorBase floor={floor} isGround={isGround} />

      {estate.places
        .filter(({ floorId }) => floorId === floor.id)
        .map(({ id, name, kind, outline }) => {
          const bounds = getBounds(outline);

          return (
            <MapShape key={id} id={id} label={name} pickedId={pickedId} onPick={onPick}>
              <path d={toPath(outline)} className={classes.face} data-kind={kind} />
              <PlaceName
                at={getCentre(outline)}
                name={name}
                width={bounds.width}
                height={bounds.height}
              />
            </MapShape>
          );
        })}

      {isGround &&
        estate.towers.map((tower) => {
          const middle = getMiddle(tower.stacks.flatMap(({ outline }) => outline));

          return (
            <g key={tower.id} data-tower-picked={tower.id === pickedId || undefined}>
              {tower.cores?.map((core) => (
                <path key={toPath(core)} d={toPath(core)} className={classes.core} />
              ))}
              {tower.stacks.map(({ id, number, typeId, outline }) => {
                const [x, y] = getCentre(outline);
                // Away from the tower's middle, where its name usually is.
                const awayY = tower.labelAt ? 0 : Math.sign(y - middle[1]) * 5;

                return (
                  <MapShape
                    key={id}
                    id={id}
                    label={`Stack ${number}, ${tower.name}`}
                    pickedId={pickedId}
                    onPick={onPick}
                  >
                    <path
                      d={toPath(outline)}
                      className={classes.face}
                      data-type={getTypeColor(estate, typeId)}
                    />
                    <text x={x} y={y + awayY + 4} className={classes.stackNumber}>
                      {number}
                    </text>
                  </MapShape>
                );
              })}
              <MapShape id={tower.id} label={tower.name} pickedId={pickedId} onPick={onPick}>
                <TowerLabel at={tower.labelAt ?? middle} name={tower.name} />
              </MapShape>
            </g>
          );
        })}

      {markers
        .filter(({ floorId }) => floorId === floor.id)
        .map(({ id, label, kind, at, facing, isOverdue }) => (
          <MapShape key={id} id={id} label={label} pickedId={pickedId} onPick={onPick}>
            {facing !== undefined && (
              <path d={toPath(getView(at, facing))} className={classes.view} />
            )}
            <Pin at={at} kind={kind} isOverdue={isOverdue} />
          </MapShape>
        ))}
    </svg>
  );
};

type FloorBaseProps = {
  floor: Floor;
  isGround: boolean;
};

/** What a floor's places and towers sit on. */
const FloorBase = ({ floor, isGround }: FloorBaseProps) => (
  <>
    <path
      d={toPath(floor.outline)}
      className={classes.ground}
      data-indoors={isGround ? undefined : true}
    />
    {floor.roads.map((road) => (
      <path key={toLine(road)} d={toLine(road)} className={classes.road} />
    ))}
    {floor.paths.map((path) => (
      <path key={toLine(path)} d={toLine(path)} className={classes.path} />
    ))}
    {floor.bays.map(({ outline, count }) => {
      return (
        <path
          key={toPath(outline)}
          d={`${toPath(outline)}${getBayLines(outline, count).map(toLine).join("")}`}
          className={classes.bays}
        />
      );
    })}
    {floor.trees.map(({ at: [x, y], radius }) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r={radius} className={classes.tree} />
    ))}
  </>
);

const MARGIN = 24;
