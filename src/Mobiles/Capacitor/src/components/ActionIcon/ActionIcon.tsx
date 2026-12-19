import {
  RotateCw,
  Bell,
  MapPin,
  Images,
  Camera,
  Mic,
  Video,
  QrCode,
  ScreenShare,
  PenLine,

  Bug,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  Files,
  History,
  House,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Save,
  Settings,
  Shield,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

export type ActionIconName = keyof typeof icons;

const icons = {
  refresh: RotateCw,
  add: Plus,
  audit: ClipboardList,
  back: ChevronLeft,
  bug: Bug,
  calendar: CalendarDays,
  location: MapPin,
  media: Images,
  photo: Camera,
  voice: Mic,
  video: Video,
  qr: QrCode,
  screen: ScreenShare,
  signature: PenLine,

  cancel: X,
  close: X,
  confirm: Check,
  delete: Trash2,
  download: Download,
  edit: Pencil,
  export: FileDown,
  external: ExternalLink,
  files: Files,
  first: ChevronsLeft,
  history: History,
  home: House,
  import: FileUp,
  key: KeyRound,
  last: ChevronsRight,
  login: LogIn,
  logout: LogOut,
  mail: Mail,
  notification: Bell,
  next: ChevronRight,
  previous: ChevronLeft,
  products: Package,
  roles: Shield,
  save: Save,
  sentry: ShieldAlert,
  settings: Settings,
  sms: MessageSquare,
  show: Eye,
  hide: EyeOff,
  upload: Upload,
  users: Users,
  view: Eye,
} satisfies Record<string, LucideIcon>;

interface ActionIconProps {
  action: ActionIconName;
  className?: string;
}

const ActionIcon = ({ action, className = "me-1" }: ActionIconProps) => {
  const Icon = icons[action];
  return (
    <Icon
      size={16}
      className={`align-middle ${className}`.trim()}
      aria-hidden="true"
    />
  );
};

export default ActionIcon;
