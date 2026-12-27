import React from 'react';

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * 物理算式渲染（講義公版規格 §10 / §7.1）：
 * 真分數（a/b、1/2、½、πm/(3qB)、B²L²v / R 上下堆疊）、
 * 上下標（v_0^2、E_k(max)、10^-15、v₀²、T⁻²、10⁻¹⁵ 整組定位）、
 * 根號遞迴；單位斜線（m/s、km/h）與中文斜線保留。
 * 純 React 節點，不使用 dangerouslySetInnerHTML。
 */

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁻': '-', '⁺': '+', 'ⁿ': 'n',
};
const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  'ₑ': 'e', 'ₓ': 'x', 'ₒ': 'o', 'ₐ': 'a', 'ₖ': 'k', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't',
  '₋': '-', '₊': '+',
};
const VULGAR_FRACTIONS: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8',
};

function normalize(text: string): string {
  let out = text;
  for (const [ch, frac] of Object.entries(VULGAR_FRACTIONS)) {
    out = out.split(ch).join(frac);
  }
  const supChars = Object.keys(SUPERSCRIPT_MAP).join('');
  const subChars = Object.keys(SUBSCRIPT_MAP).join('');
  out = out.replace(new RegExp(`[${supChars}]+`, 'g'), (m) =>
    `^(${[...m].map((c) => SUPERSCRIPT_MAP[c]).join('')})`,
  );
  out = out.replace(new RegExp(`[${subChars}]+`, 'g'), (m) =>
    `_(${[...m].map((c) => SUBSCRIPT_MAP[c]).join('')})`,
  );
  out = out.replace(/_([a-zA-Z])\((max|min)\)/g, '_($1($2))');
  return out;
}

const UNIT_LEFT = /(?:m|km|cm|mm|kg|g|J|W|N|Pa|rad|rev|eV|Å|nm|L|mol|A|V|Ω|Hz|s|min|h)$/;
const UNIT_RIGHT = /^(?:s|min|h|m|kg|mol|L|nm|Å|rad)(?:\^\([^)]+\)|\^-?\d+)?(?=$|[\s,，。；;、)）:：])/;

interface FractionSpan {
  start: number;
  end: number;
  numerator: string;
  denominator: string;
}

const MATH_CHAR = /[A-Za-z0-9α-ωΑ-ΩπΔθλμ√_^+\-·×'°]/;

function tokenLeft(s: string, pos: number): number {
  let i = pos;
  if (i > 0 && s[i - 1] === ')') {
    let depth = 0;
    while (i > 0) {
      i--;
      if (s[i] === ')') depth++;
      else if (s[i] === '(') {
        depth--;
        if (depth === 0) break;
      }
    }
    while (i > 0 && /[A-Za-z√]/.test(s[i - 1])) i--;
    return i;
  }
  while (i > 0 && MATH_CHAR.test(s[i - 1])) i--;
  return i;
}

function tokenRight(s: string, pos: number): number {
  let i = pos;
  if (s[i] === '√') i++;
  if (s[i] === '(') {
    let depth = 0;
    while (i < s.length) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') {
        depth--;
        if (depth === 0) {
          i++;
          break;
        }
      }
      i++;
    }
    while (i < s.length && (s[i] === '^' || s[i] === '_')) {
      i++;
      if (s[i] === '(') {
        while (i < s.length && s[i] !== ')') i++;
        if (i < s.length) i++;
      } else {
        while (i < s.length && /[A-Za-z0-9+\-]/.test(s[i])) i++;
      }
    }
    return i;
  }
  while (i < s.length && MATH_CHAR.test(s[i])) i++;
  return i;
}

