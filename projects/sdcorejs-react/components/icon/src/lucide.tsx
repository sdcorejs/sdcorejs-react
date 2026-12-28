// Lucide icons (lucide-react 1.94.0, ISC) used by SDCoreJS React components. They replace @ant-design/icons, which the
// 1.0.0-beta used. The product owner chose Lucide as the default icon set on 2026-12-21.
import {
  AppWindow,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  AtSign,
  Ban,
  Barcode,
  Baseline,
  Bell,
  Bold,
  Book,
  Bot,
  Braces,
  Brackets,
  Brain,
  BrushCleaning,
  Calendar,
  CalendarCheck,
  Camera,
  ChartColumn,
  ChartLine,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Circle,
  CircleAlert,
  CircleArrowRight,
  CircleCheck,
  CircleMinus,
  CirclePause,
  CirclePlay,
  CirclePlus,
  CircleQuestionMark,
  CircleStop,
  CircleX,
  Clock,
  CloudOff,
  Code,
  Copy,
  CornerDownLeft,
  CornerDownRight,
  Cpu,
  CreditCard,
  Crop,
  Database,
  Download,
  Ellipsis,
  EllipsisVertical,
  ExternalLink,
  Eye,
  EyeOff,
  File,
  FileArchive,
  FileHeadphone,
  FileImage,
  FilePenLine,
  FilePlay,
  FileSpreadsheet,
  FileText,
  FileType,
  Flag,
  FlaskConical,
  FlipHorizontal2,
  FlipVertical2,
  Folder,
  FolderInput,
  FolderOpen,
  Funnel,
  GitBranch,
  Globe,
  GripVertical,
  History,
  Hourglass,
  House,
  IdCard,
  Image,
  ImageOff,
  ImagePlus,
  Inbox,
  Info,
  Italic,
  Keyboard,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  Link,
  List,
  ListChecks,
  ListFilter,
  ListOrdered,
  ListRestart,
  LoaderCircle,
  Lock,
  LockKeyhole,
  LockOpen,
  LogIn,
  LogOut,
  Mail,
  Maximize,
  Maximize2,
  Megaphone,
  Menu,
  MessageSquare,
  Minimize2,
  Minus,
  Moon,
  MousePointerClick,
  Network,
  Package,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  PencilOff,
  Phone,
  Pin,
  Plus,
  Presentation,
  Printer,
  Redo2,
  RefreshCw,
  Repeat,
  RotateCcw,
  RotateCcwSquare,
  RotateCw,
  RotateCwSquare,
  Save,
  Scaling,
  Scan,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  SlidersVertical,
  Sparkles,
  Square,
  SquareCheck,
  SquarePen,
  Star,
  Store,
  Strikethrough,
  Subscript,
  Sun,
  Superscript,
  Table,
  Tag,
  Tags,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TriangleAlert,
  Truck,
  Underline,
  Undo2,
  Ungroup,
  Upload,
  User,
  Users,
  WifiOff,
  Workflow,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';

export interface SdGlyphProps {
  /** A class on the outer element. */
  className?: string;
  /** Styles on the outer element. */
  style?: CSSProperties;
  /** Decorative by default. Pass `aria-label` when the icon alone carries meaning. */
  'aria-hidden'?: boolean | 'true' | 'false';
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
}

interface GlyphOptions {
  /** Fill the shape with the text color: the "on" state of an outline icon (an active filter, a pinned item). */
  filled?: boolean;
  /** Turn continuously: a loading mark. */
  spin?: boolean;
}

/**
 * A Lucide icon at the size of the text. It sits in a span with Ant Design's `anticon` class, so the spacing Ant Design
 * gives icons in buttons, menus and input affixes applies, as it did to @ant-design/icons.
 */
export function SdLucideGlyph({
  icon: Icon,
  name,
  filled,
  spin,
  className,
  style,
  'aria-label': label,
  'aria-hidden': hidden,
}: SdGlyphProps & GlyphOptions & { icon: LucideIcon; name: string }) {
  return (
    <span
      className={['anticon', 'sd-glyph', 'sd-glyph--' + name, spin && 'sd-glyph--spin', className]
        .filter(Boolean)
        .join(' ')}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : (hidden ?? true)}
      data-filled={filled || undefined}
    >
      <Icon size="1em" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} />
    </span>
  );
}

