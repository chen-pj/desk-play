import React, { useState } from 'react';
import type { AvatarId } from './types';

import coderImg from '../assets/images/avatar_human_coder_1797556319803.jpg';
import designerImg from '../assets/images/avatar_human_designer_1797556318246.jpg';
import baristaImg from '../assets/images/avatar_human_barista_1797556320749.jpg';
import shibaImg from '../assets/images/avatar_animal_shiba_1797556322379.jpg';
import catImg from '../assets/images/avatar_animal_cat_1797556321301.jpg';
import capybaraImg from '../assets/images/avatar_animal_capybara_1797556321455.jpg';

export interface AvatarMeta {
  id: AvatarId;
  label: string;
  category: '人偶' | '動物玩偶';
  image: string;
  fallbackBg: string;
}

export const AVATAR_CATALOG: AvatarMeta[] = [
  { id: 'human-coder', label: '工程師', category: '人偶', image: coderImg, fallbackBg: '#E2E8F0' },
  { id: 'human-designer', label: '設計師', category: '人偶', image: designerImg, fallbackBg: '#F3E8D8' },
  { id: 'human-barista', label: '咖啡師', category: '人偶', image: baristaImg, fallbackBg: '#EADBC8' },
  { id: 'animal-shiba', label: '柴犬玩偶', category: '動物玩偶', image: shibaImg, fallbackBg: '#F1E7D8' },
  { id: 'animal-cat', label: '橘貓玩偶', category: '動物玩偶', image: catImg, fallbackBg: '#F6EFE4' },
  { id: 'animal-capybara', label: '水豚玩偶', category: '動物玩偶', image: capybaraImg, fallbackBg: '#DDD6CE' },
];

export function normalizeAvatarId(raw: string | null | undefined): AvatarId {
  if (raw && AVATAR_CATALOG.some((a) => a.id === raw)) {
    return raw as AvatarId;
  }
  return 'human-coder';
}

export function getAvatarMeta(id: AvatarId | string): AvatarMeta {
  return AVATAR_CATALOG.find((a) => a.id === id) || AVATAR_CATALOG[0];
}

export const AvatarPortrait: React.FC<{
  id: AvatarId;
  className?: string;
}> = ({ id, className = 'w-10 h-10' }) => {
  const meta = getAvatarMeta(id);
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        role="img"
        aria-label={meta.label}
        className={`${className} rounded-full border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 select-none shrink-0`}
        style={{ backgroundColor: meta.fallbackBg }}
      >
        {meta.label.slice(0, 1)}
      </div>
    );
  }

  return (
    <img
      src={meta.image}
      alt={meta.label}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${className} rounded-full object-cover border border-slate-200/90 bg-slate-100 select-none shrink-0`}
    />
  );
};

export const AvatarSvg = AvatarPortrait;
