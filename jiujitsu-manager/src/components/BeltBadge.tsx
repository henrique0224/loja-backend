import React from 'react';

interface BeltBadgeProps {
  belt: string;
  stripes: number;
}

const BELT_COLORS: Record<string, string> = {
  'Branca': 'bg-slate-100 text-slate-900 border-slate-300',
  'Cinza': 'bg-gray-400 text-white border-gray-500',
  'Amarela': 'bg-yellow-400 text-slate-900 border-yellow-500',
  'Laranja': 'bg-orange-500 text-white border-orange-600',
  'Verde': 'bg-emerald-600 text-white border-emerald-700',
  'Azul': 'bg-blue-600 text-white border-blue-700',
  'Roxa': 'bg-purple-700 text-white border-purple-800',
  'Marrom': 'bg-amber-900 text-white border-amber-950',
  'Preta': 'bg-zinc-950 text-white border-red-600',
};

export const BeltBadge: React.FC<BeltBadgeProps> = ({ belt, stripes }) => {
  const baseColor =
    Object.entries(BELT_COLORS).find(([key]) => belt.includes(key))?.[1] ||
    'bg-slate-200 text-slate-800 border-slate-300';

  const tipColor = belt === 'Preta' ? 'bg-red-600' : 'bg-zinc-900';

  return (
    <div className={`inline-flex items-center rounded border text-xs font-semibold overflow-hidden ${baseColor}`}>
      <span className="px-2 py-0.5">{belt}</span>
      <span className={`${tipColor} px-1.5 py-0.5 flex items-center gap-0.5`}>
        {Array.from({ length: Math.min(stripes, 4) }).map((_, i) => (
          <span key={i} className="w-1 h-3 bg-white inline-block rounded-xs" />
        ))}
        {stripes === 0 && <span className="text-[10px] text-white/60">0°</span>}
      </span>
    </div>
  );
};