/** A component that draws one Lucide icon through `SdLucideGlyph`. */
export function sdGlyph(icon: LucideIcon, name: string, options: GlyphOptions = {}) {
  function Glyph(props: SdGlyphProps) {
    return <SdLucideGlyph icon={icon} name={name} {...options} {...props} />;
  }
  Glyph.displayName = 'Glyph(' + name + ')';
  return Glyph;
}

export const GlyphArrowDown = /*#__PURE__*/ sdGlyph(ArrowDown, 'arrow-down');
export const GlyphArrowDownToLine = /*#__PURE__*/ sdGlyph(ArrowDownToLine, 'arrow-down-to-line');
export const GlyphArrowLeft = /*#__PURE__*/ sdGlyph(ArrowLeft, 'arrow-left');
export const GlyphArrowLeftRight = /*#__PURE__*/ sdGlyph(ArrowLeftRight, 'arrow-left-right');
export const GlyphArrowRight = /*#__PURE__*/ sdGlyph(ArrowRight, 'arrow-right');
export const GlyphArrowUp = /*#__PURE__*/ sdGlyph(ArrowUp, 'arrow-up');
export const GlyphArrowUpDown = /*#__PURE__*/ sdGlyph(ArrowUpDown, 'arrow-up-down');
export const GlyphArrowUpRight = /*#__PURE__*/ sdGlyph(ArrowUpRight, 'arrow-up-right');
export const GlyphAtSign = /*#__PURE__*/ sdGlyph(AtSign, 'at-sign');
export const GlyphBan = /*#__PURE__*/ sdGlyph(Ban, 'ban');
export const GlyphBarcode = /*#__PURE__*/ sdGlyph(Barcode, 'barcode');
export const GlyphBaseline = /*#__PURE__*/ sdGlyph(Baseline, 'baseline');
export const GlyphBell = /*#__PURE__*/ sdGlyph(Bell, 'bell');
export const GlyphBold = /*#__PURE__*/ sdGlyph(Bold, 'bold');
export const GlyphBook = /*#__PURE__*/ sdGlyph(Book, 'book');
export const GlyphBot = /*#__PURE__*/ sdGlyph(Bot, 'bot');
export const GlyphBraces = /*#__PURE__*/ sdGlyph(Braces, 'braces');
export const GlyphBrackets = /*#__PURE__*/ sdGlyph(Brackets, 'brackets');
export const GlyphBrain = /*#__PURE__*/ sdGlyph(Brain, 'brain');
export const GlyphBrushCleaning = /*#__PURE__*/ sdGlyph(BrushCleaning, 'brush-cleaning');
export const GlyphCalendar = /*#__PURE__*/ sdGlyph(Calendar, 'calendar');
export const GlyphCalendarCheck = /*#__PURE__*/ sdGlyph(CalendarCheck, 'calendar-check');
export const GlyphCamera = /*#__PURE__*/ sdGlyph(Camera, 'camera');
export const GlyphChartColumn = /*#__PURE__*/ sdGlyph(ChartColumn, 'chart-column');
export const GlyphChartLine = /*#__PURE__*/ sdGlyph(ChartLine, 'chart-line');
export const GlyphCheck = /*#__PURE__*/ sdGlyph(Check, 'check');
export const GlyphChevronDown = /*#__PURE__*/ sdGlyph(ChevronDown, 'chevron-down');
export const GlyphChevronLeft = /*#__PURE__*/ sdGlyph(ChevronLeft, 'chevron-left');
export const GlyphChevronRight = /*#__PURE__*/ sdGlyph(ChevronRight, 'chevron-right');
export const GlyphChevronUp = /*#__PURE__*/ sdGlyph(ChevronUp, 'chevron-up');
export const GlyphChevronsLeft = /*#__PURE__*/ sdGlyph(ChevronsLeft, 'chevrons-left');
export const GlyphChevronsRight = /*#__PURE__*/ sdGlyph(ChevronsRight, 'chevrons-right');
export const GlyphChevronsUpDown = /*#__PURE__*/ sdGlyph(ChevronsUpDown, 'chevrons-up-down');
export const GlyphCircle = /*#__PURE__*/ sdGlyph(Circle, 'circle');
export const GlyphCircleAlert = /*#__PURE__*/ sdGlyph(CircleAlert, 'circle-alert');
export const GlyphCircleArrowRight = /*#__PURE__*/ sdGlyph(CircleArrowRight, 'circle-arrow-right');
export const GlyphCircleCheck = /*#__PURE__*/ sdGlyph(CircleCheck, 'circle-check');
export const GlyphCircleMinus = /*#__PURE__*/ sdGlyph(CircleMinus, 'circle-minus');
export const GlyphCirclePause = /*#__PURE__*/ sdGlyph(CirclePause, 'circle-pause');
export const GlyphCirclePlay = /*#__PURE__*/ sdGlyph(CirclePlay, 'circle-play');
export const GlyphCirclePlus = /*#__PURE__*/ sdGlyph(CirclePlus, 'circle-plus');
export const GlyphCircleQuestionMark = /*#__PURE__*/ sdGlyph(CircleQuestionMark, 'circle-question-mark');
export const GlyphCircleStop = /*#__PURE__*/ sdGlyph(CircleStop, 'circle-stop');
export const GlyphCircleX = /*#__PURE__*/ sdGlyph(CircleX, 'circle-x');
export const GlyphClock = /*#__PURE__*/ sdGlyph(Clock, 'clock');
export const GlyphCloudOff = /*#__PURE__*/ sdGlyph(CloudOff, 'cloud-off');
export const GlyphCode = /*#__PURE__*/ sdGlyph(Code, 'code');
export const GlyphCopy = /*#__PURE__*/ sdGlyph(Copy, 'copy');
export const GlyphCornerDownLeft = /*#__PURE__*/ sdGlyph(CornerDownLeft, 'corner-down-left');
export const GlyphCornerDownRight = /*#__PURE__*/ sdGlyph(CornerDownRight, 'corner-down-right');
export const GlyphCpu = /*#__PURE__*/ sdGlyph(Cpu, 'cpu');
export const GlyphCreditCard = /*#__PURE__*/ sdGlyph(CreditCard, 'credit-card');
export const GlyphCrop = /*#__PURE__*/ sdGlyph(Crop, 'crop');
export const GlyphDatabase = /*#__PURE__*/ sdGlyph(Database, 'database');
export const GlyphDownload = /*#__PURE__*/ sdGlyph(Download, 'download');
export const GlyphEllipsis = /*#__PURE__*/ sdGlyph(Ellipsis, 'ellipsis');
export const GlyphEllipsisVertical = /*#__PURE__*/ sdGlyph(EllipsisVertical, 'ellipsis-vertical');
export const GlyphExternalLink = /*#__PURE__*/ sdGlyph(ExternalLink, 'external-link');
export const GlyphEye = /*#__PURE__*/ sdGlyph(Eye, 'eye');
export const GlyphEyeOff = /*#__PURE__*/ sdGlyph(EyeOff, 'eye-off');
export const GlyphAppWindow = /*#__PURE__*/ sdGlyph(AppWindow, 'app-window');
export const GlyphFile = /*#__PURE__*/ sdGlyph(File, 'file');
export const GlyphFileArchive = /*#__PURE__*/ sdGlyph(FileArchive, 'file-archive');
export const GlyphFileAudio = /*#__PURE__*/ sdGlyph(FileHeadphone, 'file-headphone');
export const GlyphFileImage = /*#__PURE__*/ sdGlyph(FileImage, 'file-image');
export const GlyphFilePenLine = /*#__PURE__*/ sdGlyph(FilePenLine, 'file-pen-line');
export const GlyphFileVideo = /*#__PURE__*/ sdGlyph(FilePlay, 'file-play');
export const GlyphFileSpreadsheet = /*#__PURE__*/ sdGlyph(FileSpreadsheet, 'file-spreadsheet');
export const GlyphFileText = /*#__PURE__*/ sdGlyph(FileText, 'file-text');
export const GlyphFileType = /*#__PURE__*/ sdGlyph(FileType, 'file-type');
export const GlyphFlag = /*#__PURE__*/ sdGlyph(Flag, 'flag');
export const GlyphFlaskConical = /*#__PURE__*/ sdGlyph(FlaskConical, 'flask-conical');
export const GlyphFlipHorizontal2 = /*#__PURE__*/ sdGlyph(FlipHorizontal2, 'flip-horizontal-2');
export const GlyphFlipVertical2 = /*#__PURE__*/ sdGlyph(FlipVertical2, 'flip-vertical-2');
export const GlyphFolder = /*#__PURE__*/ sdGlyph(Folder, 'folder');
export const GlyphFolderInput = /*#__PURE__*/ sdGlyph(FolderInput, 'folder-input');
export const GlyphFolderOpen = /*#__PURE__*/ sdGlyph(FolderOpen, 'folder-open');
export const GlyphFunnel = /*#__PURE__*/ sdGlyph(Funnel, 'funnel');
export const GlyphFunnelFilled = /*#__PURE__*/ sdGlyph(Funnel, 'funnel', { filled: true });
export const GlyphGitBranch = /*#__PURE__*/ sdGlyph(GitBranch, 'git-branch');
export const GlyphGlobe = /*#__PURE__*/ sdGlyph(Globe, 'globe');
export const GlyphGripVertical = /*#__PURE__*/ sdGlyph(GripVertical, 'grip-vertical');
export const GlyphHistory = /*#__PURE__*/ sdGlyph(History, 'history');
export const GlyphHourglass = /*#__PURE__*/ sdGlyph(Hourglass, 'hourglass');
export const GlyphHouse = /*#__PURE__*/ sdGlyph(House, 'house');
export const GlyphIdCard = /*#__PURE__*/ sdGlyph(IdCard, 'id-card');
export const GlyphImage = /*#__PURE__*/ sdGlyph(Image, 'image');
export const GlyphImageOff = /*#__PURE__*/ sdGlyph(ImageOff, 'image-off');
export const GlyphImagePlus = /*#__PURE__*/ sdGlyph(ImagePlus, 'image-plus');
export const GlyphItalic = /*#__PURE__*/ sdGlyph(Italic, 'italic');
export const GlyphKeyboard = /*#__PURE__*/ sdGlyph(Keyboard, 'keyboard');
export const GlyphLayoutDashboard = /*#__PURE__*/ sdGlyph(LayoutDashboard, 'layout-dashboard');
export const GlyphListChecks = /*#__PURE__*/ sdGlyph(ListChecks, 'list-checks');
export const GlyphListOrdered = /*#__PURE__*/ sdGlyph(ListOrdered, 'list-ordered');
export const GlyphListRestart = /*#__PURE__*/ sdGlyph(ListRestart, 'list-restart');
export const GlyphLockKeyhole = /*#__PURE__*/ sdGlyph(LockKeyhole, 'lock-keyhole');
export const GlyphMaximize = /*#__PURE__*/ sdGlyph(Maximize, 'maximize');
// Two arrows. The corners of `maximize` look like those of `scan`, which fits a picture into its frame.
export const GlyphMaximize2 = /*#__PURE__*/ sdGlyph(Maximize2, 'maximize-2');
export const GlyphMinimize2 = /*#__PURE__*/ sdGlyph(Minimize2, 'minimize-2');
export const GlyphNetwork = /*#__PURE__*/ sdGlyph(Network, 'network');
export const GlyphPanelRightClose = /*#__PURE__*/ sdGlyph(PanelRightClose, 'panel-right-close');
export const GlyphPanelRightOpen = /*#__PURE__*/ sdGlyph(PanelRightOpen, 'panel-right-open');
export const GlyphPencilOff = /*#__PURE__*/ sdGlyph(PencilOff, 'pencil-off');
export const GlyphPresentation = /*#__PURE__*/ sdGlyph(Presentation, 'presentation');
export const GlyphInbox = /*#__PURE__*/ sdGlyph(Inbox, 'inbox');
export const GlyphInfo = /*#__PURE__*/ sdGlyph(Info, 'info');
export const GlyphLandmark = /*#__PURE__*/ sdGlyph(Landmark, 'landmark');
export const GlyphLayoutGrid = /*#__PURE__*/ sdGlyph(LayoutGrid, 'layout-grid');
export const GlyphLightbulb = /*#__PURE__*/ sdGlyph(Lightbulb, 'lightbulb');
export const GlyphLink = /*#__PURE__*/ sdGlyph(Link, 'link');
export const GlyphList = /*#__PURE__*/ sdGlyph(List, 'list');
export const GlyphLoading = /*#__PURE__*/ sdGlyph(LoaderCircle, 'loader-circle', { spin: true });
export const GlyphLock = /*#__PURE__*/ sdGlyph(Lock, 'lock');
export const GlyphLockOpen = /*#__PURE__*/ sdGlyph(LockOpen, 'lock-open');
export const GlyphLogIn = /*#__PURE__*/ sdGlyph(LogIn, 'log-in');
export const GlyphLogOut = /*#__PURE__*/ sdGlyph(LogOut, 'log-out');
export const GlyphMail = /*#__PURE__*/ sdGlyph(Mail, 'mail');
export const GlyphMegaphone = /*#__PURE__*/ sdGlyph(Megaphone, 'megaphone');
export const GlyphMenu = /*#__PURE__*/ sdGlyph(Menu, 'menu');
export const GlyphMessageSquare = /*#__PURE__*/ sdGlyph(MessageSquare, 'message-square');
export const GlyphMinus = /*#__PURE__*/ sdGlyph(Minus, 'minus');
export const GlyphMoon = /*#__PURE__*/ sdGlyph(Moon, 'moon');
export const GlyphPackage = /*#__PURE__*/ sdGlyph(Package, 'package');
export const GlyphPaperclip = /*#__PURE__*/ sdGlyph(Paperclip, 'paperclip');
export const GlyphPencil = /*#__PURE__*/ sdGlyph(Pencil, 'pencil');
export const GlyphPhone = /*#__PURE__*/ sdGlyph(Phone, 'phone');
export const GlyphPin = /*#__PURE__*/ sdGlyph(Pin, 'pin');
export const GlyphPinFilled = /*#__PURE__*/ sdGlyph(Pin, 'pin', { filled: true });
export const GlyphLayers = /*#__PURE__*/ sdGlyph(Layers, 'layers');
export const GlyphListFilter = /*#__PURE__*/ sdGlyph(ListFilter, 'list-filter');
export const GlyphMousePointerClick = /*#__PURE__*/ sdGlyph(MousePointerClick, 'mouse-pointer-click');
export const GlyphPanelLeft = /*#__PURE__*/ sdGlyph(PanelLeft, 'panel-left');
export const GlyphPanelLeftClose = /*#__PURE__*/ sdGlyph(PanelLeftClose, 'panel-left-close');
export const GlyphPanelLeftOpen = /*#__PURE__*/ sdGlyph(PanelLeftOpen, 'panel-left-open');
export const GlyphPlus = /*#__PURE__*/ sdGlyph(Plus, 'plus');
export const GlyphPrinter = /*#__PURE__*/ sdGlyph(Printer, 'printer');
export const GlyphRedo2 = /*#__PURE__*/ sdGlyph(Redo2, 'redo-2');
export const GlyphRefreshCw = /*#__PURE__*/ sdGlyph(RefreshCw, 'refresh-cw');
export const GlyphRepeat = /*#__PURE__*/ sdGlyph(Repeat, 'repeat');
export const GlyphRotateCcw = /*#__PURE__*/ sdGlyph(RotateCcw, 'rotate-ccw');
export const GlyphRotateCcwSquare = /*#__PURE__*/ sdGlyph(RotateCcwSquare, 'rotate-ccw-square');
export const GlyphRotateCw = /*#__PURE__*/ sdGlyph(RotateCw, 'rotate-cw');
export const GlyphRotateCwSquare = /*#__PURE__*/ sdGlyph(RotateCwSquare, 'rotate-cw-square');
export const GlyphScaling = /*#__PURE__*/ sdGlyph(Scaling, 'scaling');
export const GlyphScan = /*#__PURE__*/ sdGlyph(Scan, 'scan');
export const GlyphSave = /*#__PURE__*/ sdGlyph(Save, 'save');
export const GlyphSearch = /*#__PURE__*/ sdGlyph(Search, 'search');
export const GlyphSend = /*#__PURE__*/ sdGlyph(Send, 'send');
export const GlyphSettings = /*#__PURE__*/ sdGlyph(Settings, 'settings');
export const GlyphShare2 = /*#__PURE__*/ sdGlyph(Share2, 'share-2');
export const GlyphShieldCheck = /*#__PURE__*/ sdGlyph(ShieldCheck, 'shield-check');
export const GlyphShoppingCart = /*#__PURE__*/ sdGlyph(ShoppingCart, 'shopping-cart');
export const GlyphSlidersHorizontal = /*#__PURE__*/ sdGlyph(SlidersHorizontal, 'sliders-horizontal');
export const GlyphSlidersVertical = /*#__PURE__*/ sdGlyph(SlidersVertical, 'sliders-vertical');
export const GlyphSparkles = /*#__PURE__*/ sdGlyph(Sparkles, 'sparkles');
export const GlyphSquare = /*#__PURE__*/ sdGlyph(Square, 'square');
export const GlyphSquareCheck = /*#__PURE__*/ sdGlyph(SquareCheck, 'square-check');
export const GlyphSquarePen = /*#__PURE__*/ sdGlyph(SquarePen, 'square-pen');
export const GlyphStar = /*#__PURE__*/ sdGlyph(Star, 'star');
export const GlyphStore = /*#__PURE__*/ sdGlyph(Store, 'store');
export const GlyphStrikethrough = /*#__PURE__*/ sdGlyph(Strikethrough, 'strikethrough');
export const GlyphSubscript = /*#__PURE__*/ sdGlyph(Subscript, 'subscript');
export const GlyphSun = /*#__PURE__*/ sdGlyph(Sun, 'sun');
export const GlyphSuperscript = /*#__PURE__*/ sdGlyph(Superscript, 'superscript');
export const GlyphTable = /*#__PURE__*/ sdGlyph(Table, 'table');
export const GlyphTag = /*#__PURE__*/ sdGlyph(Tag, 'tag');
export const GlyphTags = /*#__PURE__*/ sdGlyph(Tags, 'tags');
export const GlyphTextAlignCenter = /*#__PURE__*/ sdGlyph(TextAlignCenter, 'text-align-center');
export const GlyphTextAlignEnd = /*#__PURE__*/ sdGlyph(TextAlignEnd, 'text-align-end');
export const GlyphTextAlignJustify = /*#__PURE__*/ sdGlyph(TextAlignJustify, 'text-align-justify');
export const GlyphTextAlignStart = /*#__PURE__*/ sdGlyph(TextAlignStart, 'text-align-start');
export const GlyphThumbsDown = /*#__PURE__*/ sdGlyph(ThumbsDown, 'thumbs-down');
export const GlyphThumbsUp = /*#__PURE__*/ sdGlyph(ThumbsUp, 'thumbs-up');
export const GlyphTrash2 = /*#__PURE__*/ sdGlyph(Trash2, 'trash-2');
export const GlyphTriangleAlert = /*#__PURE__*/ sdGlyph(TriangleAlert, 'triangle-alert');
export const GlyphTruck = /*#__PURE__*/ sdGlyph(Truck, 'truck');
export const GlyphUnderline = /*#__PURE__*/ sdGlyph(Underline, 'underline');
export const GlyphUndo2 = /*#__PURE__*/ sdGlyph(Undo2, 'undo-2');
export const GlyphUngroup = /*#__PURE__*/ sdGlyph(Ungroup, 'ungroup');
export const GlyphUpload = /*#__PURE__*/ sdGlyph(Upload, 'upload');
export const GlyphUser = /*#__PURE__*/ sdGlyph(User, 'user');
export const GlyphUsers = /*#__PURE__*/ sdGlyph(Users, 'users');
export const GlyphWifiOff = /*#__PURE__*/ sdGlyph(WifiOff, 'wifi-off');
export const GlyphWorkflow = /*#__PURE__*/ sdGlyph(Workflow, 'workflow');
export const GlyphWrench = /*#__PURE__*/ sdGlyph(Wrench, 'wrench');
export const GlyphX = /*#__PURE__*/ sdGlyph(X, 'x');
export const GlyphZap = /*#__PURE__*/ sdGlyph(Zap, 'zap');
export const GlyphZoomIn = /*#__PURE__*/ sdGlyph(ZoomIn, 'zoom-in');
export const GlyphZoomOut = /*#__PURE__*/ sdGlyph(ZoomOut, 'zoom-out');
