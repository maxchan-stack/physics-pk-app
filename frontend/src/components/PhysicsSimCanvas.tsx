import React, { useEffect, useRef, useState } from 'react';
import { FlaskConical, Pause, Play, RotateCcw } from 'lucide-react';
import { PHYS } from './BlackboardTokens';
import { MathText } from './MathText';

export type SimType =
  | 'vernier'
  | 'chase'
  | 'vertical'
  | 'river'
  | 'projectile'
  | 'shm'
  | 'incline'
  | 'orbit'
  | 'collision'
  | 'standing_wave';

interface PhysicsSimCanvasProps {
  simType: SimType;
}

export const LESSON_SIM_MAP: Record<string, SimType> = {
  'c-g11-1-2': 'vernier',
  'c-g10-2-2': 'chase',
  'c-g11-2-2': 'chase',
  'c-g11-2-3': 'vertical',
  'c-g11-3-1': 'river',
  'c-g11-3-2': 'projectile',
  'c-g11-3-3': 'shm',
  'c-g11-4-1': 'incline',
  'c-g11-4-2': 'incline',
  'c-g10-2-1': 'orbit',
  'c-g11-5-2': 'orbit',
  'c-g11-6-1': 'collision',
  'c-g11-6-3': 'collision',
  'c-g12-1-1': 'standing_wave',
};

const SIM_META: Record<SimType, { title: string; subtitle: string }> = {
  vernier: {
    title: '游標尺精密讀數互動模擬（精度 0.05 mm）',
    subtitle: '拖曳待測物寬度，觀察主尺整數刻度與游標尺 20 格中哪一條刻線完全對齊',
  },
  chase: {
    title: '直線追趕與 v-t 圖互動模擬',
    subtitle: '拖曳參數觀察後車何時追上前車，以及兩車速率相等時的極值間距',
  },
  vertical: {
    title: '鉛直上拋與自由落體對稱性模擬',
    subtitle: '調整初速與重力加速度（可模擬地球或月球），觀察上升與下降時間及速度對稱',
  },
  river: {
    title: '渡河速度向量合成模擬',
    subtitle: '調整船速、水速與船頭方向，觀察實際航線與最短渡河時間',
  },
  projectile: {
    title: '斜向拋射軌跡與互餘角模擬',
    subtitle: '比較不同仰角與初速下的最大高度 H、飛行時間 T 與水平射程 R',
  },
  shm: {
    title: '等速率圓周運動與簡諧運動 (SHM) 投影模擬',
    subtitle: '調整振幅 A 與角頻率 ω，觀察參考圓投影如何生成簡諧振盪與餘弦波形',
  },
  incline: {
    title: '斜面受力分解與摩擦力模擬',
    subtitle: '調整傾角 θ 與摩擦係數 μ，即時檢視重力分量與物體加速度',
  },
  orbit: {
    title: '克卜勒橢圓軌道與等面積定律模擬',
    subtitle: '改變離心率 e，觀察近日點加速、遠日點減速與相等時間掃過面積',
  },
  collision: {
    title: '一維彈性與非彈性碰撞模擬',
    subtitle: '調整兩球質量、初速與恢復係數 e，驗證總動量守恆與動能損耗差異',
  },
  standing_wave: {
    title: '弦上駐波與諧音節點模擬',
    subtitle: '切換第 n 諧音，觀察入射波與反射波疊加如何形成固定不動的波節 (N) 與波腹 (A)',
  },
};

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  label?: string,
  lineWidth = 2.2,
  dashed = false
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const head = 7;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
    ctx.fillText(label, x2 + 6 * Math.cos(angle), y2 + 6 * Math.sin(angle) + 3);
  }
  ctx.restore();
}

/** Canvas 直角記號：角點 (x,y) 與兩邊單位向量 (ux,uy)、(vx,vy) */
function drawRightAngle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  size = 9
) {
  ctx.save();
  ctx.strokeStyle = PHYS.markOnDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + ux * size, y + uy * size);
  ctx.lineTo(x + (ux + vx) * size, y + (uy + vy) * size);
  ctx.lineTo(x + vx * size, y + vy * size);
  ctx.stroke();
  ctx.restore();
}

