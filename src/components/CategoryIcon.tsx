import {
  Briefcase,
  Car,
  FileText,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  PiggyBank,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import type { CategoryId } from '../types/finance';

interface CategoryIconProps {
  categoryId: CategoryId;
  className?: string;
}

export function CategoryIcon({ categoryId, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (categoryId) {
    case 'makan':
      return <Utensils className={className} />;
    case 'belanja':
      return <Home className={className} />;
    case 'tagihan':
      return <FileText className={className} />;
    case 'transportasi':
      return <Car className={className} />;
    case 'kesehatan':
      return <HeartPulse className={className} />;
    case 'pendidikan':
      return <GraduationCap className={className} />;
    case 'hiburan':
      return <Film className={className} />;
    case 'tabungan':
      return <PiggyBank className={className} />;
    case 'gaji':
      return <Wallet className={className} />;
    case 'bonus':
      return <Gift className={className} />;
    case 'usaha':
      return <Briefcase className={className} />;
    case 'investasi':
      return <TrendingUp className={className} />;
    case 'lainnya_keluar':
    case 'lainnya_masuk':
    default:
      return <MoreHorizontal className={className} />;
  }
}
