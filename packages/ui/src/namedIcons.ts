import type { NamedIconName } from "@graffiti/shared/iconNames.ts";
import type { Icon } from "@phosphor-icons/react";

export { ICON_NAMES, isIconName } from "@graffiti/shared/iconNames.ts";
export type { NamedIconName } from "@graffiti/shared/iconNames.ts";

/**
 * Phosphor icons that can be named in data (a custom icon someone saved, a sketch's mark), each
 * loaded on its own so a page fetches only the icons it shows. Hand-picked rather than all of
 * Phosphor. Add to it freely. Graffiti's bookmarks saved before its emoji picker took icons name
 * these, so keep the names; a stored name that is later removed falls back to whatever the caller
 * shows without an icon.
 * Draw one with `NamedIcon`.
 */
export const ICON_LOADERS = {
  House: () => import("@phosphor-icons/react/House").then((module) => module.House),
  Star: () => import("@phosphor-icons/react/Star").then((module) => module.Star),
  Heart: () => import("@phosphor-icons/react/Heart").then((module) => module.Heart),
  Bookmark: () => import("@phosphor-icons/react/Bookmark").then((module) => module.Bookmark),
  BookOpen: () => import("@phosphor-icons/react/BookOpen").then((module) => module.BookOpen),
  Books: () => import("@phosphor-icons/react/Books").then((module) => module.Books),
  Notebook: () => import("@phosphor-icons/react/Notebook").then((module) => module.Notebook),
  Note: () => import("@phosphor-icons/react/Note").then((module) => module.Note),
  FileText: () => import("@phosphor-icons/react/FileText").then((module) => module.FileText),
  Folder: () => import("@phosphor-icons/react/Folder").then((module) => module.Folder),
  FolderOpen: () => import("@phosphor-icons/react/FolderOpen").then((module) => module.FolderOpen),
  Archive: () => import("@phosphor-icons/react/Archive").then((module) => module.Archive),
  Calendar: () => import("@phosphor-icons/react/Calendar").then((module) => module.Calendar),
  Clock: () => import("@phosphor-icons/react/Clock").then((module) => module.Clock),
  Alarm: () => import("@phosphor-icons/react/Alarm").then((module) => module.Alarm),
  Bell: () => import("@phosphor-icons/react/Bell").then((module) => module.Bell),
  Envelope: () => import("@phosphor-icons/react/Envelope").then((module) => module.Envelope),
  ChatCircle: () => import("@phosphor-icons/react/ChatCircle").then((module) => module.ChatCircle),
  ChatsCircle: () =>
    import("@phosphor-icons/react/ChatsCircle").then((module) => module.ChatsCircle),
  Phone: () => import("@phosphor-icons/react/Phone").then((module) => module.Phone),
  VideoCamera: () =>
    import("@phosphor-icons/react/VideoCamera").then((module) => module.VideoCamera),
  User: () => import("@phosphor-icons/react/User").then((module) => module.User),
  Users: () => import("@phosphor-icons/react/Users").then((module) => module.Users),
  UsersThree: () => import("@phosphor-icons/react/UsersThree").then((module) => module.UsersThree),
  Briefcase: () => import("@phosphor-icons/react/Briefcase").then((module) => module.Briefcase),
  Buildings: () => import("@phosphor-icons/react/Buildings").then((module) => module.Buildings),
  Globe: () => import("@phosphor-icons/react/Globe").then((module) => module.Globe),
  MapPin: () => import("@phosphor-icons/react/MapPin").then((module) => module.MapPin),
  Compass: () => import("@phosphor-icons/react/Compass").then((module) => module.Compass),
  Cloud: () => import("@phosphor-icons/react/Cloud").then((module) => module.Cloud),
  CloudArrowUp: () =>
    import("@phosphor-icons/react/CloudArrowUp").then((module) => module.CloudArrowUp),
  Lightning: () => import("@phosphor-icons/react/Lightning").then((module) => module.Lightning),
  Fire: () => import("@phosphor-icons/react/Fire").then((module) => module.Fire),
  Rocket: () => import("@phosphor-icons/react/Rocket").then((module) => module.Rocket),
  Flag: () => import("@phosphor-icons/react/Flag").then((module) => module.Flag),
  Target: () => import("@phosphor-icons/react/Target").then((module) => module.Target),
  Trophy: () => import("@phosphor-icons/react/Trophy").then((module) => module.Trophy),
  Lightbulb: () => import("@phosphor-icons/react/Lightbulb").then((module) => module.Lightbulb),
  Sparkle: () => import("@phosphor-icons/react/Sparkle").then((module) => module.Sparkle),
  MagicWand: () => import("@phosphor-icons/react/MagicWand").then((module) => module.MagicWand),
  Gear: () => import("@phosphor-icons/react/Gear").then((module) => module.Gear),
  Wrench: () => import("@phosphor-icons/react/Wrench").then((module) => module.Wrench),
  Hammer: () => import("@phosphor-icons/react/Hammer").then((module) => module.Hammer),
  Toolbox: () => import("@phosphor-icons/react/Toolbox").then((module) => module.Toolbox),
  Code: () => import("@phosphor-icons/react/Code").then((module) => module.Code),
  Terminal: () => import("@phosphor-icons/react/Terminal").then((module) => module.Terminal),
  TerminalWindow: () =>
    import("@phosphor-icons/react/TerminalWindow").then((module) => module.TerminalWindow),
  GitBranch: () => import("@phosphor-icons/react/GitBranch").then((module) => module.GitBranch),
  GitPullRequest: () =>
    import("@phosphor-icons/react/GitPullRequest").then((module) => module.GitPullRequest),
  GitlabLogo: () => import("@phosphor-icons/react/GitlabLogo").then((module) => module.GitlabLogo),
  GithubLogo: () => import("@phosphor-icons/react/GithubLogo").then((module) => module.GithubLogo),
  Bug: () => import("@phosphor-icons/react/Bug").then((module) => module.Bug),
  Database: () => import("@phosphor-icons/react/Database").then((module) => module.Database),
  HardDrives: () => import("@phosphor-icons/react/HardDrives").then((module) => module.HardDrives),
  Cpu: () => import("@phosphor-icons/react/Cpu").then((module) => module.Cpu),
  Robot: () => import("@phosphor-icons/react/Robot").then((module) => module.Robot),
  Shield: () => import("@phosphor-icons/react/Shield").then((module) => module.Shield),
  ShieldCheck: () =>
    import("@phosphor-icons/react/ShieldCheck").then((module) => module.ShieldCheck),
  Lock: () => import("@phosphor-icons/react/Lock").then((module) => module.Lock),
  Key: () => import("@phosphor-icons/react/Key").then((module) => module.Key),
  Fingerprint: () =>
    import("@phosphor-icons/react/Fingerprint").then((module) => module.Fingerprint),
  ChartBar: () => import("@phosphor-icons/react/ChartBar").then((module) => module.ChartBar),
  ChartLine: () => import("@phosphor-icons/react/ChartLine").then((module) => module.ChartLine),
  ChartPie: () => import("@phosphor-icons/react/ChartPie").then((module) => module.ChartPie),
  Gauge: () => import("@phosphor-icons/react/Gauge").then((module) => module.Gauge),
  Pulse: () => import("@phosphor-icons/react/Pulse").then((module) => module.Pulse),
  CircleDashed: () =>
    import("@phosphor-icons/react/CircleDashed").then((module) => module.CircleDashed),
  CircleHalf: () => import("@phosphor-icons/react/CircleHalf").then((module) => module.CircleHalf),
  CheckCircle: () =>
    import("@phosphor-icons/react/CheckCircle").then((module) => module.CheckCircle),
  Kanban: () => import("@phosphor-icons/react/Kanban").then((module) => module.Kanban),
  ListChecks: () => import("@phosphor-icons/react/ListChecks").then((module) => module.ListChecks),
  CheckSquare: () =>
    import("@phosphor-icons/react/CheckSquare").then((module) => module.CheckSquare),
  Ticket: () => import("@phosphor-icons/react/Ticket").then((module) => module.Ticket),
  Table: () => import("@phosphor-icons/react/Table").then((module) => module.Table),
  Presentation: () =>
    import("@phosphor-icons/react/Presentation").then((module) => module.Presentation),
  PaintBrush: () => import("@phosphor-icons/react/PaintBrush").then((module) => module.PaintBrush),
  Palette: () => import("@phosphor-icons/react/Palette").then((module) => module.Palette),
  Image: () => import("@phosphor-icons/react/Image").then((module) => module.Image),
  Camera: () => import("@phosphor-icons/react/Camera").then((module) => module.Camera),
  MusicNote: () => import("@phosphor-icons/react/MusicNote").then((module) => module.MusicNote),
  Coffee: () => import("@phosphor-icons/react/Coffee").then((module) => module.Coffee),
  Pizza: () => import("@phosphor-icons/react/Pizza").then((module) => module.Pizza),
  Airplane: () => import("@phosphor-icons/react/Airplane").then((module) => module.Airplane),
  Car: () => import("@phosphor-icons/react/Car").then((module) => module.Car),
  Train: () => import("@phosphor-icons/react/Train").then((module) => module.Train),
  Leaf: () => import("@phosphor-icons/react/Leaf").then((module) => module.Leaf),
  Tree: () => import("@phosphor-icons/react/Tree").then((module) => module.Tree),
  Sun: () => import("@phosphor-icons/react/Sun").then((module) => module.Sun),
  Moon: () => import("@phosphor-icons/react/Moon").then((module) => module.Moon),
  Snowflake: () => import("@phosphor-icons/react/Snowflake").then((module) => module.Snowflake),
  Cat: () => import("@phosphor-icons/react/Cat").then((module) => module.Cat),
  Dog: () => import("@phosphor-icons/react/Dog").then((module) => module.Dog),
  Ghost: () => import("@phosphor-icons/react/Ghost").then((module) => module.Ghost),
  Smiley: () => import("@phosphor-icons/react/Smiley").then((module) => module.Smiley),
  Megaphone: () => import("@phosphor-icons/react/Megaphone").then((module) => module.Megaphone),
  Newspaper: () => import("@phosphor-icons/react/Newspaper").then((module) => module.Newspaper),
  Link: () => import("@phosphor-icons/react/Link").then((module) => module.Link),
  Lifebuoy: () => import("@phosphor-icons/react/Lifebuoy").then((module) => module.Lifebuoy),
  Question: () => import("@phosphor-icons/react/Question").then((module) => module.Question),
  Info: () => import("@phosphor-icons/react/Info").then((module) => module.Info),
  Warning: () => import("@phosphor-icons/react/Warning").then((module) => module.Warning),
  Package: () => import("@phosphor-icons/react/Package").then((module) => module.Package),
  ShoppingCart: () =>
    import("@phosphor-icons/react/ShoppingCart").then((module) => module.ShoppingCart),
  CurrencyDollar: () =>
    import("@phosphor-icons/react/CurrencyDollar").then((module) => module.CurrencyDollar),
  CreditCard: () => import("@phosphor-icons/react/CreditCard").then((module) => module.CreditCard),
  Receipt: () => import("@phosphor-icons/react/Receipt").then((module) => module.Receipt),
  Graph: () => import("@phosphor-icons/react/Graph").then((module) => module.Graph),
  Planet: () => import("@phosphor-icons/react/Planet").then((module) => module.Planet),
  Atom: () => import("@phosphor-icons/react/Atom").then((module) => module.Atom),
  Flask: () => import("@phosphor-icons/react/Flask").then((module) => module.Flask),
  Brain: () => import("@phosphor-icons/react/Brain").then((module) => module.Brain),
  Headphones: () => import("@phosphor-icons/react/Headphones").then((module) => module.Headphones),
  GameController: () =>
    import("@phosphor-icons/react/GameController").then((module) => module.GameController),
  PuzzlePiece: () =>
    import("@phosphor-icons/react/PuzzlePiece").then((module) => module.PuzzlePiece),
  Cube: () => import("@phosphor-icons/react/Cube").then((module) => module.Cube),
  Stack: () => import("@phosphor-icons/react/Stack").then((module) => module.Stack),
  Student: () => import("@phosphor-icons/react/Student").then((module) => module.Student),
  Handshake: () => import("@phosphor-icons/react/Handshake").then((module) => module.Handshake),
} satisfies Record<NamedIconName, () => Promise<Icon>>;

/** Icons already loaded, kept for the life of the tab so they're drawn at once from then on. */
const loaded = new Map<string, Icon>();
const loading = new Map<string, Promise<Icon | undefined>>();

/** A stored name's icon if it has loaded, or undefined while it hasn't or isn't in the set. */
export function loadedIcon(name: string): Icon | undefined {
  return loaded.get(name);
}

/**
 * Loads an icon in the set, once per name: the same promise every time, as React's `use` needs.
 * It resolves to undefined if the chunk fails to load, and stays that way until the page reloads
 * rather than asking again on every render.
 */
export function loadIcon(name: NamedIconName): Promise<Icon | undefined> {
  const pending = loading.get(name);
  if (pending) {
    return pending;
  }
  const promise = ICON_LOADERS[name]().then(
    (icon) => {
      loaded.set(name, icon);
      return icon;
    },
    () => undefined,
  );
  loading.set(name, promise);
  return promise;
}
