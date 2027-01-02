import React from 'react';
import {
  Armchair,
  ArrowLeftRight,
  Banknote,
  Bath,
  BookOpen,
  Building2,
  Bus,
  CalendarDays,
  CloudSun,
  Coffee,
  Compass,
  CreditCard,
  Croissant,
  Cross,
  Droplets,
  Flame,
  Fuel,
  GraduationCap,
  Hospital,
  Landmark,
  LayoutGrid,
  Mail,
  MapPin,
  ParkingSquare,
  Pill,
  Recycle,
  ShoppingCart,
  Siren,
  Sparkles,
  Stethoscope,
  TrainFront,
  Trees,
  Utensils,
  Wrench,
} from 'lucide-react';
import { ServiceIconKey } from '../data/servicesCatalog';

interface ServiceGlyphProps {
  icon: ServiceIconKey;
  className?: string;
  strokeWidth?: number;
  style?: React.CSSProperties;
}

export function ServiceGlyph({
  icon,
  className = 'w-5 h-5',
  strokeWidth = 2,
  style,
}: ServiceGlyphProps) {
  switch (icon) {
    case 'map':
      return <MapPin className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'medical-cross':
      return <Cross className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'siren-alert':
    case 'siren':
      return <Siren className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'utensils':
      return <Utensils className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'bus':
      return <Bus className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'banknote':
      return <Banknote className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'building':
      return <Building2 className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'cloud-sun':
      return <CloudSun className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'exchange':
      return <ArrowLeftRight className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'calendar':
      return <CalendarDays className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'street-utility':
      return <Wrench className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'hospital':
      return <Hospital className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'pill':
      return <Pill className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'stethoscope':
      return <Stethoscope className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'flame':
    case 'hydrant':
      return <Flame className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'croissant':
      return <Croissant className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'shopping-cart':
      return <ShoppingCart className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'trees':
      return <Trees className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'monument':
      return <Compass className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'train':
      return <TrainFront className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'fuel':
      return <Fuel className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'credit-card':
      return <CreditCard className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'mail':
      return <Mail className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'book-open':
      return <BookOpen className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'graduation-cap':
      return <GraduationCap className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'parking':
      return <ParkingSquare className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'restroom':
      return <Bath className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'water-drop':
      return <Droplets className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'bench':
      return <Armchair className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'recycle':
      return <Recycle className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
    case 'grid':
    default:
      return <LayoutGrid className={className} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
  }
}
