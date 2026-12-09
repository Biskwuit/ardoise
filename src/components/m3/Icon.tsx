import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as P from '@getpapillon/papicons';
import type { ComponentProps, ComponentType } from 'react';

import { useTheme } from '@/theme';
import type { ColorRole } from '@/theme/colors';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Papicon = ComponentType<{ size?: number; color?: string }>;

/**
 * Papicons (MIT, icons.papillon.bzh) for every icon the app uses. Names stay the
 * Material Community ones so call sites don't change; "-outline" variants map to
 * the same Papicon. Anything without an equivalent falls back to MaterialCommunityIcons.
 */
const MAP: Record<string, Papicon> = {
  // navigation
  home: P.Home,
  'home-variant': P.Home,
  calendar: P.Calendar,
  'calendar-blank': P.Calendar,
  'calendar-today': P.Calendar,
  'calendar-week': P.Calendar,
  'calendar-export': P.ExternalLink,
  'check-circle': P.CheckCircle,
  'chart-box': P.Grades,
  'chart-line': P.Grades,
  'newspaper-variant': P.Newspaper,
  'dots-horizontal': P.DotsHorizontal,
  'dots-grid': P.Grid,
  'arrow-left': P.ArrowLeft,
  'arrow-right': P.ArrowRight,
  'arrow-up': P.ArrowUp,
  'arrow-down': P.ArrowDown,
  'chevron-left': P.ChevronLeft,
  'chevron-right': P.ChevronRight,
  'chevron-up': P.ChevronUp,
  'chevron-down': P.ChevronDown,
  'open-in-new': P.ExternalLink,
  'link-variant': P.Link,
  // school
  school: P.GraduationHat,
  'book-open-variant': P.Paper,
  'book-open-page-variant': P.Paper,
  book: P.Paper,
  'book-check': P.Tasks,
  bookshelf: P.Folder,
  'clipboard-text-clock': P.Tasks,
  'google-classroom': P.GraduationHat,
  'scale-balance': P.Coefficient,
  'calculator-variant': P.Coefficient,
  'star-four-points': P.Star,
  star: P.Star,
  'note-text': P.Paper,
  'file-document': P.Paper,
  'file-check': P.CheckCircle,
  'file-upload': P.Upload,
  'file-certificate': P.Paper,
  paperclip: P.Link,
  // people
  account: P.User,
  'account-check': P.User,
  'account-tie': P.User,
  'account-child': P.User,
  'account-plus': P.User,
  'account-off': P.UserCross,
  'account-group': P.Users,
  'account-multiple': P.Users,
  'card-account-details': P.Card,
  // actions
  check: P.Check,
  'check-bold': P.Check,
  close: P.Cross,
  'close-circle': P.CrossCircle,
  plus: P.Plus,
  minus: P.Minus,
  send: P.ArrowUp,
  magnify: P.Search,
  'filter-variant': P.Filter,
  download: P.Download,
  'cloud-download': P.Download,
  upload: P.Upload,
  'tray-arrow-up': P.Upload,
  'delete': P.Trash,
  broom: P.Trash,
  'database-remove': P.Trash,
  'content-copy': P.Copy,
  eye: P.Eye,
  'eye-off': P.EyeOff,
  login: P.Login,
  logout: P.Logout,
  door: P.Logout,
  // misc
  'bell-ring': P.Bell,
  bell: P.Bell,
  'bell-plus': P.Bell,
  'bell-off': P.BellOff,
  cog: P.Gears,
  'theme-light-dark': P.Moon,
  'weather-night': P.Moon,
  'white-balance-sunny': P.Sun,
  'weather-sunset': P.Sunrise,
  palette: P.Palette,
  'palette-swatch': P.ColorTheme,
  'circle-half-full': P.ColorTheme,
  'silverware-fork-knife': P.Cutlery,
  'food-off': P.Cutlery,
  wallet: P.PiggyBank,
  'credit-card': P.Card,
  'qrcode-scan': P.QrCode,
  qrcode: P.QrCode,
  'map-marker': P.MapPin,
  'map-marker-off': P.MapPin,
  'crosshairs-gps': P.MapPin,
  'clock-alert': P.Clock,
  'timer-sand': P.Clock,
  timer: P.Clock,
  clock: P.Clock,
  shimmer: P.Sparkles,
  'information': P.Info,
  alert: P.AlertTriangle,
  'alert-circle': P.AlertCircle,
  'help-circle': P.HelpCircle,
  'lock': P.Lock,
  'shield-lock': P.Lock,
  'email': P.Mail,
  'message-text': P.TextBubble,
  phone: P.Phone,
  video: P.Video,
  web: P.Globe,
  'cloud-off': P.GlobeCross,
  'cloud-alert': P.GlobeCross,
  'image': P.Gallery,
  camera: P.Camera,
  'palm-tree': P.Sun,
  'emoticon-happy': P.Emoji,
  'sofa': P.Chair,
  'view-agenda': P.List,
  'flask': P.Lightbulb,
  gauge: P.Bolt,
  'file-pdf-box': P.Paper,
  cancel: P.CrossCircle,
};

const papiconFor = (name: string) => MAP[name] ?? MAP[name.replace(/-(outline|variant)$/, '')] ?? MAP[name.replace(/-variant-outline$/, '')];

/** Module-level so the component lookup doesn't happen inside a render body. */
function renderIcon(name: string, size: number, color: string) {
  const Pap = papiconFor(name);
  return Pap ? <Pap size={size} color={color} /> : <MaterialCommunityIcons name={name as IconName} size={size} color={color} />;
}

export function Icon({ name, size = 24, color = 'onSurfaceVariant' }: { name: IconName; size?: number; color?: ColorRole | (string & {}) }) {
  const { c } = useTheme();
  return renderIcon(name, size, (c as Record<string, string>)[color] ?? color);
}
