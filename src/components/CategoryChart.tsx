import { useState } from 'react';
import type { CategoryId, CategoryMeta } from '../types/finance';
import { formatCompactIDR, formatIDR } from '../utils/format';

export interface CategoryBreakdownItem {
  category: CategoryMeta;
  total: number;
  percentage: number;
}

interface CategoryChartProps {
  items: CategoryBreakdownItem[];
  totalExpense: number;
  onSelectCategory?: (categoryId: CategoryId) => void;
}

export function CategoryChart({
  items,
  totalExpense,
  onSelectCategory,
}: CategoryChartProps) {
  const [hoveredId, setHoveredId] = useState<CategoryId | null>(null);

  if (items.length === 0 || totalExpense <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="w-24 h-24 rounded-full border-4 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center mb-3">
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">0%</span>
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Belum ada pengeluaran pada filter ini
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
          Grafik proporsi kategori akan muncul otomatis setelah Anda mencatat pengeluaran.
        </p>
      </div>
    );
  }

  const activeItem = hoveredId ? items.find((i) => i.category.id === hoveredId) ?? null : null;

  const size = 196;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = items.map((item) => {
    const startPercent = cumulativePercent;
    const slicePercent = item.percentage;
    cumulativePercent += slicePercent;
    const dashLength = (slicePercent / 100) * circumference;
    const gapLength = circumference - dashLength;
    const rotateDeg = (startPercent / 100) * 360 - 90;

    return {
      ...item,
      dashArray: `${Math.max(0, dashLength - 1.5)} ${gapLength + 1.5}`,
      rotateDeg,
    };
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
      {/* Interactive SVG Donut */}
      <div className="md:col-span-5 flex justify-center">
        <div className="relative w-[196px] h-[196px]">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full overflow-visible"
            role="img"
            aria-label="Grafik proporsi pengeluaran per kategori"
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              className="stroke-slate-100 dark:stroke-slate-800"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => {
              const isDimmed = hoveredId !== null && hoveredId !== seg.category.id;
              return (
                <circle
                  key={seg.category.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.category.color}
                  strokeWidth={hoveredId === seg.category.id ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeLinecap="butt"
                  transform={`rotate(${seg.rotateDeg} ${size / 2} ${size / 2})`}
                  className="transition-all duration-150 cursor-pointer"
                  style={{ opacity: isDimmed ? 0.3 : 1 }}
                  onMouseEnter={() => setHoveredId(seg.category.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelectCategory?.(seg.category.id)}
                />
              );
            })}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[116px]">
              {activeItem ? activeItem.category.label : 'Total Keluar'}
            </span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {formatCompactIDR(activeItem ? activeItem.total : totalExpense)}
            </span>
            {activeItem && (
              <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                {activeItem.percentage.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Breakdown List */}
      <div className="md:col-span-7 space-y-2.5">
        {items.map((item) => {
          const isActive = hoveredId === item.category.id;
          return (
            <button
              key={item.category.id}
              type="button"
              onMouseEnter={() => setHoveredId(item.category.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => onSelectCategory?.(item.category.id)}
              className={`w-full text-left group rounded-lg px-2.5 py-2 transition-colors ${
                isActive
                  ? 'bg-slate-100 dark:bg-slate-800'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.category.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.category.label}
                  </span>
                </div>
                <div className="flex items-baseline gap-2.5 shrink-0 font-mono tabular-nums">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {item.percentage.toFixed(0)}%
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {formatIDR(item.total)}
                  </span>
                </div>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${Math.max(2, item.percentage)}%`,
                    backgroundColor: item.category.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
