import { toFramePoint, usePlanView } from "@graffiti/client/estate-map/usePlanView.ts";
import { getTypeColor, listPoints } from "@graffiti/shared/estate-map/estate.ts";
import type { ShownMarker } from "@graffiti/shared/estate-map/estate.ts";
import type { Estate, Floor } from "@graffiti/shared/estate-map/map-file.ts";
import {
  fromFrame,
  getFrameMiddle,
  MAX_SCALE,
  MIN_SCALE,
} from "@graffiti/shared/estate-map/plan-view.ts";
import type { PlanFrame } from "@graffiti/shared/estate-map/plan-view.ts";
import {
  getBayLines,
  getBounds,
  getCentre,
  getMiddle,
  getView,
  toLine,
  toPath,
  turnPoint,
} from "@graffiti/shared/estate-map/shapes.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import { ActionIcon, Tooltip } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  FrameCornersIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { memo, useMemo, useState } from "react";
import type { FocusEvent, MouseEvent } from "react";

import { MapShape, Pin, PlaceName, TowerLabel, Upright } from "./MapShape.tsx";

import classes from "./estate-map.module.css";

type MapPlanProps = {
  estate: Estate;
  floor: Floor;
  /** The ones to show, on any floor. */
  markers: ReadonlyArray<ShownMarker>;
  /** Comes into sight when it changes to something that isn't. */
  pickedId: string | null;
  onPick: (id: string) => void;
  /** While something is being put on the map: pressing anywhere gives the point instead of picking. */
  onPlace?: ((at: Point) => void) | undefined;
};

/** One floor of the estate from straight above, to drag, zoom and turn. */
export const MapPlan = ({ estate, floor, markers, pickedId, onPick, onPlace }: MapPlanProps) => {
  // Every floor takes the same frame and view, so going between them keeps things in line.
  const frame = useMemo(() => getFrame(estate), [estate]);
  const plan = usePlanView(frame);
  const { view, isWhole, isDragging } = plan;

  const [shownId, setShownId] = useState(pickedId);

  if (shownId !== pickedId) {
    const spot = findPickedSpot(estate, markers, pickedId);

    setShownId(pickedId);

    if (spot) {
      plan.reveal(spot);
    }
  }

  const [middleX, middleY] = getFrameMiddle(frame);
  // Names and pins stop growing at their own size, so zooming in makes room between them.
  const labelSize = Math.min(1, Math.max(SMALLEST_LABEL, plan.pixelsPerUnit)) / plan.pixelsPerUnit;

  const onClickCapture = (event: MouseEvent<SVGSVGElement>) => {
    if (plan.endedDrag() && event.detail > 0) {
      event.stopPropagation();

      return;
    }

    if (!onPlace) {
      return;
    }

    event.stopPropagation();

    const [x, y] = fromFrame(view, frame, toFramePoint(event.currentTarget, event));

    onPlace([Math.round(x), Math.round(y)]);
  };

  // The browser can't scroll to a shape that's out of sight here.
  const onFocus = (event: FocusEvent<SVGSVGElement>) => {
    if (!event.target.matches(":focus-visible")) {
      return;
    }

    const { left, top, width, height } = event.target.getBoundingClientRect();
    const middle = { clientX: left + width / 2, clientY: top + height / 2 };

    plan.reveal(fromFrame(view, frame, toFramePoint(event.currentTarget, middle)));
  };

  const controls: ReadonlyArray<PlanControl> = [
    {
      label: "Zoom out",
      keys: "−",
      icon: MagnifyingGlassMinusIcon,
      onClick: plan.zoomOut,
      isDisabled: view.scale <= MIN_SCALE,
    },
    {
      label: "Zoom in",
      keys: "+",
      icon: MagnifyingGlassPlusIcon,
      onClick: plan.zoomIn,
      isDisabled: view.scale >= MAX_SCALE,
    },
    { label: "Turn left", keys: "[", icon: ArrowCounterClockwiseIcon, onClick: plan.turnLeft },
    { label: "Turn right", keys: "]", icon: ArrowClockwiseIcon, onClick: plan.turnRight },
    {
      label: "Whole map",
      keys: "0",
      icon: FrameCornersIcon,
      onClick: plan.showWhole,
      isDisabled: isWhole,
    },
  ];

  return (
    <div className={classes.map}>
      <svg
        ref={plan.svg}
        viewBox={`${frame.left} ${frame.top} ${frame.width} ${frame.height}`}
        className={classes.plan}
        data-placing={onPlace ? true : undefined}
        data-dragging={isDragging || undefined}
        data-whole={isWhole || undefined}
        role="group"
        aria-label={`Plan of the estate, ${floor.name}`}
        {...plan.handlers}
        // Two quick presses pick a stack or put something down before they zoom.
        onDoubleClick={(event) => {
          if (!onPlace && !isOnShape(event.target)) {
            plan.handlers.onDoubleClick(event);
          }
        }}
        onClickCapture={onClickCapture}
        onFocus={onFocus}
      >
        <g
          transform={`translate(${middleX} ${middleY}) rotate(${view.degrees}) scale(${view.scale}) translate(${-view.middle[0]} ${-view.middle[1]})`}
        >
          <PlanDrawing
            estate={estate}
            floor={floor}
            markers={markers}
            pickedId={pickedId}
            onPick={onPick}
            degrees={view.degrees}
            labelSize={labelSize}
          />
        </g>
      </svg>
      <div className={classes.controls}>
        {controls.map(({ label, keys, icon: ControlIcon, onClick, isDisabled = false }) => (
          <Tooltip key={label} label={`${label} (${keys})`} disabled={isDisabled}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size={36}
              aria-label={label}
              disabled={isDisabled}
              onClick={onClick}
            >
              <ControlIcon size={18} />
            </ActionIcon>
          </Tooltip>
        ))}
      </div>
    </div>
  );
};

