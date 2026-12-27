// Showcase icons: Lucide, the default icon set of SDCoreJS React.
import {
  ArrowRight,
  Barcode,
  Book,
  Bot,
  Calendar,
  CalendarRange,
  Check,
  ChevronRight,
  CircleCheck,
  Code,
  Copy,
  Eye,
  GitBranch,
  Globe,
  History,
  Image,
  Kanban,
  LayoutGrid,
  Lightbulb,
  MapPin,
  Menu,
  Monitor,
  Moon,
  Network,
  PenLine,
  Printer,
  RefreshCw,
  Search,
  SlidersVertical,
  SquarePen,
  Sun,
  Truck,
  X,
  type LucideIcon,
} from 'lucide-react';

const icon = (Glyph: LucideIcon, name: string) =>
  function ShowcaseIcon({ className }: { className?: string }) {
    return (
      <span
        className={'anticon showcase-icon showcase-icon--' + name + (className ? ' ' + className : '')}
        aria-hidden="true"
      >
        <Glyph size="1em" />
      </span>
    );
  };

export const IconArrowRight = icon(ArrowRight, 'arrow-right');
export const IconBarcode = icon(Barcode, 'barcode');
export const IconBook = icon(Book, 'book');
export const IconBot = icon(Bot, 'bot');
export const IconCalendar = icon(Calendar, 'calendar');
export const IconCalendarRange = icon(CalendarRange, 'calendar-range');
export const IconCheck = icon(Check, 'check');
export const IconChevronRight = icon(ChevronRight, 'chevron-right');
export const IconCircleCheck = icon(CircleCheck, 'circle-check');
export const IconCode = icon(Code, 'code');
export const IconCopy = icon(Copy, 'copy');
export const IconEye = icon(Eye, 'eye');
export const IconGitBranch = icon(GitBranch, 'git-branch');
export const IconGlobe = icon(Globe, 'globe');
export const IconHistory = icon(History, 'history');
export const IconImage = icon(Image, 'image');
export const IconKanban = icon(Kanban, 'kanban');
export const IconLayoutGrid = icon(LayoutGrid, 'layout-grid');
export const IconLightbulb = icon(Lightbulb, 'lightbulb');
export const IconMapPin = icon(MapPin, 'map-pin');
export const IconMenu = icon(Menu, 'menu');
export const IconMonitor = icon(Monitor, 'monitor');
export const IconMoon = icon(Moon, 'moon');
export const IconNetwork = icon(Network, 'network');
export const IconPenLine = icon(PenLine, 'pen-line');
export const IconPrinter = icon(Printer, 'printer');
export const IconRefreshCw = icon(RefreshCw, 'refresh-cw');
export const IconSearch = icon(Search, 'search');
export const IconSlidersVertical = icon(SlidersVertical, 'sliders-vertical');
export const IconSquarePen = icon(SquarePen, 'square-pen');
export const IconSun = icon(Sun, 'sun');
export const IconTruck = icon(Truck, 'truck');
export const IconX = icon(X, 'x');
