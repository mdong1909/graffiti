import { PlayCircleIcon, VideoCameraSlashIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { Camera, Happening, Moment, Scene } from "./cameras";

import classes from "./camera-picture.module.css";

/** What a camera sends now, drawn: a sketch never shows real footage. */
export const LivePicture = ({ camera }: { camera: Camera }) => {
  if (camera.offlineSince !== undefined) {
    return (
      <div className={classes.frame}>
        <div className={classes.offline}>
          <VideoCameraSlashIcon size={24} />
          No picture since {camera.offlineSince}
        </div>
      </div>
    );
  }

  return (
    <div className={classes.frame}>
      <SceneDrawing
        label={`Live picture from ${camera.name}`}
        scene={camera.scene}
        happening={camera.scene === "lobby" ? "none" : "person"}
        isMoving
      />
      <span className={classes.live}>Live</span>
      <span className={classes.time}>14:06</span>
    </div>
  );
};

type ClipPictureProps = {
  moment: Moment;
  camera: Camera;
};

/** The first frame of a saved clip. */
export const ClipPicture = ({ moment, camera }: ClipPictureProps) => (
  <div className={classes.frame}>
    {moment.clipLength === null ? (
      <div className={classes.offline}>
        <VideoCameraSlashIcon size={24} />
        No video
      </div>
    ) : (
      <>
        <SceneDrawing
          label={`Clip from ${camera.name}: ${moment.title}`}
          scene={camera.scene}
          happening={moment.happening}
        />
        <span className={classes.play}>
          <PlayCircleIcon size={40} weight="fill" />
        </span>
        <span className={classes.time}>{moment.clipLength}</span>
      </>
    )}
  </div>
);

type SceneDrawingProps = {
  label: string;
  scene: Scene;
  happening: Happening;
  isMoving?: boolean;
};

const SceneDrawing = ({ label, scene, happening, isMoving = false }: SceneDrawingProps) => (
  <svg
    className={classes.scene}
    viewBox="0 0 320 180"
    preserveAspectRatio="xMidYMid slice"
    role="img"
    aria-label={label}
  >
    <rect width="320" height="180" fill="#3a4448" />
    {SCENERY[scene]}
    <g className={isMoving ? classes.moving : undefined}>{HAPPENINGS[happening]}</g>
  </svg>
);

const SCENERY: Record<Scene, ReactNode> = {
  gate: (
    <>
      <path d="M0 70H320V180H0Z" fill="#596468" />
      <path d="M120 70H200L290 180H30Z" fill="#737f83" />
      <path d="M20 40h50v55H20Z" fill="#8c979a" />
      <path d="M70 84h170v5H70Z" fill="#e2b35c" />
    </>
  ),
  pool: (
    <>
      <path d="M0 55H320V180H0Z" fill="#8a8578" />
      <path d="M70 75H260L310 165H15Z" fill="#3e8296" />
      <path d="M88 95H270M60 120H285M40 145H298" stroke="#5fa3b5" strokeWidth="2" />
    </>
  ),
  playground: (
    <>
      <path d="M0 65H320V180H0Z" fill="#5d7355" />
      <path d="M60 120 90 60h10l60 70h-14L98 76l-24 44Z" fill="#c98a55" />
      <path
        d="M200 60h70M205 60v65M265 60v65M225 60v45M245 60v45"
        stroke="#b9c3c5"
        strokeWidth="4"
      />
    </>
  ),
  lobby: (
    <>
      <path d="M0 110H320V180H0Z" fill="#6e7270" />
      <path d="M110 30h100v90H110Z" fill="#98a1a3" />
      <path d="M160 30v90" stroke="#59656a" strokeWidth="3" />
      <path d="M225 68h8v16h-8Z" fill="#e2b35c" />
    </>
  ),
  ramp: (
    <>
      <path d="M0 0H320V60H0Z" fill="#2b3235" />
      <path d="M110 50H210L300 180H20Z" fill="#6b7679" />
      <path d="M160 60v24M160 100v28M160 146v34" stroke="#d6d9d4" strokeWidth="4" />
    </>
  ),
  bays: (
    <>
      <path d="M0 60H320V180H0Z" fill="#596468" />
      <path
        d="M40 180 90 70M120 180 135 70M200 180 185 70M280 180 230 70"
        stroke="#d6d9d4"
        strokeWidth="3"
      />
    </>
  ),
};

const HAPPENINGS: Record<Happening, ReactNode> = {
  person: (
    <g fill="#1d2528">
      <circle cx="140" cy="98" r="7" />
      <path d="M131 108h18l3 30h-7v18h-10v-18h-7Z" />
    </g>
  ),
  vehicle: (
    <>
      <path d="M115 125v-22l18-20h58l16 20v22Z" fill="#e4e8e8" />
      <path d="m126 102 11-14h50l10 14Z" fill="#35434a" />
      <circle cx="135" cy="126" r="9" fill="#1d2528" />
      <circle cx="188" cy="126" r="9" fill="#1d2528" />
    </>
  ),
  item: <path d="m122 82 62-8 8 62-62 8Z" fill="#d8cdb8" stroke="#a89c85" strokeWidth="4" />,
  none: null,
};
