import { VOID_DARK, VOID_GRAY, VOID_INK, VOID_SURFACES } from "@graffiti/shared/theme/bases.ts";
import {
  ASKS_COLOR,
  BRAND_COLOR,
  POSITIVE_COLOR,
  readableText,
  readableTextIn,
  tint,
  tintText,
  tintTextIn,
  TOOL_COLORS,
} from "@graffiti/shared/theme/color.ts";
import { orange, plum, spruce } from "@graffiti/shared/theme/palette.ts";
import {
  Accordion,
  ActionIcon,
  Alert,
  Anchor,
  Avatar,
  Badge,
  Button,
  PasswordInput,
  Card,
  Checkbox,
  CheckboxIndicator,
  Code,
  createTheme,
  DEFAULT_THEME,
  defaultVariantColorsResolver,
  getFontSize,
  HoverCard,
  Input,
  InputDescription,
  InputError,
  InputWrapper,
  Kbd,
  Mark,
  Menu,
  Modal,
  NavLink,
  Pagination,
  Popover,
  Radio,
  RadioCard,
  rem,
  parseThemeColor,
  Stepper,
  Switch,
  TabsList,
  Tooltip,
  virtualColor,
} from "@mantine/core";
import type {
  CSSVariablesResolver,
  MantineColorsTuple,
  MantineTheme,
  VariantColorsResolver,
} from "@mantine/core";
import { CaretRightIcon } from "@phosphor-icons/react";
import { createElement } from "react";

import { TABS_ROW } from "./tabsRow.ts";

import alertClasses from "./Alert.module.css";
import buttonClasses from "./Button.module.css";
import inputErrorClasses from "./InputError.module.css";
import kbdClasses from "./Kbd.module.css";
import modalClasses from "./Modal.module.css";
import navLinkClasses from "./NavLink.module.css";

/*
 * The Mantine theme Graffiti-style apps share: stock Mantine behavior with VoidZero's palette and
 * Inter and Fira Code, laid out the way Cloudflare's Kumo design system lays out product UI
 * (type scale, radius, and white panels on a faint canvas). It is deliberately
 * tokens-first so every tool gets the same look from plain Mantine components.
 * Add component CSS here only as a last resort.
 *
 * Colours come from the voidzero-theme package. Each tuple notes which shades
 * are real VoidZero values; the others are interpolated between them.
 * See https://mantine.dev/theming/theme-object/
 */

/** VoidZero's purple, kept as a named color. 4 is VoidZero "vite", 6 is "electric". */
const electric: MantineColorsTuple = [
  "#f5f1ff",
  "#e4dcff",
  "#d3c6ff",
  "#c3b0ff",
  "#b39aff",
  "#8c71ff",
  "#6c3bff",
  "#552cd3",
  "#401da9",
  "#2b0f80",
];

// Void's neutrals, the gray and dark shades, live with the other bases in `bases.ts`.
const gray = VOID_GRAY;
const dark = VOID_DARK;

const inkLight = VOID_INK.light;

/**
 * @deprecated `color="profile"` is the page's accent now: leave `color` out. Inside a
 * `PageAccent` it reads the accent's shades (`theme.css`); these neutral ones are what it reads as
 * outside one.
 */
const profile: MantineColorsTuple = [
  "#f4f4f5",
  "#e8e8ea",
  "#d4d4d8",
  "#b6b6bd",
  "#9c9ca4",
  "#7c7c85",
  "#5f5f68",
  "#4b4b53",
  "#38383f",
  "#26262b",
];

const inkDark = VOID_INK.dark;

/**
 * Floating things (tooltips, menus, popovers, hover cards) have no arrow pointing at what
 * opened them. Hidden as well as off by default, so a `withArrow` left on one still draws none.
 */
/**
 * Mantine's `light` and `outline` variants drawn the way a tool's own color is (`toolColorVars`):
 * a readable shade over a faint wash of the color, or the same shade inside a faint edge. Every
 * `light` Alert, Button, ActionIcon, ThemeIcon and Badge shares it, so a tinted mark looks the
 * same whichever component draws it. Colors given as a shade (`blue.3`) or a CSS value keep
 * Mantine's own.
 */
const variantColorResolver: VariantColorsResolver = (input) => {
  const colors = variantColors(input);
  return STATE_LAYERED.has(input.variant)
    ? { ...colors, hover: stateLayer(colors.color, colors.background, BUTTON_HOVER_LAYER) }
    : colors;
};

