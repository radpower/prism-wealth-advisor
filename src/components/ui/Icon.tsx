import {
  Car,
  Cigarette,
  Coffee,
  CreditCard,
  Droplets,
  Dumbbell,
  Flame,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PawPrint,
  PiggyBank,
  Pill,
  Plane,
  Shield,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Tv,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';

const ICON_MAP: Record<string, ComponentType<LucideProps>> = {
  Zap,
  Droplets,
  Flame,
  Home,
  Wifi,
  Smartphone,
  Car,
  Fuel,
  Cigarette,
  Coffee,
  Utensils,
  ShoppingCart,
  Shield,
  Landmark,
  HeartPulse,
  Pill,
  GraduationCap,
  Tv,
  CreditCard,
  PawPrint,
  PiggyBank,
  Plane,
  Wrench,
  Dumbbell,
  Sparkles,
  Gift,
  Laptop,
  Wallet,
  Tag,
};

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const IconComp = ICON_MAP[name] ?? Tag;
  return <IconComp className={className} style={style} strokeWidth={2} />;
}