function findFraction(s: string): FractionSpan | null {
  for (let idx = 0; idx < s.length; idx++) {
    if (s[idx] !== '/') continue;
    if (/\d{4}\/\d/.test(s.slice(Math.max(0, idx - 4), idx + 2))) continue;
    const before = s[idx - 1] ?? '';
    const after = s[idx + 1] ?? '';
    if (/[\u4e00-\u9fa5]/.test(before) || /[\u4e00-\u9fa5]/.test(after)) continue;
    // 單位斜線：左側以單位結尾且右側為單位（如 10 m/s、9.8 m/s^2）
    if (UNIT_LEFT.test(s.slice(Math.max(0, idx - 3), idx)) && UNIT_RIGHT.test(s.slice(idx + 1))) {
      // 但 E_k / e、v / R 等變數分數左側雖是單字母，右側非單位組合時不跳過；
      // 上面 UNIT_RIGHT 已限定右側，m/s 類才會命中。變數 m 除以 s（質量/秒）極罕見，接受。
      continue;
    }

    const spaced = before === ' ' || after === ' ';
    let numStart: number;
    let numEnd = idx;
    let denStart = idx + 1;
    let denEnd: number;

    if (spaced) {
      while (numEnd > 0 && s[numEnd - 1] === ' ') numEnd--;
      while (denStart < s.length && s[denStart] === ' ') denStart++;
      numStart = numEnd;
      let depth = 0;
      while (numStart > 0) {
        const c = s[numStart - 1];
        if (c === ')') depth++;
        else if (c === '(') {
          if (depth === 0) break;
          depth--;
        } else if (depth === 0 && /[=<>≤≥:：,，。；;、!?？「」『』|\[\u4e00-\u9fa5]/.test(c)) break;
        numStart--;
      }
      while (numStart < numEnd && s[numStart] === ' ') numStart++;
      denEnd = tokenRight(s, denStart);
      const denText = s.slice(denStart, denEnd);
      if (/^\d/.test(denText) && s[denEnd] === ' ') {
        const next = tokenRight(s, denEnd + 1);
        const nextText = s.slice(denEnd + 1, next);
        if (next > denEnd + 1 && /^[A-Za-zα-ωΑ-Ωπ]/.test(nextText) && nextText.length <= 3) {
          denEnd = next;
        }
      }
    } else {
      numStart = tokenLeft(s, idx);
      denEnd = tokenRight(s, denStart);
    }

    const numerator = s.slice(numStart, numEnd).trim();
    const denominator = s.slice(denStart, denEnd).trim();
    if (!numerator || !denominator) continue;
    if (!/[A-Za-z0-9α-ωΑ-Ωπ]/.test(numerator) || !/[A-Za-z0-9α-ωΑ-Ωπ]/.test(denominator)) continue;
    if (/^[A-Za-z]{2,}$/.test(numerator) && /^[A-Za-z]{2,}$/.test(denominator)) continue;
    return { start: numStart, end: denEnd, numerator, denominator };
  }
  return null;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const pattern =
    /(√\[[^\]]+\]|√\((?:[^()]+|\([^()]*\))+\)|√[a-zA-Z0-9α-ωΑ-Ωπ]+|(?:[0-9]+(?:\.[0-9]+)?|[a-zA-Zα-ωΑ-ΩπΔθλμ']\u0304?)(?:_\((?:[^()]+|\([^()]*\))+\)|_[a-zA-Z0-9+\-\u4e00-\u9fa5]+)?(?:\^\((?:[^()]+|\([^()]*\))+\)|\^[a-zA-Z0-9+\-]+)?(?:_\((?:[^()]+|\([^()]*\))+\)|_[a-zA-Z0-9+\-\u4e00-\u9fa5]+)?)/g;
  const parts = text.split(pattern).filter((p) => p !== undefined && p !== '');
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('√')) {
      const inner = part.slice(1).replace(/^(\(|\[)|(\)|\])$/g, '');
      return (
        <span key={key} className="inline-flex items-baseline mx-[1px]">
          <span className="font-serif text-[1.05em] leading-none mr-[0.5px]">√</span>
          <span className="border-t border-current px-[2px] pt-[1px] leading-tight">
            <MathText text={inner} />
          </span>
        </span>
      );
    }
    if (part.includes('^') || part.includes('_')) {
      const m = part.match(
        /^(.+?)(?:_\(((?:[^()]+|\([^()]*\))+)\)|_([a-zA-Z0-9+\-\u4e00-\u9fa5]+))?(?:\^\(((?:[^()]+|\([^()]*\))+)\)|\^([a-zA-Z0-9+\-]+))?(?:_\(((?:[^()]+|\([^()]*\))+)\)|_([a-zA-Z0-9+\-\u4e00-\u9fa5]+))?$/,
      );
      if (m) {
        const base = m[1];
        const sub = m[2] ?? m[3] ?? m[6] ?? m[7];
        const sup = m[4] ?? m[5];
        const isNumericBase = /^[0-9.]+$/.test(base);
        return (
          <span key={key} className="inline-flex items-baseline">
            <span className={isNumericBase ? 'font-sans' : 'font-serif italic'}>{base}</span>
            {sub && (
              <sub className="text-[0.72em] font-sans not-italic leading-none ml-[0.5px]">{sub}</sub>
            )}
            {sup && (
              <sup className="text-[0.74em] font-semibold leading-none ml-[0.5px]">{sup}</sup>
            )}
          </span>
        );
      }
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export function MathText({ text, className = '' }: MathTextProps): React.ReactElement {
  const normalized = normalize(text);
  const frac = findFraction(normalized);
  if (!frac) {
    return <span className={className}>{renderInline(normalized, 't')}</span>;
  }
  const before = normalized.slice(0, frac.start);
  const after = normalized.slice(frac.end);
  const stripParens = (x: string) =>
    /^\((.*)\)$/.test(x) && !x.slice(1, -1).includes('(') ? x.slice(1, -1) : x;
  return (
    <span className={className}>
      {before && <MathText text={before} />}
      <span className="inline-flex flex-col items-center align-middle mx-[2px] text-[0.85em] leading-[1.15]">
        <span className="px-[3px] border-b border-current">
          <MathText text={stripParens(frac.numerator)} />
        </span>
        <span className="px-[3px]">
          <MathText text={stripParens(frac.denominator)} />
        </span>
      </span>
      {after && <MathText text={after} />}
    </span>
  );
}