/**
 * How much of a button's own words hovering lays over it, and how much more pressing lays over
 * that, in percent: enough to read as a step on every base, light and dark (`buttonStates.test.ts`).
 */
const BUTTON_HOVER_LAYER = 16;
const BUTTON_PRESS_LAYER = 14;

/** The variants whose hover and press are their words laid over them; the rest keep Mantine's. */
const STATE_LAYERED: ReadonlySet<string> = new Set([
  "filled",
  "light",
  "outline",
  "subtle",
  "default",
  "white",
]);

/** `ink` laid over `under` at `percent`, as a state layer: a translucent `under` stays translucent. */
function stateLayer(ink: string, under: string, percent: number): string {
  return `color-mix(in srgb, ${ink} ${percent}%, ${under})`;
}

/** A button's colors in each state: at rest, hovered, and pressed, with its words and border. */
export type ButtonStateColors = {
  background: string;
  hover: string;
  press: string;
  color: string;
  border: string;
};

/**
 * A button's colors in each state for a `color` and `variant`, as the theme draws Button and
 * ActionIcon: hover lays its own words over it (`BUTTON_HOVER_LAYER`), and press lays more over
 * the hover, so both read as steps whatever the fill. A variant without a state layer presses
 * to its hover.
 */
export function buttonStates(
  mantineTheme: MantineTheme,
  color: string | undefined,
  variant: string | undefined,
): ButtonStateColors {
  const resolved = mantineTheme.variantColorResolver({
    color: color ?? mantineTheme.primaryColor,
    theme: mantineTheme,
    variant: variant ?? "filled",
  });
  const layered = STATE_LAYERED.has(variant ?? "filled");
  return {
    background: resolved.background ?? "transparent",
    hover: resolved.hover ?? "transparent",
    press: layered
      ? stateLayer(
          resolved.color ?? "currentColor",
          resolved.hover ?? "transparent",
          BUTTON_PRESS_LAYER,
        )
      : (resolved.hover ?? "transparent"),
    color: resolved.color ?? "currentColor",
    border: resolved.border ?? "none",
  };
}

/** The theme's tints for theme colors given by name, and Mantine's for the rest. */
function variantColors(input: Parameters<VariantColorsResolver>[0]) {
  const parsed = parseThemeColor({
    color: input.color ?? input.theme.primaryColor,
    theme: input.theme,
  });
  if (!parsed.isThemeColor || parsed.shade !== undefined) {
    return defaultVariantColorsResolver(input);
  }
  const name = parsed.color;
  // Yellow over a dark page turns olive, so what needs the viewer is yellow words on the page's own surface.
  if (input.variant === "light" && name === ASKS_COLOR) {
    return {
      background: "var(--mantine-color-default)",
      hover: "var(--mantine-color-default-hover)",
      color: tintText(name),
      border: `${rem(1)} solid var(--mantine-color-default-border)`,
    };
  }
  if (input.variant === "light") {
    return {
      background: tint(name),
      hover: tint(name, 24),
      color: tintText(name),
      border: `${rem(1)} solid transparent`,
    };
  }
  if (input.variant === "outline") {
    return {
      background: "transparent",
      hover: tint(name, 8),
      color: tintText(name),
      border: `${rem(1)} solid ${tint(name, 45)}`,
    };
  }
  if (input.variant === "default") {
    // Controls keep the stronger control border; the default border is for hairlines.
    return {
      ...defaultVariantColorsResolver(input),
      border: `${rem(1)} solid var(--graffiti-color-control-border)`,
    };
  }
  return defaultVariantColorsResolver(input);
}

/**
 * A tinted badge's words in light mode: shade 9 with a little black, since the shade 7 marks and
 * icons use falls under 4.5:1 on the tint at 12px, and teal's and red's 9 sit right at it. Yellow stays under it at any shade, so its words are amber (orange
 * 8). Gray's shade 7 already passes, and dark mode's shade 4 does too. Dots, fills, and icons
 * keep their shades.
 */
