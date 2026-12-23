import { IconContext } from "@phosphor-icons/react";
import type { Icon, IconProps } from "@phosphor-icons/react";
import { forwardRef, useContext, useId } from "react";

/**
 * A glyph drawn on Phosphor's 256 grid as center lines, so one drawing serves every weight, as
 * Phosphor's own do. Follow the size rule in the icons skill: ink inside 24 to 232, corners of 8
 * at the center line, and parallel strokes 40 apart.
 */
export interface GlyphDrawing {
  /** Center lines, stroked at the weight's width. */
  outline: string;
  /** Center lines inside `shape`, cut out of it in fill. Empty when it has none. */
  detail: string;
  /** The area duotone tints and fill makes solid. */
  shape: string;
}

/** Phosphor's stroke widths on its 256 grid. Fill and duotone stroke at regular's. */
const STROKE_WIDTHS = { thin: 8, light: 12, regular: 16, bold: 24 } as const;

/**
 * A glyph of the app's own as a Phosphor icon, for a concept Phosphor has no icon for. It takes
 * the same props and reads `IconContext`, so a `Mark` or any other provider sizes and weights it,
 * with its own props winning. Duotone is regular over the shape at 20%; fill makes the shape
 * solid and cuts its detail out.
 */
export function drawnIcon(name: string, glyph: GlyphDrawing): Icon {
  const DrawnIcon = forwardRef<SVGSVGElement, IconProps>(function DrawnIcon(
    { size, color, weight, mirrored, alt, children, ...props },
    ref,
  ) {
    const context = useContext(IconContext);
    const mask = useId().replaceAll(/[^\w-]/g, "");
    const drawn = weight ?? context.weight ?? "regular";
    const ink = color ?? context.color ?? "currentColor";
    const strokes = {
      fill: "none",
      stroke: ink,
      strokeWidth: drawn === "fill" || drawn === "duotone" ? 16 : STROKE_WIDTHS[drawn],
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as const;
    const across = size ?? context.size ?? "1em";
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        width={across}
        height={across}
        transform={(mirrored ?? context.mirrored) ? "scale(-1, 1)" : undefined}
        role={alt ? "img" : undefined}
        aria-hidden={alt ? undefined : true}
        {...props}
      >
        {alt ? <title>{alt}</title> : null}
        {children}
        {drawn === "duotone" ? <path d={glyph.shape} fill={ink} opacity={0.2} /> : null}
        {drawn === "fill" ? (
          <>
            <mask id={`${mask}-shape`}>
              <rect width={256} height={256} fill="white" />
              <path d={glyph.detail} {...strokes} stroke="black" />
            </mask>
            <mask id={`${mask}-detail`}>
              <rect width={256} height={256} fill="white" />
              <path d={glyph.shape} fill="black" />
            </mask>
            <path d={glyph.shape} fill={ink} mask={`url(#${mask}-shape)`} />
            <path d={glyph.detail} {...strokes} mask={`url(#${mask}-detail)`} />
          </>
        ) : (
          <path d={glyph.detail} {...strokes} />
        )}
        <path d={glyph.outline} {...strokes} />
      </svg>
    );
  });
  DrawnIcon.displayName = name;
  return DrawnIcon;
}

/**
 * An icon that never draws heavier than regular, for a glyph whose strokes sit too close to stay
 * apart at bold. A small `Mark` and a row status draw their icons bold; this one draws regular
 * there.
 */
export function atMostRegular(name: string, Inner: Icon): Icon {
  const Capped = forwardRef<SVGSVGElement, IconProps>(function Capped(props, ref) {
    const context = useContext(IconContext);
    const weight = props.weight ?? context.weight ?? "regular";
    return <Inner ref={ref} {...props} weight={weight === "bold" ? "regular" : weight} />;
  });
  Capped.displayName = name;
  return Capped;
}
