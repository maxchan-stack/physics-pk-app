import React from 'react';

/**
 * 全域物理箭頭配色 token（講義公版規格 §7.1，黑板 SVG 與 Canvas sim 共用）。
 *
 * canonical 值為淺底／印刷／圖例用色；黑板與 sim 為深綠底，
 * canonical 深藍（v #2563eb、T 深藍）在深底上對比不足，
 * 故圖內改用同色系的 onDark 提亮值，語意對應不變：
 *   速度 v = 藍、加速度 a／合力 = 紅、重力 mg = 紫、張力 T = 深藍、
 *   軌跡 = 灰色虛線（實體如擺繩、導軌用實線）。
 * 其他力（N、F_B 以外的接觸力等）用 force 薄荷綠、摩擦力 f 用橘，
 * 避免與上述五類混淆。新增圖形一律引用本檔，不得再寫死箭頭色。
 */
export const PHYS = {
  /** 速度 v（canonical 藍） */
  v: '#2563eb',
  vOnDark: '#5e9eff',
  /** 加速度 a 與合力／向心力（紅） */
  a: '#dc2626',
  aOnDark: '#ff8585',
  /** 重力 mg（紫） */
  mg: '#7c3aed',
  mgOnDark: '#c084fc',
  /** 張力 T（深藍） */
  tension: '#1e40af',
  tensionOnDark: '#93c5fd',
  /** 軌跡（灰，必虛線） */
  trajectory: '#9ca3af',
  trajectoryDash: '5 3',
  /** 其他力：正向力 N、一般外力 F（薄荷綠，深底用） */
  forceOnDark: '#6ee7b7',
  /** 摩擦力 f（橘，深底用） */
  frictionOnDark: '#f5a97f',
  /** 直角記號與子圖分隔線（深底用） */
  markOnDark: '#c9d4c5',
  dividerOnDark: '#556B5A',
} as const;

/**
 * 直角記號：給定角點與兩邊的單位向量，畫小方角 polyline。
 * @param props x,y 角點座標；ux,uy 與 vx,vy 兩邊單位向量；size 邊長（預設 9）
 */
export function RightAngleMark({
  x,
  y,
  ux,
  uy,
  vx,
  vy,
  size = 9,
  color = PHYS.markOnDark,
}: {
  x: number;
  y: number;
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  size?: number;
  color?: string;
}): React.ReactElement {
  const p1 = `${x + ux * size},${y + uy * size}`;
  const corner = `${x + (ux + vx) * size},${y + (uy + vy) * size}`;
  const p2 = `${x + vx * size},${y + vy * size}`;
  return (
    <polyline
      points={`${p1} ${corner} ${p2}`}
      fill="none"
      stroke={color}
      strokeWidth="1.2"
    />
  );
}

/**
 * 子圖分隔線：一圖多主題時以灰綠虛線切分子圖（一圖一問題），
 * 配合子圖標題的 (a)/(b) 視角標籤使用。
 */
export function SubfigureDivider({
  x1,
  y1,
  x2,
  y2,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}): React.ReactElement {
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={PHYS.dividerOnDark}
      strokeWidth="1.5"
      strokeDasharray="4 4"
    />
  );
}

/**
 * 箭頭配色圖例（淺底卡片用 canonical 色）：放在黑板下方，
 * 讓學生把圖內 onDark 提亮色對回 §7.1 標準色。
 */
export function ArrowColorLegend(): React.ReactElement {
  const items: { color: string; label: string; dashed?: boolean }[] = [
    { color: PHYS.v, label: '速度 v' },
    { color: PHYS.a, label: '加速度 a／合力' },
    { color: PHYS.mg, label: '重力 mg' },
    { color: PHYS.tension, label: '張力 T' },
    { color: PHYS.trajectory, label: '軌跡（虛線）', dashed: true },
  ];
  return (
    <div
      className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px] text-neutral-600"
      aria-label="箭頭配色圖例"
    >
      <span className="font-bold text-[#46594B]">箭頭配色</span>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <svg width="22" height="8" viewBox="0 0 22 8" aria-hidden="true">
            <line
              x1="1"
              y1="4"
              x2="16"
              y2="4"
              stroke={item.color}
              strokeWidth="2.2"
              strokeDasharray={item.dashed ? '4 2.5' : undefined}
            />
            {!item.dashed && <polygon points="21,4 15,1.2 15,6.8" fill={item.color} />}
          </svg>
          {item.label}
        </span>
      ))}
    </div>
  );
}