function badgeTextColor(variant: string | undefined, color: string | undefined) {
  if ((variant ?? "light") !== "light" || !color || color === "gray" || /[.#(]/.test(color)) {
    return undefined;
  }
  return readableText(color);
}

/** For the parts of controls that are interface chrome, not content to copy. */
/** A field note (description, error) 2px under its field's text, as Mantine sizes it, but never under xs. */
function fieldNoteSize(size: string | undefined): string {
  return `max(var(--mantine-font-size-xs), calc(${getFontSize(size ?? "sm")} - ${rem(2)}))`;
}

const UNSELECTABLE = { userSelect: "none" } as const;

/**
 * The tick or dot on a checked checkbox or radio in the accent's contrast color. Mantine works it
 * out in JavaScript from the color's light shades, so on ink in dark mode it would draw white on a
 * near-white box; the CSS variable is right in each scheme and under any page's seed.
 */
function accentMarkVars(
  part: "checkbox" | "radio",
  props: { color?: unknown; iconColor?: unknown; variant?: unknown },
) {
  if (props.color || props.iconColor || (props.variant && props.variant !== "filled")) {
    return {};
  }
  return { [`--${part}-icon-color`]: "var(--mantine-primary-color-contrast)" };
}

/** A faint wash a step off a panel, for something quiet set apart: a gray alert. */
const QUIET_WASH = "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))";

/** Tooltips' colors, shared by a popover drawn as one (`variant="tip"`). */
const TIP_BG = "light-dark(var(--mantine-color-white), var(--mantine-color-dark-5))";
const TIP_COLOR = "var(--mantine-color-text)";
const TIP_BORDER = "1px solid var(--mantine-color-default-border)";
const TIP_SHADOW = "var(--mantine-shadow-md)";

/** The space a menu keeps from the window's edges, in pixels. */
const MENU_ROOM = { padding: 8 };

const NO_ARROW = {
  defaultProps: { withArrow: false },
  styles: { arrow: { display: "none" } },
};

export const theme = createTheme({
  colors: {
    electric,
    spruce,
    plum,
    orange,
    gray,
    dark,
    inkLight,
    inkDark,
    profile,
    ink: virtualColor({ name: "ink", light: "inkLight", dark: "inkDark" }),
    // Something going well, in teal's shades under a name of its own, so the color-blind safe
    // status colors can redraw it without touching teal (`accessibility.css`).
    [POSITIVE_COLOR]: DEFAULT_THEME.colors.teal,
    // What needs the viewer (`ASKS_COLOR`), in yellow's shades, which nothing else is drawn in.
    [ASKS_COLOR]: DEFAULT_THEME.colors.yellow,
    // The page's accent, which every control without a `color` takes: the brand's spruce, unless the
    // page sets a seed (`PageAccent`, and `.graffiti-accent` in `theme.css`, which derives these
    // shades from it).
    accent: virtualColor({ name: "accent", light: BRAND_COLOR, dark: BRAND_COLOR }),
  },
  primaryColor: "accent",
  primaryShade: { light: 6, dark: 6 },
  variantColorResolver,
  autoContrast: true,
  black: "#16171d",

  fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  fontFamilyMonospace: "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
  fontWeights: { medium: "500" },
  // One step denser than Mantine's defaults: 14px body, 13px controls. Nothing smaller than 12px:
  // the meta lines and badges at xs carry the most useful facts, and text blurs below it.
  fontSizes: { xs: rem(12), sm: rem(13), md: rem(14), lg: rem(16), xl: rem(20) },
  headings: {
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontWeight: "600",
    textWrap: "balance",
    // Four steps, since a page rarely uses more than two levels (the header names the page) and
    // the old bottom three were hard to tell apart: 24 for page titles, 18 for a thing's name,
    // 15 for card titles, 13 for section labels.
    sizes: {
      h1: { fontSize: rem(24), lineHeight: "1.25" },
      h2: { fontSize: rem(24), lineHeight: "1.25" },
      h3: { fontSize: rem(18), lineHeight: "1.3" },
      h4: { fontSize: rem(15), lineHeight: "1.4" },
      h5: { fontSize: rem(15), lineHeight: "1.4" },
      h6: { fontSize: rem(13), lineHeight: "1.45" },
    },
  },

  // Squircle corners (see `corner-shape` in theme.css). md is for controls, rows, chips and
  // avatars, lg and xl for panels, cards and tiles: a radius can't pass half the height, so a
  // control draws its full squircle. sm is for badges, checkboxes and small marks, xs for bars,
  // cells, swatches and inline code. theme.css swaps in round radii where corner-shape isn't
  // drawn.
  defaultRadius: "md",
  radius: { xs: rem(4), sm: rem(8), md: rem(24), lg: rem(32), xl: rem(32) },
  // Flat by default; shadows are for floating layers only.
  shadows: {
    xs: "0 1px 2px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.06)",
    sm: "0 3px 12px rgba(0, 0, 0, 0.07), 0 1px 4px rgba(0, 0, 0, 0.07)",
    md: "0 12px 32px rgba(0, 0, 0, 0.1), 0 2px 6px rgba(0, 0, 0, 0.08)",
    lg: "0 14px 44px rgba(0, 0, 0, 0.12), 0 3px 9px rgba(0, 0, 0, 0.12)",
    xl: "0 18px 56px rgba(0, 0, 0, 0.16), 0 4px 12px rgba(0, 0, 0, 0.16)",
  },

  cursorType: "pointer",
  respectReducedMotion: true,

  components: {
    // Accordions open like Graffiti's other collapsible rows: a caret pointing right that turns down
    // (theme.css turns it 90 degrees, not Mantine's 180), at the row's end.
    Accordion: Accordion.extend({
      defaultProps: {
        chevron: createElement(CaretRightIcon, { size: 14 }),
        chevronSize: 14,
        chevronPosition: "right",
      },
      // On the page's gray, whether each item is a card of its own (`separated`) or they share one
      // with a line between them (`contained`), they take a card's surface.
      styles: (_, { variant }) =>
        variant === "separated" || variant === "contained"
          ? {
              item: {
                backgroundColor: "var(--mantine-color-body)",
                borderColor: "var(--mantine-color-default-border)",
              },
            }
          : {},
    }),
    // Hover and press lay the button's own words over it (`buttonStates`). Filled is set rather
    // than left to Mantine's default, so a plain Button gets the theme's hover too.
    Button: Button.extend({
      classNames: { root: buttonClasses.button, label: buttonClasses.label },
      defaultProps: { variant: "filled" },
      styles: (mantineTheme, { color, variant }) => ({
        root: { "--button-press": buttonStates(mantineTheme, color, variant).press },
      }),
    }),
    // Mantine leaves the eye unnamed, and hides it from screen readers until it has a name.
    PasswordInput: PasswordInput.extend({
      defaultProps: {
        visibilityToggleButtonProps: { "aria-label": "Show or hide password" },
      },
    }),
    ActionIcon: ActionIcon.extend({
      classNames: { root: buttonClasses.actionIcon },
      defaultProps: { variant: "subtle", color: "gray" },
      styles: (mantineTheme, { color, variant }) => ({
        root: { "--ai-press": buttonStates(mantineTheme, color, variant).press },
      }),
    }),
    // Alerts are notes in their tone's tint, as `@graffiti/ui/Notice.tsx` draws them: compact, the
    // icon in the tone's ink beside body-colored words (Alert.module.css), on the palette's own
    // `-light` wash, a step stronger than a badge's tint so a note stands out from the page. A
    // gray one is a quiet aside: the faint panel wash and dimmed marks rather than a gray tint,
    // which reads as disabled.
    Alert: Alert.extend({
      classNames: alertClasses,
      vars: (_theme, { variant, color }) => {
        if ((variant ?? "light") !== "light" || !color || /[.#(]/.test(color)) {
          return { root: {} };
        }
        if (color === "gray") {
          return {
            root: { "--alert-bg": QUIET_WASH, "--alert-color": "var(--mantine-color-dimmed)" },
          };
        }
        return {
          root: {
            "--alert-bg": "var(--mantine-color-default)",
            "--alert-bd": "1px solid var(--mantine-color-default-border)",
            "--alert-color": tintText(color),
          },
        };
      },
    }),
    // Links read as the text they sit in (dimmed where it's dimmed), underlined on hover.
    Anchor: Anchor.extend({ styles: { root: { textUnderlineOffset: rem(3) } } }),
    // Avatars are squircles like everything else, not circles.
    Avatar: Avatar.extend({ defaultProps: { radius: "md" } }),
    // Badges are short sentence-case labels with a squircle corner and the shared tint, sized to
    // sit in a line of text (`@graffiti/ui/Badge.tsx` picks the color from a set of tones).
    Badge: Badge.extend({
      defaultProps: { variant: "light", radius: "sm" },
      vars: (_theme, props) => {
        const color = badgeTextColor(props.variant, props.color);
        const text = color ? { "--badge-color": color } : {};
        if (props.size === "xs") {
          return {
            root: {
              ...text,
              "--badge-height": rem(18),
              "--badge-padding-x": rem(5),
              "--badge-fz": "var(--mantine-font-size-xs)",
            },
          };
        }
        if (props.size === "sm") {
          return {
            root: {
              ...text,
              "--badge-height": rem(20),
              "--badge-padding-x": rem(7),
              "--badge-fz": "var(--mantine-font-size-xs)",
            },
          };
        }
        // A fact in a page's header (`@graffiti/ui/HeaderFact.tsx`): 26px, with room for a mark
        // before the words, on the same hairline as cards rather than a control's edge.
        if (props.size === "md") {
          return {
            root: {
              ...text,
              "--badge-height": rem(26),
              "--badge-padding-x": rem(9),
              "--badge-fz": "var(--mantine-font-size-xs)",
              "--badge-bd": "1px solid var(--mantine-color-default-border)",
            },
          };
        }
        return { root: text };
      },
      styles: (_theme, props) => ({
        root: {
          maxWidth: "100%",
          // A header's facts are read as plain words; labels stand out a little.
          fontWeight: props.size === "md" ? 400 : 500,
          letterSpacing: 0,
          textTransform: "none",
          userSelect: "none",
          // On the line's baseline: centering words of two sizes leaves the badge's a pixel low. A
          // row beside a title does the same with `align="baseline"`.
          verticalAlign: "baseline",
        },
        // Its words' baseline, not that of the icon before them, which sits 2px higher.
        label: { alignSelf: "baseline" },
      }),
    }),
    Card: Card.extend({ defaultProps: { withBorder: true, radius: "lg" } }),
    // Inline code on the ink Markdown's sits on (`markdown/prose.module.css`), which shows on a
    // card as on the page; Mantine's gray is the page's own in light and a card's in dark.
    Code: Code.extend({
      vars: (_theme, props) => ({
        root: props.color ? {} : { "--code-bg": "var(--graffiti-color-bone)" },
      }),
      styles: (_theme, props) =>
        props.block
          ? {}
          : { root: { borderRadius: "var(--mantine-radius-xs)", paddingInline: "0.25em" } },
    }),
    // Mantine draws a field's description and error 2px under its text, 11px at the default
    // size, under the 12px floor every other small text keeps. Never smaller than xs. An error
    // has a warning mark and readable red (InputError.module.css), on a field and in
    // `ControlNote` alike.
    // A default field's fill and edge come from the theme's tokens, which a field drawn by hand
    // reads too: the same white (dark 6) and control border as Mantine's own.
    Input: Input.extend({
      styles: (_theme, { variant }) => ({
        wrapper:
          variant === undefined || variant === "default"
            ? {
                "--input-bg": "var(--graffiti-color-field)",
                "--input-bd": "var(--graffiti-color-control-border)",
              }
            : {},
      }),
    }),
    InputWrapper: InputWrapper.extend({
      classNames: { error: inputErrorClasses.error },
      vars: (_theme, { size }) => ({
        label: {},
        error: { "--input-error-size": fieldNoteSize(size) },
        success: { "--input-success-size": fieldNoteSize(size) },
        description: { "--input-description-size": fieldNoteSize(size) },
      }),
    }),
    InputError: InputError.extend({
      classNames: { error: inputErrorClasses.error },
      vars: (_theme, { size }) => ({ error: { "--input-error-size": fieldNoteSize(size) } }),
    }),
    InputDescription: InputDescription.extend({
      vars: (_theme, { size }) => ({
        description: { "--input-description-size": fieldNoteSize(size) },
      }),
    }),
    // Interface chrome isn't selectable, so dragging across a page copies its content and a
    // double-click on a control doesn't highlight its label. Mantine already does this for
    // buttons, action icons, tabs, menu items, nav links, chips, pills, segmented controls and
    // switches' tracks; these are the rest Graffiti uses. Content (inputs, Markdown, code,
    // names, ids, table cells) stays selectable.
    Checkbox: Checkbox.extend({
      defaultProps: { radius: "sm" },
      styles: { label: UNSELECTABLE },
      vars: (_theme, props) => ({ root: accentMarkVars("checkbox", props) }),
    }),
    CheckboxIndicator: CheckboxIndicator.extend({
      vars: (_theme, props) => ({ indicator: accentMarkVars("checkbox", props) }),
    }),
    Kbd: Kbd.extend({ classNames: kbdClasses, styles: { root: UNSELECTABLE } }),
    // The current page's number takes the accent's contrast color, so it shows on ink's near-white in dark mode.
    Pagination: Pagination.extend({
      styles: { control: UNSELECTABLE },
      vars: (_theme, props) => ({
        root: props.color
          ? {}
          : { "--pagination-active-color": "var(--mantine-primary-color-contrast)" },
      }),
    }),
    Radio: Radio.extend({
      styles: { label: UNSELECTABLE },
      vars: (_theme, props) => ({ root: accentMarkVars("radio", props) }),
    }),
    RadioCard: RadioCard.extend({ styles: { card: UNSELECTABLE } }),
    Stepper: Stepper.extend({ styles: { step: UNSELECTABLE } }),
    // A checked switch's thumb takes the accent's contrast color, so it shows on ink's
    // near-white track in dark mode (`--graffiti-switch-thumb-checked` in theme.css).
    Switch: Switch.extend({
      styles: (_theme, props) => ({
        label: UNSELECTABLE,
        root: props.color
          ? {}
          : { "--graffiti-switch-thumb-checked": "var(--mantine-primary-color-contrast)" },
      }),
    }),
    // Highlighted text (also `Highlight`, which renders `Mark`) keeps Mantine's yellow, with
    // the xs corner inline code uses.
    Mark: Mark.extend({ styles: { root: { borderRadius: "var(--mantine-radius-xs)" } } }),
    // Every modal centered, with a floating panel's corner. `Dialog` draws the header and
    // footer; `variant="form"` fills the screen on phones (Modal.module.css), as every `Dialog`
    // but a confirmation and `ManageAccessModal` do.
    Modal: Modal.extend({
      defaultProps: { centered: true, radius: "lg" },
      classNames: (_theme, props) => (props.variant === "form" ? modalClasses : {}),
      styles: { title: { fontWeight: 600 } },
    }),
    // Nav items look like the sidebar's: a neutral squircle highlight, dimmed until hovered or
    // current, the current one in plain text (NavLink.module.css). The default primary tint is
    // too loud for something that is always on screen.
    NavLink: NavLink.extend({
      classNames: navLinkClasses,
      vars: (_theme, props) => {
        if (props.color || props.variant) {
          return { root: {}, children: {} };
        }
        return {
          root: {
            "--nl-bg": "var(--graffiti-color-nav-active)",
            "--nl-hover": "var(--graffiti-color-nav-hover)",
            "--nl-color": "var(--mantine-color-text)",
          },
          children: {},
        };
      },
    }),
    // Mantine inverts tooltips per scheme. These are a small card in both, like a menu, so keycaps
    // and dimmed words read on them as they do on the page. An explicit `color` prop still wins.
    Tooltip: Tooltip.extend({
      vars: (_theme, props) => {
        if (props.color) {
          return { tooltip: {} };
        }
        return { tooltip: { "--tooltip-bg": TIP_BG, "--tooltip-color": TIP_COLOR } };
      },
      defaultProps: NO_ARROW.defaultProps,
      styles: (_theme, props) => ({
        tooltip: { boxShadow: TIP_SHADOW, ...(!props.color && { border: TIP_BORDER }) },
        arrow: NO_ARROW.styles.arrow,
      }),
    }),
    TabsList: TabsList.extend({ defaultProps: TABS_ROW }),
    // No taller than the window has room for, like a popover panel: the rest of a long one scrolls
    // inside it, so its first items can always be reached.
    Menu: Menu.extend({
      defaultProps: { ...NO_ARROW.defaultProps, middlewares: { size: MENU_ROOM } },
      styles: { ...NO_ARROW.styles, dropdown: { overflowY: "auto" } },
    }),
    // Mantine's own middlewares for a submenu, and the same room.
    MenuSub: { defaultProps: { middlewares: { shift: { crossAxis: true }, size: MENU_ROOM } } },
    // `variant="tip"` (`TipPopover`) is a popover drawn as a tooltip, for an explanation the
    // pointer can move onto.
    Popover: Popover.extend({
      defaultProps: NO_ARROW.defaultProps,
      styles: (_theme, props) => ({
        arrow: NO_ARROW.styles.arrow,
        dropdown:
          props.variant === "tip"
            ? {
                maxWidth: 280,
                padding: "calc(var(--mantine-spacing-xs) / 2) var(--mantine-spacing-xs)",
                border: TIP_BORDER,
                background: TIP_BG,
                color: TIP_COLOR,
                fontSize: "var(--mantine-font-size-sm)",
                boxShadow: TIP_SHADOW,
              }
            : {},
      }),
    }),
    HoverCard: HoverCard.extend(NO_ARROW),
  },
});

/**
 * `motion.css`'s durations in milliseconds, for Mantine's transitions and anything else that
 * takes a number: `transitionProps={{ transition: "fade", duration: MOTION_MS.fast }}`. Keep them
 * the same as `--graffiti-duration-fast`, `-base`, and `-move` (a repo check compares them).
 */
export const MOTION_MS = { fast: 120, base: 240, move: 420 } as const;

/**
 * The page canvas sits one step behind panels (cards, the app shell, inputs),
 * which use Mantine's `body` color. Applied to `<body>` in `theme.css`.
 *
 * Hairlines (a card's edge, a rule between rows) use `--mantine-color-default-border`, gray 3 in
 * light, the same as Mantine's own card borders. Controls (inputs, default buttons) keep the
 * stronger `--graffiti-color-control-border`, gray 4, so they still read as something to click.
 * A field's fill is `--graffiti-color-field`, white (dark 6 in dark mode): Mantine's inputs read
 * both, and so does a search box drawn by hand (a repo check holds it).
 *
 * Every page spaces its sections the same: `--graffiti-section-gap` between one section and the
 * next, and `--graffiti-section-heading-gap` from a section's heading to its content, half as
 * much, so a heading sits closer to its own content than to the section above. `ToolHomePage`,
 * `EntityPage`, `Section`, `HomeSection`, and `Sections` read them.
 *
 * Inside a card, content sits `--graffiti-card-padding` (14px) from its edge, and a row's
 * content sits that far from the card's side too: `--graffiti-row-padding` is a row's whole
 * padding: `--graffiti-row-padding-block` (10px) over and under, and
 * `--graffiti-row-padding-inline` (the card padding) at the sides, for a row that sets one half on
 * its own. So a row list, a padded card, and a note beside them line up on one edge. The shared
 * cards and rows read them, and so does a card or row of an app's own, rather than picking a
 * number.
 *
 * Dialogs and floating panels (`Dialog`, `FloatingPanel`, `ManageAccessModal`) inset everything
 * from their edge by `--graffiti-overlay-padding` (20px): the header, sections, rows, and footer, so
 * every heading, label, and note starts on one edge. The footer runs edge to edge as the
 * overlay's last child, with a border along its top and that padding inside it, so nothing around
 * it adds a margin. `--graffiti-modal-padding` is its old name.
 *
 * Links (`Anchor`, and anything else reading `--mantine-color-anchor`) have no color of their
 * own: `currentColor` is the color of the text around them, so the accent stays for controls.
 *
 * Shadows that aren't elevation are named here, so CSS never writes one out (the raw values check
 * holds it to these, Mantine's `--mantine-shadow-*`, and rings):
 * - `--graffiti-ring-edge`: the faint edge round an image or logo, so a white one doesn't melt
 *   into a white panel.
 * - `--graffiti-shadow-groove`: the inset at the top of a track a progress bar or loader runs in.
 * - `--graffiti-shadow-sheen`: the highlight along the top of the fill in that track.
 * - `--graffiti-shadow-glow`: the brand's light off something lit, like the tour's spotlight.
 * - `--graffiti-shadow-glow-accent` (in `theme.css`, so it follows a `PageAccent`): the same light
 *   in the page's accent, the brand's where there's none, off a line like the header's loading sweep.
 *
 * Something that takes the page over sets it back with a scrim, the darkest shade laid over it,
 * never a black mixed by hand (a repo check holds it):
 * - `--graffiti-color-scrim`: behind the tour's spotlight, and under white marks over a photo.
 * - `--graffiti-color-scrim-light`: a lighter one behind a panel that opens over the page, like
 *   the header's search.
 */
/**
 * Every palette color's words and marks in one scheme, for CSS: `--mantine-color-<name>-text`
 * (`readableText`) and `--graffiti-color-<name>-mark` (`tintText`).
 */
function paletteText(scheme: "light" | "dark"): Record<string, string> {
  return Object.fromEntries(
    [...TOOL_COLORS, BRAND_COLOR, POSITIVE_COLOR, ASKS_COLOR].flatMap((name) => [
      [`--mantine-color-${name}-text`, readableTextIn(name, scheme)],
      [`--graffiti-color-${name}-mark`, tintTextIn(name, scheme)],
    ]),
  );
}

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    "--graffiti-section-gap": rem(20),
    "--graffiti-section-heading-gap": rem(10),
    "--graffiti-card-padding": rem(14),
    "--graffiti-overlay-padding": rem(20),
    "--graffiti-modal-padding": "var(--graffiti-overlay-padding)",
    "--graffiti-row-padding-block": rem(10),
    "--graffiti-row-padding-inline": "var(--graffiti-card-padding)",
    "--graffiti-row-padding":
      "var(--graffiti-row-padding-block) var(--graffiti-row-padding-inline)",
    "--graffiti-ring-edge": "inset 0 0 0 1px light-dark(rgb(0 0 0 / 6%), rgb(255 255 255 / 8%))",
    "--graffiti-shadow-groove":
      "inset 0 1px 1px light-dark(rgb(4 80 45 / 0.08), rgb(0 0 0 / 0.35))",
    "--graffiti-shadow-sheen": "inset 0 1px 0 rgb(255 255 255 / 0.16)",
    "--graffiti-shadow-glow":
      "0 0 24px 2px light-dark(rgb(18 118 70 / 22%), rgb(117 199 151 / 26%))",
  },
  // Per scheme, since Mantine sets its own anchor color in each.
  light: {
    ...paletteText("light"),
    "--graffiti-color-canvas": VOID_SURFACES.light.canvas,
    "--mantine-color-default-border": "var(--mantine-color-gray-3)",
    "--graffiti-color-control-border": "var(--mantine-color-gray-4)",
    "--graffiti-color-field": "var(--mantine-color-white)",
    // A switch's track when it's off, and an empty checkbox's or radio's edge: ink over whatever
    // they sit on, 3:1 against it, so an off control shows on a card as on the page.
    "--graffiti-color-control-off":
      "color-mix(in srgb, var(--mantine-color-text) 45%, transparent)",
    "--graffiti-color-control-disabled":
      "color-mix(in srgb, var(--mantine-color-text) 18%, transparent)",
    // Skeleton bones and progress grooves are ink laid thinly over whatever they sit on, so they
    // read the same on the canvas and on a panel: 1.15:1 here, 1.4:1 in dark.
    "--graffiti-color-bone": "color-mix(in srgb, var(--mantine-color-text) 7%, transparent)",
    // A sidebar entry under the pointer (1.27:1 on a panel), and the page shown, a step stronger
    // (1.14:1 over hover), so hovering never reads as being there.
    "--graffiti-color-nav-hover": "var(--mantine-color-gray-3)",
    "--graffiti-color-nav-active":
      "color-mix(in srgb, var(--mantine-color-gray-3), var(--mantine-color-gray-4) 40%)",
    "--graffiti-color-scrim": "color-mix(in srgb, var(--mantine-color-dark-9) 52%, transparent)",
    "--graffiti-color-scrim-light":
      "color-mix(in srgb, var(--mantine-color-dark-9) 22%, transparent)",
    "--mantine-color-anchor": "currentColor",
  },
  dark: {
    ...paletteText("dark"),
    "--graffiti-color-canvas": VOID_SURFACES.dark.canvas,
    // Panels a step up from dark 7, so they stand off the canvas by their surface as in light,
    // and hairlines quieter than the control border, keeping the violet cast.
    "--mantine-color-body": VOID_SURFACES.dark.panel,
    "--mantine-color-default-border": VOID_SURFACES.dark.line,
    "--graffiti-color-control-border": "var(--mantine-color-dark-4)",
    "--graffiti-color-field": "var(--mantine-color-dark-6)",
    "--graffiti-color-control-off":
      "color-mix(in srgb, var(--mantine-color-text) 38%, transparent)",
    "--graffiti-color-control-disabled":
      "color-mix(in srgb, var(--mantine-color-text) 20%, transparent)",
    "--graffiti-color-bone": "color-mix(in srgb, var(--mantine-color-text) 13%, transparent)",
    // 1.29:1 on a panel, and 1.12:1 over that for the page shown.
    "--graffiti-color-nav-hover":
      "color-mix(in srgb, var(--mantine-color-dark-5), var(--mantine-color-dark-4))",
    "--graffiti-color-nav-active": "var(--mantine-color-dark-4)",
    "--graffiti-color-scrim": "color-mix(in srgb, var(--mantine-color-dark-9) 68%, transparent)",
    "--graffiti-color-scrim-light":
      "color-mix(in srgb, var(--mantine-color-dark-9) 45%, transparent)",
    "--mantine-color-anchor": "currentColor",
  },
});