export function PhysicsSimCanvas({ simType }: PhysicsSimCanvasProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState<boolean>(true);
  const [resetTick, setResetTick] = useState<number>(0);

  // 0. Vernier params
  const [vernierMm, setVernierMm] = useState<number>(12.35);

  // 1. Chase params
  const [vFront, setVFront] = useState<number>(12);
  const [aRear, setARear] = useState<number>(4);
  const [gap0, setGap0] = useState<number>(25);

  // 2. Vertical throw params
  const [vertV0, setVertV0] = useState<number>(25);
  const [vertG, setVertG] = useState<number>(9.8);

  // 3. River params
  const [vBoat, setVBoat] = useState<number>(5);
  const [vRiver, setVRiver] = useState<number>(3);
  const [boatAngle, setBoatAngle] = useState<number>(0);

  // 4. Projectile params
  const [projV0, setProjV0] = useState<number>(28);
  const [projDeg, setProjDeg] = useState<number>(45);
  const [showComplement, setShowComplement] = useState<boolean>(true);

  // 5. SHM params
  const [shmAmp, setShmAmp] = useState<number>(48);
  const [shmOmega, setShmOmega] = useState<number>(2.0);

  // 6. Incline params
  const [inclineDeg, setInclineDeg] = useState<number>(30);
  const [mu, setMu] = useState<number>(0.25);

  // 7. Orbit params
  const [ecc, setEcc] = useState<number>(0.55);

  // 8. Collision params
  const [m1, setM1] = useState<number>(2);
  const [m2, setM2] = useState<number>(4);
  const [u1, setU1] = useState<number>(6);
  const [restitution, setRestitution] = useState<number>(1.0);

  // 9. Standing wave params
  const [harmonicN, setHarmonicN] = useState<number>(3);
  const [showComponents, setShowComponents] = useState<boolean>(true);

  const timeRef = useRef<number>(0);

  useEffect(() => {
    timeRef.current = 0;
  }, [
    simType,
    resetTick,
    vFront,
    aRear,
    gap0,
    vertV0,
    vertG,
    vBoat,
    vRiver,
    boatAngle,
    projV0,
    projDeg,
    shmAmp,
    shmOmega,
    inclineDeg,
    mu,
    ecc,
    m1,
    m2,
    u1,
    restitution,
    harmonicN,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing) {
        timeRef.current += dt;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 440;
      const cssH = 220;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Pine-green chalkboard background
      ctx.fillStyle = '#1b3630';
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.strokeStyle = 'rgba(227, 243, 240, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < cssW; gx += 20) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, cssH);
        ctx.stroke();
      }
      for (let gy = 20; gy < cssH; gy += 20) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cssW, gy);
        ctx.stroke();
      }

      const t = timeRef.current;

      if (simType === 'vernier') {
        const mainInt = Math.floor(vernierMm + 1e-6);
        const vernierIdx = Math.round((vernierMm - mainInt) / 0.05) % 20;
        // 游標尺總跨度 = 待測寬度（上限 28 mm）+ 游標 20 格跨的 19 mm = 47 mm，
        // 比例必須以 47 mm 計，否則寬度大時游標尺右端（與對齊的主尺刻線）會被裁掉。
        // 右端再預留游標板邊 10px + 右邊距 18px，任何寬度下整把尺都在畫布內。
        const zeroX = 36;
        const pxPerMm = Math.min(11, (cssW - zeroX - 18 - 10) / 47);
        const mainY = 96;
        const vernY = 128;

        // Main scale bar
        ctx.fillStyle = 'rgba(232,243,240,0.14)';
        ctx.fillRect(18, mainY - 34, cssW - 36, 34);
        ctx.strokeStyle = '#ECEEE6';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(18, mainY);
        ctx.lineTo(cssW - 18, mainY);
        ctx.stroke();

        // Main scale ticks (0..47 mm)：對齊刻線最遠在主尺 mainInt+19（≤46 mm），
        // 主尺必須畫到 47 mm 才不會讓黃色對齊虛線落在無刻度區。
        ctx.font = '10px "Montserrat", sans-serif';
        ctx.fillStyle = '#ECEEE6';
        for (let mm = 0; mm <= 47; mm++) {
          const x = zeroX + mm * pxPerMm;
          if (x > cssW - 22) break;
          const isTen = mm % 10 === 0;
          const isFive = mm % 5 === 0;
          const h = isTen ? 18 : isFive ? 13 : 8;
          ctx.beginPath();
          ctx.moveTo(x, mainY);
          ctx.lineTo(x, mainY - h);
          ctx.stroke();
          if (isTen) {
            ctx.fillText(String(mm), x - 5, mainY - 21);
          }
        }

        // Measured object highlight between 0 and vernierMm
        const vZeroX = zeroX + vernierMm * pxPerMm;
        ctx.fillStyle = 'rgba(125,211,200,0.28)';
        ctx.fillRect(zeroX, mainY + 2, Math.max(0, vZeroX - zeroX), 26);

        // Vernier sliding scale (20 divisions spanning 19 mm -> each div = 0.95 mm)
        ctx.fillStyle = 'rgba(252,226,88,0.15)';
        ctx.fillRect(vZeroX - 6, vernY, 19 * pxPerMm + 16, 36);
        ctx.strokeStyle = '#E8D9A8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(vZeroX - 6, vernY);
        ctx.lineTo(vZeroX + 19 * pxPerMm + 10, vernY);
        ctx.stroke();

        for (let k = 0; k <= 20; k++) {
          const x = vZeroX + k * 0.95 * pxPerMm;
          const aligned = k === vernierIdx;
          ctx.strokeStyle = aligned ? '#ffdf5d' : 'rgba(252,226,88,0.75)';
          ctx.lineWidth = aligned ? 2.4 : 1.1;
          const h = k % 5 === 0 ? 16 : 10;
          ctx.beginPath();
          ctx.moveTo(x, vernY);
          ctx.lineTo(x, vernY + h);
          ctx.stroke();
          if (aligned) {
            ctx.strokeStyle = 'rgba(255,223,93,0.7)';
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(x, mainY - 20);
            ctx.lineTo(x, vernY + 28);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          if (k % 5 === 0) {
            ctx.fillStyle = aligned ? '#ffdf5d' : '#ECEEE6';
            ctx.fillText(String(k), x - 3, vernY + 29);
          }
        }

        ctx.fillStyle = '#E8D9A8';
        ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `主尺 ${mainInt} mm + 游標第 ${vernierIdx} 格 × 0.05 = ${vernierMm.toFixed(2)} mm`,
          16,
          22
        );
        ctx.fillStyle = '#7dd3c8';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText('黃色虛線標示主尺與游標尺完全對齊的刻線位置', 16, 40);
      } else if (simType === 'chase') {
        const disc = vFront * vFront + 2 * aRear * gap0;
        const tCatch = (vFront + Math.sqrt(disc)) / aRear;
        // 追上後 1 s 就 wrap 重播，不讓車一路衝到右緣再被 clamp 黏住。
        // 實際播放一輪夾在 6–12 s：追上很快時慢動作、很慢時快轉，
        // 但模擬時鐘 t 標示的仍是真實物理時間，兩車共用同一時鐘。
        const tEnd = tCatch + 1.0;
        const loopReal = Math.min(12, Math.max(6, tEnd));
        const simT = (t * (tEnd / loopReal)) % tEnd;

        const xRear = 0.5 * aRear * simT * simT;
        const xFront = gap0 + vFront * simT;
        // 比例以「結束瞬間最遠的車」為準並預留右邊距 44px（車身半寬 + 標籤），
        // 兩車用同一線性比例、不各自 clamp，故相對間距 (xFront−xRear)×xScale 全程正確。
        const originX = 28;
        const xMax = Math.max(gap0 + vFront * tEnd, 0.5 * aRear * tEnd * tEnd, 1);
        const xScale = (cssW - originX - 44) / xMax;

        const roadY = 64;
        ctx.strokeStyle = 'rgba(232,243,240,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(24, roadY);
        ctx.lineTo(cssW - 24, roadY);
        ctx.stroke();

        const rx = originX + xRear * xScale;
        const fx = originX + xFront * xScale;
        // 標籤夾在畫布內（寬約 55px），不跟著車被裁掉
        const labelX = (cx: number) =>
          Math.min(Math.max(12, cx - 22), Math.max(12, cssW - 64));

        ctx.fillStyle = '#E8D9A8';
        ctx.fillRect(rx - 10, roadY - 16, 20, 11);
        ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
        ctx.fillText('後車(加速)', labelX(rx), roadY - 22);

        ctx.fillStyle = '#7dd3c8';
        ctx.fillRect(fx - 10, roadY - 16, 20, 11);
        ctx.fillText('前車(等速)', labelX(fx), roadY + 14);

        const gx0 = 38;
        const gy0 = 192;
        const gw = cssW - 76;
        const gh = 78;
        ctx.strokeStyle = 'rgba(232,243,240,0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(gx0, gy0 - gh);
        ctx.lineTo(gx0, gy0);
        ctx.lineTo(gx0 + gw, gy0);
        ctx.stroke();

        const vMax = Math.max(vFront * 1.6, aRear * tEnd, 10);
        const yVf = gy0 - (vFront / vMax) * gh;
        ctx.strokeStyle = '#7dd3c8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx0, yVf);
        ctx.lineTo(gx0 + gw, yVf);
        ctx.stroke();

        ctx.strokeStyle = '#E8D9A8';
        ctx.beginPath();
        ctx.moveTo(gx0, gy0);
        ctx.lineTo(gx0 + gw, gy0 - Math.min(1, (aRear * tEnd) / vMax) * gh);
        ctx.stroke();

        const tx = gx0 + (simT / tEnd) * gw;
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(tx, gy0 - gh);
        ctx.lineTo(tx, gy0);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `t = ${simT.toFixed(1)} s｜前−後間距 ${(xFront - xRear).toFixed(1)} m`,
          gx0 + 4,
          gy0 - gh + 10
        );
        ctx.fillStyle = '#E8D9A8';
        ctx.fillText(`追上時間 ≈ ${tCatch.toFixed(2)} s｜最遠距在 t = ${(vFront / aRear).toFixed(2)} s`, 20, 18);
      } else if (simType === 'vertical') {
        const tPeak = vertV0 / vertG;
        const tTotal = 2 * tPeak;
        const maxH = (vertV0 * vertV0) / (2 * vertG);
        const simT = t % (tTotal + 0.8);
        const curT = Math.min(simT, tTotal);
        const curY = Math.max(0, vertV0 * curT - 0.5 * vertG * curT * curT);
        const curV = vertV0 - vertG * curT;

        // Left side: vertical motion tube
        const trackX = 72;
        const botY = 192;
        const topY = 42;
        const hPx = botY - topY;

        ctx.strokeStyle = 'rgba(232,243,240,0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(trackX - 24, botY);
        ctx.lineTo(trackX + 24, botY);
        ctx.stroke();

        ctx.strokeStyle = PHYS.trajectory;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(trackX, botY);
        ctx.lineTo(trackX, topY);
        ctx.stroke();
        ctx.setLineDash([]);

        const ballY = botY - (curY / Math.max(maxH, 1)) * hPx;
        ctx.fillStyle = '#E8D9A8';
        ctx.beginPath();
        ctx.arc(trackX, ballY, 7, 0, Math.PI * 2);
        ctx.fill();

        const vArrow = (curV / Math.max(vertV0, 1)) * 38;
        if (Math.abs(vArrow) > 2) {
          drawArrow(ctx, trackX + 14, ballY, trackX + 14, ballY - vArrow, PHYS.vOnDark, 'v');
        }

        drawArrow(ctx, trackX - 16, ballY, trackX - 16, Math.min(ballY + 30, 212), PHYS.aOnDark, 'a=g', 2);

        // Right side: y-t parabola showing symmetry
        const gx0 = 150;
        const gy0 = 192;
        const gw = cssW - 176;
        const gh = 132;
        ctx.strokeStyle = 'rgba(232,243,240,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(gx0, gy0 - gh);
        ctx.lineTo(gx0, gy0);
        ctx.lineTo(gx0 + gw, gy0);
        ctx.stroke();

        // Symmetry vertical line at tPeak
        ctx.strokeStyle = 'rgba(252,226,88,0.45)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(gx0 + gw * 0.5, gy0 - gh);
        ctx.lineTo(gx0 + gw * 0.5, gy0);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#7dd3c8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const ti = (tTotal * i) / 50;
          const yi = vertV0 * ti - 0.5 * vertG * ti * ti;
          const px = gx0 + (ti / tTotal) * gw;
          const py = gy0 - (yi / Math.max(maxH, 1)) * gh;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        const dotX = gx0 + (curT / tTotal) * gw;
        const dotY = gy0 - (curY / Math.max(maxH, 1)) * gh;
        ctx.fillStyle = '#E8D9A8';
        ctx.beginPath();
        ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `最高點 H = ${maxH.toFixed(1)} m｜上升 = 下降 = ${tPeak.toFixed(2)} s｜v = ${curV.toFixed(1)} m/s`,
          14,
          18
        );
      } else if (simType === 'river') {
        const rad = (boatAngle * Math.PI) / 180;
        const vx = vRiver - vBoat * Math.sin(rad);
        const vy = vBoat * Math.cos(rad);
        const riverW = 120;
        const topY = 48;
        const botY = topY + riverW;

        ctx.fillStyle = 'rgba(197,139,89,0.22)';
        ctx.fillRect(0, 26, cssW, 22);
        ctx.fillRect(0, botY, cssW, 24);
        ctx.fillStyle = 'rgba(125,211,200,0.14)';
        ctx.fillRect(0, topY, cssW, riverW);

        ctx.strokeStyle = 'rgba(125,211,200,0.35)';
        ctx.lineWidth = 1.2;
        const offset = (t * vRiver * 14) % 40;
        for (let row = 0; row < 3; row++) {
          const y = topY + 26 + row * 34;
          for (let x = -40 + offset; x < cssW; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 18, y);
            ctx.stroke();
          }
        }

        const startX = cssW * 0.36;
        const tCross = 60 / Math.max(vy, 0.2);
        const loopT = t % (tCross + 1.2);
        const frac = Math.min(1, loopT / tCross);
        const driftPx = (vx / Math.max(vy, 0.2)) * riverW;
        const bx = startX + driftPx * frac;
        const by = botY - riverW * frac;

        ctx.strokeStyle = PHYS.trajectory;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(startX, botY);
        ctx.lineTo(startX + driftPx, topY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#E8D9A8';
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();

        const vScale = 8;
        // 分量（虛線藍）＋合速度（實線藍）＋分量平行四邊形；船頭正對岸時 v船 ⊥ v水 加直角記號
        const boatTipX = bx - vBoat * Math.sin(rad) * vScale;
        const boatTipY = by - vBoat * Math.cos(rad) * vScale;
        const riverTipX = bx + vRiver * vScale;
        const sumTipX = bx + vx * vScale;
        const sumTipY = by - vy * vScale;
        ctx.strokeStyle = 'rgba(201,212,197,0.55)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(boatTipX, boatTipY);
        ctx.lineTo(sumTipX, sumTipY);
        ctx.lineTo(riverTipX, by);
        ctx.stroke();
        ctx.setLineDash([]);
        drawArrow(ctx, bx, by, boatTipX, boatTipY, PHYS.vOnDark, 'v船', 2, true);
        drawArrow(ctx, bx, by, riverTipX, by, PHYS.vOnDark, 'v水', 2, true);
        drawArrow(ctx, bx, by, sumTipX, sumTipY, PHYS.vOnDark, 'v合', 2.6);
        if (boatAngle === 0) drawRightAngle(ctx, bx, by, 0, -1, 1, 0);

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        const driftM = vx * tCross;
        ctx.fillText(
          `河寬 60 m｜渡河時間 ${tCross.toFixed(1)} s｜下游偏移 ${driftM >= 0 ? '+' : ''}${driftM.toFixed(1)} m`,
          14,
          18
        );
      } else if (simType === 'projectile') {
        const g = 9.8;
        const rad = (projDeg * Math.PI) / 180;
        const vx = projV0 * Math.cos(rad);
        const vy0 = projV0 * Math.sin(rad);
        const tFlight = (2 * vy0) / g;
        const range = vx * tFlight;
        const maxH = (vy0 * vy0) / (2 * g);

        const maxScaleR = Math.max(range, (projV0 * projV0) / g, 40);
        const maxScaleH = Math.max(maxH, (projV0 * projV0) / (2 * g), 20);
        const groundY = 188;
        // x/y 等比例（同一 px/m），切線方向與仰角不失真；水平置中
        const sEq = Math.min((cssW - 64) / maxScaleR, 140 / maxScaleH);
        const sx = sEq;
        const sy = sEq;
        const originX = (cssW - maxScaleR * sEq) / 2;

        ctx.strokeStyle = 'rgba(232,243,240,0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(16, groundY);
        ctx.lineTo(cssW - 16, groundY);
        ctx.stroke();

        if (showComplement && projDeg !== 45) {
          const cRad = ((90 - projDeg) * Math.PI) / 180;
          const cvx = projV0 * Math.cos(cRad);
          const cvy = projV0 * Math.sin(cRad);
          const ctF = (2 * cvy) / g;
          ctx.strokeStyle = PHYS.trajectory;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let i = 0; i <= 50; i++) {
            const ti = (ctF * i) / 50;
            const px = originX + cvx * ti * sx;
            const py = groundY - (cvy * ti - 0.5 * g * ti * ti) * sy;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.strokeStyle = PHYS.trajectory;
        ctx.setLineDash([5, 3]);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const ti = (tFlight * i) / 60;
          const px = originX + vx * ti * sx;
          const py = groundY - (vy0 * ti - 0.5 * g * ti * ti) * sy;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const simT = t % (tFlight + 0.9);
        const curT = Math.min(simT, tFlight);
        const bx = originX + vx * curT * sx;
        const by = groundY - (vy0 * curT - 0.5 * g * curT * curT) * sy;
        const curVy = vy0 - g * curT;

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();

        drawArrow(ctx, bx, by, bx + vx * 1.1, by, PHYS.vOnDark, 'vx', 1.8, true);
        drawArrow(ctx, bx, by, bx, by - curVy * 1.1, PHYS.vOnDark, 'vy', 1.8, true);
        drawArrow(ctx, bx, by, bx + vx * 1.1, by - curVy * 1.1, PHYS.vOnDark, 'v', 2.4);
        drawArrow(ctx, bx - 12, by, bx - 12, by + 26, PHYS.aOnDark, 'a=g', 2);
        drawRightAngle(ctx, bx, by, 1, 0, 0, curVy >= 0 ? -1 : 1, 8);

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `最大高度 H = ${maxH.toFixed(1)} m｜水平射程 R = ${range.toFixed(1)} m｜飛行 ${tFlight.toFixed(2)} s`,
          14,
          18
        );
      } else if (simType === 'shm') {
        const cx = 82;
        const cy = 122;
        const r = shmAmp;
        const theta = t * shmOmega;
        const px = cx + r * Math.cos(theta);
        const py = cy - r * Math.sin(theta);

        // Reference circle
        ctx.strokeStyle = PHYS.trajectory;
        ctx.setLineDash([5, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Radius vector（半徑，非速度，用中性色）
        drawArrow(ctx, cx, cy, px, py, '#c9d4c5', '', 2);
        // 切線速度 v（藍，⊥ 半徑）與向心加速度 a_c（紅，指向圓心）＋直角記號
        const vDirX = -Math.sin(theta);
        const vDirY = -Math.cos(theta);
        const vLen = Math.min(38, shmOmega * r * 0.4);
        drawArrow(ctx, px, py, px + vDirX * vLen, py + vDirY * vLen, PHYS.vOnDark, 'v', 2.2);
        const aDirX = -Math.cos(theta);
        const aDirY = Math.sin(theta);
        const aLen = Math.min(38, shmOmega * shmOmega * r * 0.22);
        drawArrow(ctx, px, py, px + aDirX * aLen, py + aDirY * aLen, PHYS.aOnDark, 'a_c', 2.2);
        drawRightAngle(ctx, px, py, vDirX, vDirY, aDirX, aDirY, 8);
        ctx.fillStyle = '#7dd3c8';
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();

        // Projection line to wave origin
        const waveX0 = 166;
        const waveW = cssW - waveX0 - 18;
        ctx.strokeStyle = 'rgba(252,226,88,0.6)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(waveX0, py);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center axis for wave
        ctx.strokeStyle = 'rgba(227,243,240,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(waveX0, cy);
        ctx.lineTo(waveX0 + waveW, cy);
        ctx.stroke();

        // Oscillating block on vertical axis at waveX0
        ctx.fillStyle = '#E8D9A8';
        ctx.beginPath();
        ctx.arc(waveX0, py, 6, 0, Math.PI * 2);
        ctx.fill();

        // Sine wave trail
        ctx.strokeStyle = '#E8D9A8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const wx = waveX0 + (waveW * i) / 80;
          const phase = theta - (i / 80) * Math.PI * 3;
          const wy = cy - r * Math.sin(phase);
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();

        const period = (2 * Math.PI) / shmOmega;
        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `週期 T = ${period.toFixed(2)} s｜v_max = ωA = ${(shmOmega * (shmAmp / 10)).toFixed(1)}｜a_max = ω²A = ${(shmOmega * shmOmega * (shmAmp / 10)).toFixed(1)}`,
          14,
          18
        );
      } else if (simType === 'incline') {
        const g = 9.8;
        const rad = (inclineDeg * Math.PI) / 180;
        const sinT = Math.sin(rad);
        const cosT = Math.cos(rad);
        const netAcc = Math.max(0, g * (sinT - mu * cosT));
        const sliding = netAcc > 0.01;
        // 沿斜面向下單位向量 u、斜面外法線單位向量 n（螢幕座標 y 向下）
        const ux = cosT;
        const uy = sinT;
        const nx = sinT;
        const ny = -cosT;

        const baseX = cssW * 0.78;
        const baseY = 190;
        const slopeLen = 195;
        const topX = baseX - slopeLen * cosT;
        const topY = baseY - slopeLen * sinT;

        ctx.fillStyle = 'rgba(227,243,240,0.12)';
        ctx.strokeStyle = 'rgba(227,243,240,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(baseX, baseY);
        ctx.lineTo(topX, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 傾角 θ 弧（底角：地面與斜面之間）與楔形直角記號
        ctx.strokeStyle = 'rgba(227,243,240,0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(baseX, baseY, 34, Math.PI, Math.PI + rad);
        ctx.stroke();
        ctx.fillStyle = '#ECEEE6';
        ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
        ctx.fillText('θ', baseX - 46, baseY - 6);
        ctx.beginPath();
        ctx.moveTo(topX, baseY - 10);
        ctx.lineTo(topX + 10, baseY - 10);
        ctx.lineTo(topX + 10, baseY);
        ctx.stroke();

        const maxDist = slopeLen - 64;
        const slideT = sliding ? t % (Math.sqrt((2 * maxDist) / (netAcc * 28)) + 0.9) : 0;
        const dist = sliding ? Math.min(maxDist, 0.5 * netAcc * 28 * slideT * slideT) : 28;
        // 物塊高 20（半高 10）：中心沿法線離斜面恰 10px，底面貼合斜面（不懸空）
        const cx = topX + (dist + 22) * ux + 10 * nx;
        const cy = topY + (dist + 22) * uy + 10 * ny;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rad);
        ctx.fillStyle = '#E8D9A8';
        ctx.fillRect(-14, -10, 28, 20);
        ctx.restore();

        // 力箭頭長度比例：mg 全長 fScale，分量依 sinθ / cosθ 縮放
        const fScale = 40;
        const mgTipX = cx;
        const mgTipY = cy + fScale;
        const sinTipX = cx + fScale * sinT * ux;
        const sinTipY = cy + fScale * sinT * uy;
        const cosTipX = cx - fScale * cosT * nx;
        const cosTipY = cy - fScale * cosT * ny;

        // 分量平行四邊形（矩形）：mg sinθ 尖端、mg cosθ 尖端各連到 mg 尖端
        ctx.strokeStyle = 'rgba(192,132,252,0.65)'; // mg 分量矩形（紫）
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sinTipX, sinTipY);
        ctx.lineTo(mgTipX, mgTipY);
        ctx.lineTo(cosTipX, cosTipY);
        ctx.stroke();
        ctx.setLineDash([]);

        // mg（紫，實線）與其兩分量（紫，虛線）：mg sinθ 沿斜面、mg cosθ 垂直壓入斜面
        drawArrow(ctx, cx, cy, sinTipX, sinTipY, PHYS.mgOnDark, undefined, 2, true);
        drawArrow(ctx, cx, cy, cosTipX, cosTipY, PHYS.mgOnDark, undefined, 2, true);
        drawArrow(ctx, cx, cy, mgTipX, mgTipY, PHYS.mgOnDark, 'mg', 2.4);
        ctx.fillStyle = '#d8b4fe';
        ctx.font = 'bold 10.5px "Noto Sans TC", sans-serif';
        ctx.fillText('mg sinθ', sinTipX + 5, sinTipY + 12);
        ctx.fillText('mg cosθ', cosTipX - 52, cosTipY + 4);

        // 兩分量互相垂直的直角記號（質心處，u 與 −n 之間）
        ctx.strokeStyle = 'rgba(216,180,254,0.8)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + 8 * ux, cy + 8 * uy);
        ctx.lineTo(cx + 8 * ux - 8 * nx, cy + 8 * uy - 8 * ny);
        ctx.lineTo(cx - 8 * nx, cy - 8 * ny);
        ctx.stroke();

        // 接觸面中心；N 與 f 都作用在接觸面（非質心），且沿斜面錯開避免與分量共線重疊
        const contactX = cx - 10 * nx;
        const contactY = cy - 10 * ny;
        // N：斜面施的正向力（大小恰 = mg cosθ，但不是重力分量），方向沿外法線 n
        const nOx = contactX + 10 * ux;
        const nOy = contactY + 10 * uy;
        drawArrow(ctx, nOx, nOy, nOx + fScale * cosT * nx, nOy + fScale * cosT * ny, PHYS.forceOnDark, 'N', 2.2);
        // N⊥斜面直角記號（N 起點處，u 與 n 之間）
        ctx.strokeStyle = 'rgba(110,231,183,0.85)';
        ctx.beginPath();
        ctx.moveTo(nOx + 8 * ux, nOy + 8 * uy);
        ctx.lineTo(nOx + 8 * ux + 8 * nx, nOy + 8 * uy + 8 * ny);
        ctx.lineTo(nOx + 8 * nx, nOy + 8 * ny);
        ctx.stroke();

        // 摩擦力 f：沿接觸面向上（靜止時 = mg sinθ，下滑時 = μmg cosθ）
        const fLen = Math.min(sinT, mu * cosT) * fScale;
        const fOx = contactX - 10 * ux + 2 * nx;
        const fOy = contactY - 10 * uy + 2 * ny;
        if (fLen > 3) drawArrow(ctx, fOx, fOy, fOx - fLen * ux, fOy - fLen * uy, PHYS.frictionOnDark, 'f', 2);

        // 加速度 a（紅）：下滑時沿斜面向下，長度 ∝ a/g；畫在物塊上方避免與力箭頭重疊
        if (sliding) {
          const aLen = (netAcc / g) * fScale;
          const aOx = cx + 18 * nx - 12 * ux;
          const aOy = cy + 18 * ny - 12 * uy;
          drawArrow(ctx, aOx, aOy, aOx + aLen * ux, aOy + aLen * uy, PHYS.aOnDark, 'a', 2.2);
        }

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          sliding
            ? `下滑中｜a = g(sinθ - μcosθ) = ${netAcc.toFixed(2)} m/s²`
            : `靜止平衡｜tanθ = ${Math.tan(rad).toFixed(2)} ≤ μ = ${mu.toFixed(2)}（a = 0）`,
          14,
          18
        );
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText('N 是斜面的正向力（非重力分量），大小 N = mg cosθ', 14, 36);
      } else if (simType === 'orbit') {
        // a 同時受寬度與高度限制，確保 b ≤ 80，橢圓不超出畫布上下緣
        const a = Math.min(cssW * 0.34, 130, 80 / Math.sqrt(1 - ecc * ecc));
        const b = a * Math.sqrt(1 - ecc * ecc);
        const c = a * ecc;
        const centerX = cssW * 0.5;
        const centerY = 124;
        // 太陽在右焦點 (+c)：近日點在右端 (E=0, r=a(1−e))、遠日點在左端 (E=π, r=a(1+e))，
        // 與 r/a = 1 − e·cosE 及 M = E − e·sinE 的相位一致（舊版太陽在左焦點，近日/遠日顛倒）。
        const sunX = centerX + c;
        const sunY = centerY;

        const solveE = (meanAnomaly: number) => {
          let eAnom = meanAnomaly;
          for (let k = 0; k < 6; k++) {
            eAnom = eAnom - (eAnom - ecc * Math.sin(eAnom) - meanAnomaly) / (1 - ecc * Math.cos(eAnom));
          }
          return eAnom;
        };
        const pointAt = (meanAnomaly: number) => {
          const eAnom = solveE(meanAnomaly);
          return { x: centerX + a * Math.cos(eAnom), y: centerY + b * Math.sin(eAnom), eAnom };
        };

        const M = (t * 0.9) % (Math.PI * 2);
        const planet = pointAt(M);
        const px = planet.x;
        const py = planet.y;
        const rNorm = 1 - ecc * Math.cos(planet.eAnom);

        // 等面積扇形：兩段相同 ΔM（等時間）→ 面積皆 = ½ab·ΔM，故 A₁ = A₂；
        // 邊界點由橢圓參數式取樣，必落在橢圓上。一段跟隨行星，另一段在對側相位。
        const dM = 0.45;
        const drawSector = (mEnd: number, fill: string) => {
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.moveTo(sunX, sunY);
          for (let i = 0; i <= 64; i++) {
            const pt = pointAt(mEnd - dM + (dM * i) / 64);
            ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.fill();
        };
        drawSector(M, 'rgba(252,226,88,0.22)');
        drawSector(M + Math.PI, 'rgba(94,158,255,0.20)');

        // 軌跡：灰色虛線
        ctx.strokeStyle = PHYS.trajectory;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, a, b, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 太陽—行星連線（r）
        ctx.strokeStyle = 'rgba(227,243,240,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sunX, sunY);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = '#E8D9A8';
        ctx.beginPath();
        ctx.arc(sunX, sunY, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
        ctx.fillText('太陽', sunX - 11, sunY - 14);

        ctx.fillStyle = '#7dd3c8';
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();

        // 速度 v（藍）：方向沿橢圓切線 d/dE (−a·sinE, b·cosE)，
        // 長度 ∝ vis-viva 速率 √(2/(r/a) − 1)，近日快、遠日慢且比值正確。
        const txv = -a * Math.sin(planet.eAnom);
        const tyv = b * Math.cos(planet.eAnom);
        const tLen = Math.hypot(txv, tyv) || 1;
        const vLen = 18 * Math.sqrt(Math.max(0, 2 / rNorm - 1));
        drawArrow(ctx, px, py, px + (txv / tLen) * vLen, py + (tyv / tLen) * vLen, PHYS.vOnDark, 'v', 2.4);

        // 加速度 a（紅）：指向太陽，長度 ∝ 1/r²（以近日點長度 30px 為基準）
        const dxSun = sunX - px;
        const dySun = sunY - py;
        const rPx = Math.hypot(dxSun, dySun) || 1;
        const aLen = 30 * Math.pow((1 - ecc) / rNorm, 2);
        if (aLen > 4) {
          drawArrow(ctx, px, py, px + (dxSun / rPx) * aLen, py + (dySun / rPx) * aLen, PHYS.aOnDark, 'a', 2.2);
        }

        // 近日 / 遠日標示（右端近日、左端遠日）
        ctx.fillStyle = '#E8D9A8';
        ctx.font = '10.5px "Noto Sans TC", sans-serif';
        ctx.fillText('近日點', centerX + a - 38, centerY + 20);
        ctx.fillStyle = '#9ec5ff';
        ctx.fillText('遠日點', centerX - a + 4, centerY + 20);

        const vRatio = ecc < 1 ? (1 + ecc) / (1 - ecc) : 0;
        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `離心率 e = ${ecc.toFixed(2)}｜近日/遠日速率比 = ${vRatio.toFixed(2)}｜目前 r/a = ${rNorm.toFixed(2)}`,
          14,
          18
        );
        ctx.fillStyle = '#E8D9A8';
        ctx.fillText('等時間掃過等面積：A₁ = A₂（兩扇形 ΔM 相同）', 14, 36);
      } else if (simType === 'collision') {
        // Block 1 moves right with u1, Block 2 initially at rest (u2 = 0)
        const v1Final = ((m1 - restitution * m2) * u1) / (m1 + m2);
        const v2Final = ((1 + restitution) * m1 * u1) / (m1 + m2);
        const pTotal = m1 * u1;
        const keBefore = 0.5 * m1 * u1 * u1;
        const keAfter = 0.5 * m1 * v1Final * v1Final + 0.5 * m2 * v2Final * v2Final;
        const keLossPct = keBefore > 0 ? ((keBefore - keAfter) / keBefore) * 100 : 0;

        const floorY = 148;
        ctx.strokeStyle = 'rgba(232,243,240,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, floorY);
        ctx.lineTo(cssW - 20, floorY);
        ctx.stroke();

        const w1 = 22 + m1 * 3;
        const w2 = 22 + m2 * 3;
        const startX1 = 44;
        const startX2 = cssW * 0.48;
        const pxPerUnit = 18;
        const tHit = (startX2 - (startX1 + w1)) / Math.max(u1 * pxPerUnit, 1);
        const loopT = t % (tHit + 2.4);

        let x1: number;
        let x2: number;
        let curV1: number;
        let curV2: number;
        if (loopT < tHit) {
          x1 = startX1 + u1 * pxPerUnit * loopT;
          x2 = startX2;
          curV1 = u1;
          curV2 = 0;
        } else {
          const dtAfter = loopT - tHit;
          x1 = startX2 - w1 + v1Final * pxPerUnit * dtAfter;
          x2 = startX2 + v2Final * pxPerUnit * dtAfter;
          curV1 = v1Final;
          curV2 = v2Final;
        }

        // Draw blocks
        ctx.fillStyle = '#E8D9A8';
        ctx.fillRect(x1, floorY - w1, w1, w1);
        ctx.fillStyle = '#1b3630';
        ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
        ctx.fillText(`m₁`, x1 + w1 / 2 - 8, floorY - w1 / 2 + 4);

        ctx.fillStyle = '#7dd3c8';
        ctx.fillRect(x2, floorY - w2, w2, w2);
        ctx.fillStyle = '#1b3630';
        ctx.fillText(`m₂`, x2 + w2 / 2 - 8, floorY - w2 / 2 + 4);

        if (Math.abs(curV1) > 0.1) {
          drawArrow(ctx, x1 + w1 / 2, floorY - w1 - 12, x1 + w1 / 2 + curV1 * 8, floorY - w1 - 12, PHYS.vOnDark, `v₁=${curV1.toFixed(1)}`);
        }
        if (Math.abs(curV2) > 0.1) {
          drawArrow(ctx, x2 + w2 / 2, floorY - w2 - 12, x2 + w2 / 2 + curV2 * 8, floorY - w2 - 12, PHYS.vOnDark, `v₂=${curV2.toFixed(1)}`);
        }

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(`碰後速度：v₁' = ${v1Final.toFixed(2)} m/s｜v₂' = ${v2Final.toFixed(2)} m/s`, 14, 18);
        ctx.fillStyle = '#E8D9A8';
        ctx.fillText(`總動量守恆 P = ${pTotal.toFixed(1)} kg·m/s｜動能損耗 ${keLossPct.toFixed(1)}%`, 14, 198);
      } else if (simType === 'standing_wave') {
        const leftX = 32;
        const rightX = cssW - 32;
        const L = rightX - leftX;
        const midY = 122;
        const amp = 46;
        // 弦波速固定 ⇒ f_n = n·f₁、ω_n = n·ω₁（ω 隨諧音數 n 成正比，不可固定）
        const omega = 1.6 * harmonicN;

        // Equilibrium line
        ctx.strokeStyle = 'rgba(232,243,240,0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(leftX, midY);
        ctx.lineTo(rightX, midY);
        ctx.stroke();

        // Optional incident & reflected traveling waves
        if (showComponents) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = 'rgba(125,211,200,0.45)';
          ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const frac = i / 100;
            const y = midY - (amp / 2) * Math.sin(harmonicN * Math.PI * frac - omega * t);
            if (i === 0) ctx.moveTo(leftX + frac * L, y);
            else ctx.lineTo(leftX + frac * L, y);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(245,169,127,0.45)';
          ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const frac = i / 100;
            const y = midY - (amp / 2) * Math.sin(harmonicN * Math.PI * frac + omega * t);
            if (i === 0) ctx.moveTo(leftX + frac * L, y);
            else ctx.lineTo(leftX + frac * L, y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Superposed standing wave
        ctx.strokeStyle = '#E8D9A8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const frac = i / 120;
          const y = midY - amp * Math.sin(harmonicN * Math.PI * frac) * Math.cos(omega * t);
          if (i === 0) ctx.moveTo(leftX + frac * L, y);
          else ctx.lineTo(leftX + frac * L, y);
        }
        ctx.stroke();

        // Nodes (N) & Antinodes (A)
        ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
        for (let k = 0; k <= harmonicN; k++) {
          const nx = leftX + (k / harmonicN) * L;
          ctx.fillStyle = '#f5a97f';
          ctx.beginPath();
          ctx.arc(nx, midY, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText('N', nx - 4, midY + 18);
        }
        for (let k = 0; k < harmonicN; k++) {
          const ax = leftX + ((k + 0.5) / harmonicN) * L;
          ctx.fillStyle = '#7dd3c8';
          ctx.fillText('A', ax - 4, midY - amp - 8);
        }

        ctx.fillStyle = '#ECEEE6';
        ctx.font = '11px "Noto Sans TC", sans-serif';
        ctx.fillText(
          `第 ${harmonicN} 諧音｜波節 ${harmonicN + 1} 個、波腹 ${harmonicN} 個｜λ = 2L / ${harmonicN}｜f = ${harmonicN}f₁（ω ∝ n）`,
          14,
          18
        );
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    simType,
    playing,
    vernierMm,
    vFront,
    aRear,
    gap0,
    vertV0,
    vertG,
    vBoat,
    vRiver,
    boatAngle,
    projV0,
    projDeg,
    showComplement,
    shmAmp,
    shmOmega,
    inclineDeg,
    mu,
    ecc,
    m1,
    m2,
    u1,
    restitution,
    harmonicN,
    showComponents,
  ]);

  const meta = SIM_META[simType];

  return (
    <section className="mt-5 rounded-xl border border-[#46594B]/30 bg-[#F4F8F7] p-3.5">
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#46594B] uppercase">
            <FlaskConical className="w-3.5 h-3.5 text-[#A87C6B]" />
            互動物理實驗室
          </div>
          <h3 className="text-[15px] font-bold text-[#37473B] leading-snug mt-0.5">
            <MathText text={meta.title} />
          </h3>
          <p className="text-[12px] text-neutral-600 mt-0.5">
            <MathText text={meta.subtitle} />
          </p>
        </div>
        {simType !== 'vernier' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? '暫停模擬' : '播放模擬'}
              className="p-1.5 rounded-lg border border-[#DDD8CE] bg-white text-[#46594B] hover:bg-[#E8EAE3]"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setResetTick((n) => n + 1)}
              aria-label="重播模擬"
              className="p-1.5 rounded-lg border border-[#DDD8CE] bg-white text-[#46594B] hover:bg-[#E8EAE3]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <canvas
        ref={canvasRef}
        className="w-full h-[220px] rounded-lg border border-[#46594B]/40 block"
      />

      <div className="mt-3 space-y-2 text-[12px] text-neutral-700">
        {simType === 'vernier' && (
          <label className="flex items-center justify-between gap-3">
            <span className="font-semibold text-[#37473B] whitespace-nowrap">待測物寬度：{vernierMm.toFixed(2)} mm</span>
            <input type="range" min={0} max={28} step={0.05} value={vernierMm} onChange={(e) => setVernierMm(Number(e.target.value))} className="w-44 min-w-0 flex-1 accent-[#46594B]" />
          </label>
        )}

        {simType === 'chase' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">前車等速：{vFront} m/s</span>
              <input type="range" min={4} max={24} step={1} value={vFront} onChange={(e) => setVFront(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">後車加速度：{aRear} m/s²</span>
              <input type="range" min={1} max={10} step={0.5} value={aRear} onChange={(e) => setARear(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">初始間距：{gap0} m</span>
              <input type="range" min={5} max={60} step={5} value={gap0} onChange={(e) => setGap0(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
          </>
        )}

        {simType === 'vertical' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">上拋初速 v₀：{vertV0} m/s</span>
              <input type="range" min={10} max={40} step={1} value={vertV0} onChange={(e) => setVertV0(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">重力加速度 g：{vertG.toFixed(1)} m/s²</span>
              <input type="range" min={1.6} max={15} step={0.2} value={vertG} onChange={(e) => setVertG(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
          </>
        )}

        {simType === 'river' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">靜水船速：{vBoat} m/s</span>
              <input type="range" min={2} max={10} step={0.5} value={vBoat} onChange={(e) => setVBoat(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">河流流速：{vRiver} m/s</span>
              <input type="range" min={0} max={8} step={0.5} value={vRiver} onChange={(e) => setVRiver(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">船頭偏上游角度：{boatAngle}°</span>
              <input type="range" min={-45} max={60} step={5} value={boatAngle} onChange={(e) => setBoatAngle(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
          </>
        )}

        {simType === 'projectile' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">拋射初速：{projV0} m/s</span>
              <input type="range" min={14} max={42} step={2} value={projV0} onChange={(e) => setProjV0(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">拋射仰角：{projDeg}°</span>
              <input type="range" min={15} max={75} step={5} value={projDeg} onChange={(e) => setProjDeg(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#46594B] font-semibold cursor-pointer">
              <input type="checkbox" checked={showComplement} onChange={(e) => setShowComplement(e.target.checked)} className="accent-[#46594B]" />
              <span>同時顯示互餘角（{90 - projDeg}°）虛線軌跡對比</span>
            </label>
          </>
        )}

        {simType === 'shm' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">振幅 A：{(shmAmp / 10).toFixed(1)} cm</span>
              <input type="range" min={20} max={62} step={2} value={shmAmp} onChange={(e) => setShmAmp(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">角頻率 ω：{shmOmega.toFixed(1)} rad/s</span>
              <input type="range" min={0.6} max={4.5} step={0.1} value={shmOmega} onChange={(e) => setShmOmega(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
          </>
        )}

        {simType === 'incline' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">斜面傾角 θ：{inclineDeg}°</span>
              <input type="range" min={10} max={55} step={1} value={inclineDeg} onChange={(e) => setInclineDeg(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">摩擦係數 μ：{mu.toFixed(2)}</span>
              <input type="range" min={0} max={0.9} step={0.05} value={mu} onChange={(e) => setMu(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
          </>
        )}

        {simType === 'orbit' && (
          <label className="flex items-center justify-between gap-3">
            <span className="font-semibold text-[#37473B] whitespace-nowrap">軌道離心率 e：{ecc.toFixed(2)}</span>
            <input type="range" min={0} max={0.8} step={0.05} value={ecc} onChange={(e) => setEcc(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
          </label>
        )}

        {simType === 'collision' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">左球質量 m₁：{m1} kg</span>
              <input type="range" min={1} max={8} step={1} value={m1} onChange={(e) => setM1(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">右球質量 m₂：{m2} kg</span>
              <input type="range" min={1} max={8} step={1} value={m2} onChange={(e) => setM2(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">左球初速 u₁：{u1} m/s</span>
              <input type="range" min={2} max={10} step={1} value={u1} onChange={(e) => setU1(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">恢復係數 e：{restitution.toFixed(1)}（{restitution === 1 ? '彈性' : restitution === 0 ? '完全非彈性' : '部分非彈性'}）</span>
              <input type="range" min={0} max={1} step={0.1} value={restitution} onChange={(e) => setRestitution(Number(e.target.value))} className="w-32 accent-[#46594B]" />
            </label>
          </>
        )}

        {simType === 'standing_wave' && (
          <>
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold text-[#37473B] whitespace-nowrap">諧音數 n：第 {harmonicN} 諧音</span>
              <input type="range" min={1} max={6} step={1} value={harmonicN} onChange={(e) => setHarmonicN(Number(e.target.value))} className="w-40 min-w-0 flex-1 accent-[#46594B]" />
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#46594B] font-semibold cursor-pointer">
              <input type="checkbox" checked={showComponents} onChange={(e) => setShowComponents(e.target.checked)} className="accent-[#46594B]" />
              <span>顯示入射波（青虛線）與反射波（橘虛線）疊加分解</span>
            </label>
          </>
        )}
      </div>
    </section>
  );
}
