import * as hugeicons from '@hugeicons/core-free-icons';
import * as phosphor from '@phosphor-icons/react';
import * as tabler from '@tabler/icons-react';
import * as lucide from 'lucide-react';
import type { DrawnIconSource } from 'drawn-icons/react';

export interface PackIcon {
  name: string;
  icon: DrawnIconSource;
}

export interface IconPack {
  name: string;
  license: string;
  icons: PackIcon[];
}

const names = [
  'Airplane', 'Calendar', 'Search', 'Mail', 'Home', 'Shopping cart', 'Camera', 'Notifications',
  'Location', 'Settings', 'Favorite', 'Coffee', 'Music', 'Rocket', 'Account', 'Cloud',
];
const withNames = (icons: DrawnIconSource[]): PackIcon[] => icons.map((icon, i) => ({ name: names[i], icon }));

const h = hugeicons;
const l = lucide;
const t = tabler;
const p = phosphor;

const solid = [
  p.AirplaneIcon, p.CalendarDotsIcon, p.MagnifyingGlassIcon, p.EnvelopeIcon, p.HouseIcon, p.ShoppingCartIcon,
  p.CameraIcon, p.BellIcon, p.MapPinIcon, p.GearIcon, p.HeartIcon, p.CoffeeIcon, p.MusicNotesIcon, p.RocketIcon,
  p.UserIcon, p.CloudIcon,
];

export const iconPacks: IconPack[] = [
  {
    name: 'Hugeicons',
    license: 'Hugeicons Free, MIT',
    icons: withNames([
      h.Airplane01Icon, h.Calendar03Icon, h.Search01Icon, h.Mail01Icon, h.Home01Icon, h.ShoppingCart01Icon,
      h.Camera01Icon, h.Notification01Icon, h.Location01Icon, h.Settings02Icon, h.FavouriteIcon, h.Coffee01Icon,
      h.MusicNote01Icon, h.Rocket01Icon, h.UserIcon, h.CloudIcon,
    ]),
  },
  {
    name: 'Lucide',
    license: 'Lucide, ISC',
    icons: withNames([
      l.Plane, l.CalendarDays, l.Search, l.Mail, l.House, l.ShoppingCart, l.Camera, l.Bell, l.MapPin, l.Settings,
      l.Heart, l.Coffee, l.AudioLines, l.Rocket, l.User, l.Cloud,
    ]),
  },
  {
    name: 'Tabler',
    license: 'Tabler Icons, MIT',
    icons: withNames([
      t.IconPlane, t.IconCalendar, t.IconSearch, t.IconMail, t.IconHome, t.IconShoppingCart, t.IconCamera, t.IconBell,
      t.IconMapPin, t.IconSettings, t.IconHeart, t.IconCoffee, t.IconMusic, t.IconRocket, t.IconUser, t.IconCloud,
    ]),
  },
  {
    name: 'Phosphor solid',
    license: 'Phosphor Icons, MIT',
    icons: withNames(solid.map(Icon => <Icon weight="fill" />)),
  },
];
