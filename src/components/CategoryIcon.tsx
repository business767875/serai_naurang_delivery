import React from 'react';
import {
  Apple,
  Beef,
  Milk,
  Pill,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { CatalogCategory } from '../data/catalog';

interface CategoryIconProps {
  iconKey: CatalogCategory['iconKey'] | 'fruits_veg';
  colorBg: string;
  variant?: 'square' | 'circle';
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  iconKey,
  colorBg,
  variant = 'circle',
}) => {
  const IconComp =
    iconKey === 'grocery'
      ? ShoppingBag
      : iconKey === 'meat'
      ? Beef
      : iconKey === 'dairy'
      ? Milk
      : iconKey === 'restaurant'
      ? UtensilsCrossed
      : iconKey === 'medical'
      ? Pill
      : iconKey === 'fruits_veg'
      ? Apple
      : Sparkles;

  return (
    <div
      className={`flex items-center justify-center text-white shrink-0 ${
        variant === 'square'
          ? 'w-11 h-11 sm:w-14 sm:h-14 rounded-xl'
          : 'w-14 h-14 sm:w-16 sm:h-16 rounded-full'
      }`}
      style={{ backgroundColor: colorBg }}
    >
      <IconComp
        className={
          variant === 'square'
            ? 'w-6 h-6 sm:w-7 sm:h-7 stroke-[2.2]'
            : 'w-7 h-7 sm:w-8 sm:h-8 stroke-[2.2]'
        }
      />
    </div>
  );
};
