import React, { useState } from 'react';
import {
  Briefcase,
  CreditCard,
  CupSoda,
  EyeOff,
  Glasses,
  Headphones,
  KeyRound,
  Package,
  Shirt,
  Watch,
} from 'lucide-react';
import { ItemCategory } from '../types/claimCheck';

interface ItemVisualProps {
  imageUrl?: string;
  title: string;
  category: ItemCategory;
  blurPublic?: boolean;
  isOwner?: boolean;
  aspectClass?: string;
  className?: string;
}

function CategoryIcon({ category }: { category: ItemCategory }) {
  const cls = 'w-8 h-8 text-ink-muted stroke-[1.5]';
  switch (category) {
    case 'Electronics':
      return <Headphones className={cls} />;
    case 'Keys & Access':
      return <KeyRound className={cls} />;
    case 'Bags & Wallets':
      return <Briefcase className={cls} />;
    case 'Eyewear':
      return <Glasses className={cls} />;
    case 'Drinkware':
      return <CupSoda className={cls} />;
    case 'Jewelry & Watches':
      return <Watch className={cls} />;
    case 'Documents & IDs':
      return <CreditCard className={cls} />;
    case 'Clothing':
      return <Shirt className={cls} />;
    default:
      return <Package className={cls} />;
  }
}

export const ItemVisual: React.FC<ItemVisualProps> = ({
  imageUrl,
  title,
  category,
  blurPublic = false,
  isOwner = false,
  aspectClass = 'aspect-[4/3]',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const shouldBlur = blurPublic && !isOwner;

  if (!imageUrl || failed) {
    return (
      <div
        className={`relative ${aspectClass} w-full bg-surface-subtle flex flex-col items-center justify-center gap-2.5 overflow-hidden ${className}`}
      >
        <CategoryIcon category={category} />
        <span className="text-xs font-medium text-ink-muted px-4 text-center line-clamp-1">
          {category}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative ${aspectClass} w-full bg-surface-subtle overflow-hidden ${className}`}>
      <img
        src={imageUrl}
        alt={shouldBlur ? `${category} listing photo blurred for privacy` : title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-300 ${
          shouldBlur ? 'blur-lg scale-110 brightness-95' : ''
        }`}
      />
      {shouldBlur && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/35 to-black/20 flex flex-col items-center justify-center px-4 text-center">
          <EyeOff className="w-5 h-5 text-white mb-1.5" aria-hidden="true" />
          <p className="text-xs font-medium text-white">Photo softened for privacy</p>
          <p className="text-[11px] text-white/80 mt-0.5">Verify ownership to view clearly</p>
        </div>
      )}
      {blurPublic && isOwner && (
        <div className="absolute bottom-2.5 left-2.5 bg-ink/80 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded">
          Blurred for public view
        </div>
      )}
    </div>
  );
};