type PlanDrawingProps = Omit<MapPlanProps, "onPlace"> & {
  degrees: number;
  labelSize: number;
};

/** Kept while the map is only dragged, which happens many times a second. */
const PlanDrawing = memo(
  ({ estate, floor, markers, pickedId, onPick, degrees, labelSize }: PlanDrawingProps) => {
    const isGround = floor.id === estate.floors[0]?.id;

    return (
      <>
        <FloorBase floor={floor} isGround={isGround} />

        {estate.places
          .filter(({ floorId }) => floorId === floor.id)
          .map(({ id, name, kind, outline }) => {
            const centre = getCentre(outline);
            const room = getBounds(outline.map((point) => turnPoint(point, degrees, centre)));

            return (
              <MapShape key={id} id={id} label={name} pickedId={pickedId} onPick={onPick}>
                <path d={toPath(outline)} className={classes.face} data-kind={kind} />
                <Upright at={centre} degrees={degrees} size={labelSize}>
                  <PlaceName
                    name={name}
                    width={room.width / labelSize}
                    height={room.height / labelSize}
                  />
                </Upright>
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
                      {labelSize < LARGEST_NUMBER && (
                        <Upright at={[x, y + awayY]} degrees={degrees} size={labelSize}>
                          <text y={4} className={classes.stackNumber}>
                            {number}
                          </text>
                        </Upright>
                      )}
                    </MapShape>
                  );
                })}
                <MapShape id={tower.id} label={tower.name} pickedId={pickedId} onPick={onPick}>
                  <Upright at={tower.labelAt ?? middle} degrees={degrees} size={labelSize}>
                    <TowerLabel name={tower.name} />
                  </Upright>
                </MapShape>
              </g>
            );
          })}

        {markers
          .filter(({ floorId }) => floorId === floor.id)
          .map(({ id, label, kind, icon, at, facing, isOverdue }) => (
            <MapShape key={id} id={id} label={label} pickedId={pickedId} onPick={onPick}>
              {facing !== undefined && (
                <path d={toPath(getView(at, facing))} className={classes.view} />
              )}
              <Upright at={at} degrees={degrees} size={labelSize}>
                <Pin kind={kind} icon={icon} isOverdue={isOverdue} />
              </Upright>
            </MapShape>
          ))}
      </>
    );
  },
);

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

const getFrame = (estate: Estate): PlanFrame => {
  const { left, top, width, height } = getBounds(listPoints(estate));

  return {
    left: left - MARGIN,
    top: top - MARGIN,
    width: width + MARGIN * 2,
    height: height + MARGIN * 2,
  };
};

/** The middle of what's picked, on any floor. */
const findPickedSpot = (
  { places, towers }: Estate,
  markers: ReadonlyArray<ShownMarker>,
  pickedId: string | null,
): Point | null => {
  const marker = markers.find(({ id }) => id === pickedId);

  if (marker) {
    return marker.at;
  }

  const tower = towers.find(({ id }) => id === pickedId);

  if (tower) {
    return tower.labelAt ?? getMiddle(tower.stacks.flatMap(({ outline }) => outline));
  }

  const shape = [...places, ...towers.flatMap(({ stacks }) => stacks)].find(
    ({ id }) => id === pickedId,
  );

  return shape ? getCentre(shape.outline) : null;
};

const isOnShape = (target: EventTarget) =>
  target instanceof Element && target.closest('[role="button"]') !== null;

type PlanControl = {
  label: string;
  keys: string;
  icon: Icon;
  onClick: () => void;
  isDisabled?: boolean;
};

const MARGIN = 24;

/** Names on a phone's whole map are this much of their own size. Smaller can't be read. */
const SMALLEST_LABEL = 0.7;

/** Against the map. A stack's number that's any larger runs into the ones beside it. */
const LARGEST_NUMBER = 1.3;
