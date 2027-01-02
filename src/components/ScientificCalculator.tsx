import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Atom,
  ArrowUp,
  Binary,
  BookOpen,
  Braces,
  Calculator as CalcIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  Copy,
  CornerDownLeft,
  Delete,
  FunctionSquare,
  History,
  Home,
  Keyboard,
  LayoutGrid,
  Menu,
  MoreHorizontal,
  RefreshCw,
  Sigma,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { CwAppsPanel, type CwAppId } from './calculator/CwAppsPanel';

interface ScientificCalculatorProps {
  language: Language;
  isOpen: boolean;
  onClose: () => void;
}

interface CalcHistoryItem {
  id: string;
  expression: string;
  result: string;
  numericValue?: number;
  timestamp: number;
}

type CalcTab = CwAppId;
type AngleMode = 'DEG' | 'RAD' | 'GRAD';
type DisplayFormat = 'dec' | 'frac' | 'mix' | 'sci' | 'eng' | 'dms';
type VarKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'x' | 'y' | 'z';

const VAR_KEYS: VarKey[] = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'z'];
const VARS_STORAGE_KEY = 'zihnora_calc_vars_v2';
const FNS_STORAGE_KEY = 'zihnora_calc_fns_v2';
const HISTORY_STORAGE_KEY = 'zihnora_calc_history';

// Safe zero-eval Shunting-Yard + RPN math expression evaluator
function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  if (n > 170) return Infinity;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'comma' }
  | { type: 'paren'; value: '(' | ')' };

function resolveVariableValue(
  lower: string,
  xVar?: number,
  extraVars?: Partial<Record<string, number>>
): number | undefined {
  if (lower === 'x' && typeof xVar === 'number') return xVar;
  if (!extraVars) return undefined;
  if (lower in extraVars && typeof extraVars[lower] === 'number') return extraVars[lower];
  const upper = lower.toUpperCase();
  if (upper in extraVars && typeof extraVars[upper] === 'number') return extraVars[upper];
  return undefined;
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function lcmInt(a: number, b: number): number {
  const x = Math.abs(Math.round(a));
  const y = Math.abs(Math.round(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcdInt(x, y)) * y;
}

const KNOWN_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'sqr',
  'exp',
  'fact',
  'floor',
  'ceil',
  'round',
  'ncr',
  'npr',
  'gcd',
  'lcm',
  'ran',
  'f',
  'g',
]);

const TWO_ARG_FUNCS = new Set(['ncr', 'npr', 'gcd', 'lcm']);
const ZERO_ARG_FUNCS = new Set(['ran']);

function tokenizeMath(
  expr: string,
  xVar?: number,
  extraVars?: Partial<Record<string, number>>
): Token[] {
  const s = expr
    .replace(/×10\^/g, '*10^')
    .replace(/×10ⁿ/g, '*10^')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/∛/g, 'cbrt')
    .replace(/Ans/gi, 'ans')
    .trim();

  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number (digits + optional decimal)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      // Scientific notation like 1e-5
      if (i < s.length && (s[i] === 'e' || s[i] === 'E') && /[0-9+-]/.test(s[i + 1] ?? '')) {
        numStr += s[i++];
        if (s[i] === '+' || s[i] === '-') numStr += s[i++];
        while (i < s.length && /[0-9]/.test(s[i])) numStr += s[i++];
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) throw new Error('SYNTAX_ERROR');
      tokens.push({ type: 'num', value: val });
      continue;
    }

    // Identifiers (functions / constants / variables / mod)
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        id += s[i++];
      }
      const lower = id.toLowerCase();
      // Peek next non-space char to see if this is a function call f(...) or g(...)
      let j = i;
      while (j < s.length && /\s/.test(s[j])) j++;
      const followedByParen = s[j] === '(';

      if (lower === 'pi') {
        tokens.push({ type: 'num', value: Math.PI });
      } else if (lower === 'e' && !followedByParen) {
        const varE = resolveVariableValue('e', xVar, extraVars);
        tokens.push({ type: 'num', value: typeof varE === 'number' ? varE : Math.E });
      } else if (lower === 'mod') {
        tokens.push({ type: 'op', value: '%' });
      } else if (KNOWN_FUNCS.has(lower) && (followedByParen || (lower !== 'f' && lower !== 'g'))) {
        tokens.push({ type: 'ident', value: lower });
      } else {
        const varVal = resolveVariableValue(lower, xVar, extraVars);
        if (typeof varVal === 'number' && Number.isFinite(varVal)) {
          tokens.push({ type: 'num', value: varVal });
        } else {
          tokens.push({ type: 'ident', value: lower });
        }
      }
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if ('+-*/^%!'.includes(ch)) {
      const prev = tokens[tokens.length - 1];
      if (ch === '%') {
        let j = i + 1;
        while (j < s.length && /\s/.test(s[j])) j++;
        const nextCh = s[j];
        const prevIsVal =
          prev &&
          (prev.type === 'num' ||
            (prev.type === 'paren' && prev.value === ')') ||
            (prev.type === 'op' && (prev.value === '!' || prev.value === 'pct')));
        const nextStartsVal = nextCh && /[0-9.a-zA-Z_(π]/.test(nextCh);
        if (prevIsVal && !nextStartsVal) {
          tokens.push({ type: 'op', value: 'pct' });
          i++;
          continue;
        }
      }

      const isUnary =
        (ch === '-' || ch === '+') &&
        (!prev ||
          (prev.type === 'op' && prev.value !== '!' && prev.value !== 'pct') ||
          (prev.type === 'paren' && prev.value === '('));
      if (isUnary) {
        if (ch === '-') {
          tokens.push({ type: 'op', value: 'neg' });
        }
        i++;
        continue;
      }
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error('SYNTAX_ERROR');
  }

  // Insert implicit multiplication (e.g., 2pi, 2(x), 3sin(30), 2A)
  const out: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevProducesVal =
        prev.type === 'num' ||
        (prev.type === 'paren' && prev.value === ')') ||
        (prev.type === 'op' && (prev.value === '!' || prev.value === 'pct'));
      const curStartsVal =
        cur.type === 'num' ||
        cur.type === 'ident' ||
        (cur.type === 'paren' && cur.value === '(');
      if (prevProducesVal && curStartsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

const PRECEDENCE: Record<string, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
  '%': 2,
  neg: 3,
  '^': 4,
  '!': 5,
  pct: 5,
};

const RIGHT_ASSOC = new Set(['^', 'neg']);

export interface CalcFnDefs {
  f?: string;
  g?: string;
}

export function evaluateSafeMathExpression(
  expr: string,
  angleMode: AngleMode = 'RAD',
  xVar?: number,
  extraVars?: Partial<Record<string, number>>,
  fnDefs?: CalcFnDefs,
  depth = 0
): number {
  if (depth > 4) throw new Error('DOMAIN_ERROR');
  const tokens = tokenizeMath(expr, xVar, extraVars);
  if (tokens.length === 0) return 0;

  const output: Array<Token> = [];
  const ops: Array<Token> = [];

  for (const tok of tokens) {
    if (tok.type === 'num') {
      output.push(tok);
    } else if (tok.type === 'ident') {
      ops.push(tok);
    } else if (tok.type === 'op') {
      if (tok.value === '!' || tok.value === 'pct') {
        output.push(tok);
      } else {
        while (ops.length > 0) {
          const top = ops[ops.length - 1];
          if (
            top.type === 'op' &&
            ((RIGHT_ASSOC.has(tok.value) && PRECEDENCE[tok.value] < PRECEDENCE[top.value]) ||
              (!RIGHT_ASSOC.has(tok.value) && PRECEDENCE[tok.value] <= PRECEDENCE[top.value]))
          ) {
            output.push(ops.pop()!);
          } else if (top.type === 'ident') {
            output.push(ops.pop()!);
          } else {
            break;
          }
        }
        ops.push(tok);
      }
    } else if (tok.type === 'comma') {
      while (ops.length > 0) {
        const top = ops[ops.length - 1];
        if (top.type === 'paren' && top.value === '(') break;
        output.push(ops.pop()!);
      }
      if (ops.length === 0) throw new Error('SYNTAX_ERROR');
    } else if (tok.type === 'paren') {
      if (tok.value === '(') {
        ops.push(tok);
      } else {
        while (ops.length > 0) {
          const top = ops[ops.length - 1];
          if (top.type === 'paren' && top.value === '(') break;
          output.push(ops.pop()!);
        }
        if (ops.length === 0) throw new Error('SYNTAX_ERROR');
        ops.pop();
        if (ops.length > 0 && ops[ops.length - 1].type === 'ident') {
          output.push(ops.pop()!);
        }
      }
    }
  }

  while (ops.length > 0) {
    const top = ops.pop()!;
    if (top.type === 'paren') throw new Error('SYNTAX_ERROR');
    output.push(top);
  }

  const degToRad = (v: number) =>
    angleMode === 'DEG' ? (v * Math.PI) / 180 : angleMode === 'GRAD' ? (v * Math.PI) / 200 : v;
  const radToDeg = (v: number) =>
    angleMode === 'DEG' ? (v * 180) / Math.PI : angleMode === 'GRAD' ? (v * 200) / Math.PI : v;

  const stack: number[] = [];
  for (const tok of output) {
    if (tok.type === 'num') {
      stack.push(tok.value);
    } else if (tok.type === 'op') {
      if (tok.value === 'neg') {
        if (stack.length < 1) throw new Error('SYNTAX_ERROR');
        stack.push(-stack.pop()!);
      } else if (tok.value === '!') {
        if (stack.length < 1) throw new Error('SYNTAX_ERROR');
        const val = factorial(stack.pop()!);
        if (!Number.isFinite(val)) throw new Error('DOMAIN_ERROR');
        stack.push(val);
      } else if (tok.value === 'pct') {
        if (stack.length < 1) throw new Error('SYNTAX_ERROR');
        stack.push(stack.pop()! / 100);
      } else {
        if (stack.length < 2) throw new Error('SYNTAX_ERROR');
        const b = stack.pop()!;
        const a = stack.pop()!;
        switch (tok.value) {
          case '+': stack.push(a + b); break;
          case '-': stack.push(a - b); break;
          case '*': stack.push(a * b); break;
          case '/':
            if (b === 0) throw new Error('DIV_ZERO');
            stack.push(a / b);
            break;
          case '%':
            if (b === 0) throw new Error('DIV_ZERO');
            stack.push(a % b);
            break;
          case '^': stack.push(Math.pow(a, b)); break;
        }
      }
    } else if (tok.type === 'ident') {
      if (ZERO_ARG_FUNCS.has(tok.value)) {
        if (tok.value === 'ran') stack.push(Math.random());
        continue;
      }
      if (TWO_ARG_FUNCS.has(tok.value)) {
        if (stack.length < 2) throw new Error('SYNTAX_ERROR');
        const b = stack.pop()!;
        const a = stack.pop()!;
        if (tok.value === 'ncr') {
          if (a < 0 || b < 0 || b > a || !Number.isInteger(a) || !Number.isInteger(b)) {
            throw new Error('DOMAIN_ERROR');
          }
          stack.push(factorial(a) / (factorial(b) * factorial(a - b)));
        } else if (tok.value === 'npr') {
          if (a < 0 || b < 0 || b > a || !Number.isInteger(a) || !Number.isInteger(b)) {
            throw new Error('DOMAIN_ERROR');
          }
          stack.push(factorial(a) / factorial(a - b));
        } else if (tok.value === 'gcd') {
          stack.push(gcdInt(a, b));
        } else if (tok.value === 'lcm') {
          stack.push(lcmInt(a, b));
        }
        continue;
      }
      if (stack.length < 1) throw new Error('SYNTAX_ERROR');
      const v = stack.pop()!;
      switch (tok.value) {
        case 'sin': stack.push(Math.sin(degToRad(v))); break;
        case 'cos': stack.push(Math.cos(degToRad(v))); break;
        case 'tan': {
          const rad = degToRad(v);
          const cosVal = Math.cos(rad);
          if (Math.abs(cosVal) < 1e-12) throw new Error('DOMAIN_ERROR');
          stack.push(Math.tan(rad));
          break;
        }
        case 'asin':
          if (v < -1 || v > 1) throw new Error('DOMAIN_ERROR');
          stack.push(radToDeg(Math.asin(v)));
          break;
        case 'acos':
          if (v < -1 || v > 1) throw new Error('DOMAIN_ERROR');
          stack.push(radToDeg(Math.acos(v)));
          break;
        case 'atan': stack.push(radToDeg(Math.atan(v))); break;
        case 'sinh': stack.push(Math.sinh(v)); break;
        case 'cosh': stack.push(Math.cosh(v)); break;
        case 'tanh': stack.push(Math.tanh(v)); break;
        case 'asinh': stack.push(Math.asinh(v)); break;
        case 'acosh':
          if (v < 1) throw new Error('DOMAIN_ERROR');
          stack.push(Math.acosh(v));
          break;
        case 'atanh':
          if (v <= -1 || v >= 1) throw new Error('DOMAIN_ERROR');
          stack.push(Math.atanh(v));
          break;
        case 'floor': stack.push(Math.floor(v)); break;
        case 'ceil': stack.push(Math.ceil(v)); break;
        case 'round': stack.push(Math.round(v)); break;
        case 'log':
          if (v <= 0) throw new Error('DOMAIN_ERROR');
          stack.push(Math.log10(v));
          break;
        case 'ln':
          if (v <= 0) throw new Error('DOMAIN_ERROR');
          stack.push(Math.log(v));
          break;
        case 'sqrt':
          if (v < 0) throw new Error('DOMAIN_ERROR');
          stack.push(Math.sqrt(v));
          break;
        case 'cbrt': stack.push(Math.cbrt(v)); break;
        case 'abs': stack.push(Math.abs(v)); break;
        case 'sqr': stack.push(v * v); break;
        case 'exp': stack.push(Math.exp(v)); break;
        case 'fact': {
          const val = factorial(v);
          if (!Number.isFinite(val)) throw new Error('DOMAIN_ERROR');
          stack.push(val);
          break;
        }
        case 'f': {
          if (!fnDefs?.f?.trim()) throw new Error('SYNTAX_ERROR');
          stack.push(
            evaluateSafeMathExpression(fnDefs.f.trim(), angleMode, v, extraVars, fnDefs, depth + 1)
          );
          break;
        }
        case 'g': {
          if (!fnDefs?.g?.trim()) throw new Error('SYNTAX_ERROR');
          stack.push(
            evaluateSafeMathExpression(fnDefs.g.trim(), angleMode, v, extraVars, fnDefs, depth + 1)
          );
          break;
        }
        default: throw new Error('SYNTAX_ERROR');
      }
    }
  }

  if (stack.length !== 1 || Number.isNaN(stack[0]) || !Number.isFinite(stack[0])) {
    throw new Error('DOMAIN_ERROR');
  }
  return stack[0];
}

function formatNumResult(n: number): string {
  if (!Number.isFinite(n)) return 'Error';
  if (Math.abs(n) < 1e-12) return '0';
  return Number.isInteger(n) ? String(n) : Number(n.toPrecision(10)).toString();
}

function toFractionString(val: number): string {
  if (!Number.isFinite(val)) return 'Error';
  if (Number.isInteger(val)) return String(val);
  const sign = val < 0 ? '-' : '';
  const absVal = Math.abs(val);
  if (absVal > 1e6 || absVal < 1e-6) return formatScientific(val);

  const tol = 1e-9;
  let h1 = 1;
  let h2 = 0;
  let k1 = 0;
  let k2 = 1;
  let b = absVal;
  let iter = 0;
  do {
    const a = Math.floor(b);
    let aux = h1;
    h1 = a * h1 + h2;
    h2 = aux;
    aux = k1;
    k1 = a * k1 + k2;
    k2 = aux;
    if (Math.abs(b - a) < 1e-12) break;
    b = 1 / (b - a);
    iter++;
  } while (iter < 24 && Math.abs(absVal - h1 / k1) > absVal * tol && k1 <= 10000);

  if (k1 > 10000 || k1 === 0) return formatNumResult(val);
  if (k1 === 1) return `${sign}${h1}`;
  return `${sign}${h1}/${k1}`;
}

function formatScientific(val: number): string {
  if (!Number.isFinite(val)) return 'Error';
  if (val === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(val)));
  const mant = val / Math.pow(10, exp);
  return `${Number(mant.toPrecision(7))} ×10^${exp}`;
}

function formatEngineering(val: number): string {
  if (!Number.isFinite(val)) return 'Error';
  if (val === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(val)) / 3) * 3;
  const mant = val / Math.pow(10, exp);
  return `${Number(mant.toPrecision(7))} ×10^${exp}`;
}

function toMixedFractionString(val: number): string {
  const frac = toFractionString(val);
  if (!frac.includes('/')) return frac;
  const neg = frac.startsWith('-');
  const [nStr, dStr] = (neg ? frac.slice(1) : frac).split('/');
  const n = Number(nStr);
  const d = Number(dStr);
  if (!d || n < d) return frac;
  const whole = Math.floor(n / d);
  const rem = n % d;
  if (rem === 0) return `${neg ? '-' : ''}${whole}`;
  return `${neg ? '-' : ''}${whole} ${rem}/${d}`;
}

function toDmsString(val: number): string {
  if (!Number.isFinite(val)) return 'Error';
  const sign = val < 0 ? '-' : '';
  const absVal = Math.abs(val);
  const deg = Math.floor(absVal);
  const minFloat = (absVal - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = Number(((minFloat - min) * 60).toFixed(2));
  return `${sign}${deg}°${min}'${sec}"`;
}

function formatByMode(val: number, fmt: DisplayFormat, fixDecimals: number | null): string {
  if (!Number.isFinite(val)) return 'Error';
  if (fmt === 'frac') return toFractionString(val);
  if (fmt === 'mix') return toMixedFractionString(val);
  if (fmt === 'sci') return formatScientific(val);
  if (fmt === 'eng') return formatEngineering(val);
  if (fmt === 'dms') return toDmsString(val);
  if (fixDecimals !== null) {
    if (Math.abs(val) < 1e-12) return (0).toFixed(fixDecimals);
    return val.toFixed(fixDecimals);
  }
  return formatNumResult(val);
}

const DEFAULT_VARS: Record<VarKey, number> = {
  A: 0,
  B: 0,
  C: 0,
  D: 0,
  E: 0,
  F: 0,
  x: 0,
  y: 0,
  z: 0,
};

const SCIENCE_CONSTANTS = [
  { symbol: 'c', nameEn: 'Speed of light', nameBn: 'আলোর বেগ', value: '2.99792458e8', unit: 'm/s' },
  { symbol: 'h', nameEn: 'Planck constant', nameBn: 'প্ল্যাঙ্কের ধ্রুবক', value: '6.62607e-34', unit: 'J·s' },
  { symbol: 'G', nameEn: 'Gravitational constant', nameBn: 'মহাকর্ষীয় ধ্রুবক', value: '6.6743e-11', unit: 'N·m²/kg²' },
  { symbol: 'g', nameEn: 'Standard gravity', nameBn: 'অভিকর্ষজ ত্বরণ', value: '9.80665', unit: 'm/s²' },
  { symbol: 'Nₐ', nameEn: 'Avogadro number', nameBn: 'অ্যাভোগাড্রো সংখ্যা', value: '6.02214e23', unit: 'mol⁻¹' },
  { symbol: 'R', nameEn: 'Ideal gas constant', nameBn: 'সার্বজনীন গ্যাস ধ্রুবক', value: '8.31446', unit: 'J/(mol·K)' },
  { symbol: 'k_B', nameEn: 'Boltzmann constant', nameBn: 'বোল্টজম্যান ধ্রুবক', value: '1.38065e-23', unit: 'J/K' },
  { symbol: 'e⁻', nameEn: 'Elementary charge', nameBn: 'ইলেকট্রনের চার্জ', value: '1.602176e-19', unit: 'C' },
  { symbol: 'ε₀', nameEn: 'Vacuum permittivity', nameBn: 'শূন্য মাধ্যমের ভেদ্যতা', value: '8.854188e-12', unit: 'F/m' },
  { symbol: '1 u', nameEn: 'Atomic mass unit', nameBn: '১ amu শক্তি', value: '931.5', unit: 'MeV' },
];

export const ScientificCalculator: React.FC<ScientificCalculatorProps> = ({
  language,
  isOpen,
  onClose,
}) => {
  const isBn = language === 'bn';
  const [tab, setTab] = useState<CalcTab>('calculate');
  const [mobilePanel, setMobilePanel] = useState<'calc' | 'history' | 'vars'>('calc');
  const [exprInput, setExprInput] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [lastNumeric, setLastNumeric] = useState<number>(0);
  const [displayFormat, setDisplayFormat] = useState<DisplayFormat>('dec');
  const [fixDecimals, setFixDecimals] = useState<number | null>(null);
  const [hasEvaluated, setHasEvaluated] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [isShift, setIsShift] = useState(false);
  const [isStandby, setIsStandby] = useState(false);
  const [storeMode, setStoreMode] = useState(false);
  const [popover, setPopover] = useState<'none' | 'catalog' | 'tools' | 'settings' | 'fn'>('none');
  const [catalogCat, setCatalogCat] = useState<'func' | 'prob' | 'hyper' | 'apps'>('func');
  const [copied, setCopied] = useState(false);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [lastAns, setLastAns] = useState<string>('0');
  const exprInputRef = useRef<HTMLInputElement | null>(null);

  const [variables, setVariables] = useState<Record<VarKey, number>>(() => {
    try {
      const raw = localStorage.getItem(VARS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_VARS };
      const parsed = JSON.parse(raw) as Partial<Record<VarKey, number>>;
      const merged = { ...DEFAULT_VARS };
      for (const k of VAR_KEYS) {
        if (typeof parsed[k] === 'number' && Number.isFinite(parsed[k])) {
          merged[k] = parsed[k] as number;
        }
      }
      return merged;
    } catch {
      return { ...DEFAULT_VARS };
    }
  });

  const [fnDefs, setFnDefs] = useState<{ f: string; g: string }>(() => {
    try {
      const raw = localStorage.getItem(FNS_STORAGE_KEY);
      if (!raw) return { f: '', g: '' };
      const parsed = JSON.parse(raw) as { f?: string; g?: string };
      return { f: String(parsed.f || ''), g: String(parsed.g || '') };
    } catch {
      return { f: '', g: '' };
    }
  });

  const [history, setHistory] = useState<CalcHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item): item is CalcHistoryItem =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof item.id === 'string' &&
                typeof item.expression === 'string' &&
                typeof item.result === 'string'
            )
        )
        .slice(0, 40);
    } catch {
      return [];
    }
  });

  // Base converter state
  const [decInput, setDecInput] = useState('218');
  const [binInput, setBinInput] = useState('11011010');
  const [octInput, setOctInput] = useState('332');
  const [hexInput, setHexInput] = useState('DA');

  // Solver & Calculus state
  const [quadA, setQuadA] = useState('1');
  const [quadB, setQuadB] = useState('-5');
  const [quadC, setQuadC] = useState('6');
  const [calcFx, setCalcFx] = useState('x^2 + 3*x');
  const [derivX0, setDerivX0] = useState('2');
  const [integA, setIntegA] = useState('0');
  const [integB, setIntegB] = useState('3');
  const [statsInput, setStatsInput] = useState('82, 88, 91, 76, 94');

  // AI Solver state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(VARS_STORAGE_KEY, JSON.stringify(variables));
    } catch {
      // ignore
    }
  }, [variables]);

  useEffect(() => {
    try {
      localStorage.setItem(FNS_STORAGE_KEY, JSON.stringify(fnDefs));
    } catch {
      // ignore
    }
  }, [fnDefs]);

  const evalVarsMap = useMemo<Record<string, number>>(
    () => ({
      A: variables.A,
      B: variables.B,
      C: variables.C,
      D: variables.D,
      E: variables.E,
      F: variables.F,
      x: variables.x,
      y: variables.y,
      z: variables.z,
      a: variables.A,
      b: variables.B,
      c: variables.C,
      d: variables.D,
      f: variables.F,
      ans: Number.isFinite(Number(lastAns)) ? Number(lastAns) : 0,
    }),
    [variables, lastAns]
  );

  const formattedResult = useMemo(() => {
    if (errorMsg) return 'Error';
    return formatByMode(lastNumeric, displayFormat, fixDecimals);
  }, [lastNumeric, displayFormat, fixDecimals, errorMsg]);

  const insertAtCursor = (tok: string, cursorOffset = tok.length) => {
    setIsStandby(false);
    setErrorMsg(null);
    setPopover('none');
    if (storeMode && VAR_KEYS.includes(tok as VarKey)) {
      const k = tok as VarKey;
      const valToStore = Number.isFinite(lastNumeric) ? lastNumeric : 0;
      setVariables((prev) => ({ ...prev, [k]: valToStore }));
      setStoreMode(false);
      setIsShift(false);
      return;
    }
    setExprInput((prev) => {
      const base = prev === 'Error' ? '' : prev;
      const pos = Math.max(0, Math.min(cursorPos, base.length));
      const next = base.slice(0, pos) + tok + base.slice(pos);
      setCursorPos(pos + cursorOffset);
      return next;
    });
    setHasEvaluated(false);
    setIsShift(false);
  };

  const handleBackspace = () => {
    setIsStandby(false);
    setErrorMsg(null);
    if (isShift) {
      // SHIFT + Backspace (INS) focuses input for direct mid-expression insertion
      exprInputRef.current?.focus();
      setIsShift(false);
      return;
    }
    setExprInput((prev) => {
      if (!prev) return prev;
      const pos = Math.max(0, Math.min(cursorPos, prev.length));
      if (pos === 0) return prev;
      const next = prev.slice(0, pos - 1) + prev.slice(pos);
      setCursorPos(pos - 1);
      return next;
    });
    setHasEvaluated(false);
  };

  const handleClearAll = () => {
    if (isShift) {
      setIsStandby(true);
      setIsShift(false);
      setPopover('none');
      return;
    }
    setIsStandby(false);
    setExprInput('');
    setCursorPos(0);
    setErrorMsg(null);
    setHasEvaluated(false);
    setDisplayFormat('dec');
    setHistoryCursor(-1);
    setStoreMode(false);
    setPopover('none');
  };

  const handlePowerOn = () => {
    setIsStandby(false);
    setErrorMsg(null);
    setIsShift(false);
    setStoreMode(false);
    setPopover('none');
    setExprInput('');
    setCursorPos(0);
    setHasEvaluated(false);
  };

  const mapEvalError = (err: unknown): string => {
    const code = err instanceof Error ? err.message : '';
    if (code === 'DIV_ZERO') return isBn ? 'Math ERROR (÷0)' : 'Math ERROR (÷0)';
    if (code === 'DOMAIN_ERROR') return isBn ? 'Math ERROR' : 'Math ERROR';
    return isBn ? 'Syntax ERROR' : 'Syntax ERROR';
  };

  const handleCompute = (forceApprox = false) => {
    setIsStandby(false);
    setPopover('none');
    const source = exprInput.trim() || lastAns;
    if (!source || source === 'Error') return;
    try {
      const val = evaluateSafeMathExpression(source, angleMode, undefined, evalVarsMap, fnDefs);
      if (!Number.isFinite(val)) throw new Error('DOMAIN_ERROR');
      const formatted = formatNumResult(val);
      setErrorMsg(null);
      setLastNumeric(val);
      setLastAns(formatted);
      setHasEvaluated(true);
      if (forceApprox) setDisplayFormat('dec');
      setHistoryCursor(-1);
      setHistory((prev) => [
        {
          id: `calc-${Date.now()}`,
          expression: source,
          result: formatted,
          numericValue: val,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 39),
      ]);
      setIsShift(false);
    } catch (err) {
      setErrorMsg(mapEvalError(err));
      setHasEvaluated(true);
      setIsShift(false);
    }
  };

  const handleCycleFormat = () => {
    setIsStandby(false);
    const order: DisplayFormat[] = ['dec', 'frac', 'mix', 'sci', 'eng', 'dms'];
    setDisplayFormat((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  };

  const handleMoveCursor = (dir: -1 | 1) => {
    setIsStandby(false);
    setCursorPos((p) => Math.max(0, Math.min(exprInput.length, p + dir)));
  };

  const handleHistoryStep = (dir: 1 | -1) => {
    if (history.length === 0) return;
    setIsStandby(false);
    setErrorMsg(null);
    if (dir === 1) {
      const nextIdx = Math.min(history.length - 1, historyCursor + 1);
      setHistoryCursor(nextIdx);
      const item = history[nextIdx];
      setExprInput(item.expression);
      setCursorPos(item.expression.length);
      if (typeof item.numericValue === 'number') setLastNumeric(item.numericValue);
      setHasEvaluated(true);
    } else {
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setExprInput('');
        setCursorPos(0);
        setHasEvaluated(false);
      } else {
        const nextIdx = historyCursor - 1;
        setHistoryCursor(nextIdx);
        const item = history[nextIdx];
        setExprInput(item.expression);
        setCursorPos(item.expression.length);
        if (typeof item.numericValue === 'number') setLastNumeric(item.numericValue);
        setHasEvaluated(true);
      }
    }
  };

  const handleStoreToVar = (k: VarKey) => {
    const valToStore = Number.isFinite(lastNumeric) ? lastNumeric : 0;
    setVariables((prev) => ({ ...prev, [k]: valToStore }));
    setStoreMode(false);
  };

  const handleCopyResult = () => {
    const text = formattedResult;
    if (!text || text === 'Error') return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSendToAi = () => {
    const q = exprInput.trim();
    if (q) setAiQuery(q);
    setPopover('none');
    setTab('ai');
  };

  const handleAskAi = async () => {
    const q = aiQuery.trim();
    if (!q || aiLoading) return;
    setAiLoading(true);
    setAiResult('');
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          subject: 'Mathematics',
          academicLevel: 'hsc',
          message: `Solve this mathematical, algebraic, calculus or physics problem step-by-step in detail, showing formulas, working and final answer clearly in ${isBn ? 'Bengali' : 'English'}: ${q}`,
          history: [],
          stream: false,
        }),
      });
      const data = (await resp.json()) as { text?: string; error?: string };
      if (data.text) {
        setAiResult(data.text);
      } else {
        setAiResult(data.error || (isBn ? 'এআই থেকে উত্তর পাওয়া যায়নি।' : 'No response from AI solver.'));
      }
    } catch {
      setAiResult(isBn ? 'সার্ভার সংযোগে ত্রুটি।' : 'Server connection error.');
    } finally {
      setAiLoading(false);
    }
  };

  // Stable keyboard listener when calculator tab is active
  const keyStateRef = useRef({
    insertAtCursor,
    handleCompute,
    handleClearAll,
    handleBackspace,
    handleHistoryStep,
    handleMoveCursor,
    onClose,
  });
  keyStateRef.current = {
    insertAtCursor,
    handleCompute,
    handleClearAll,
    handleBackspace,
    handleHistoryStep,
    handleMoveCursor,
    onClose,
  };

  useEffect(() => {
    if (!isOpen || tab !== 'calculate') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const st = keyStateRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (popover !== 'none') {
          setPopover('none');
        } else {
          st.onClose();
        }
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      );
      if (inInput) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        st.handleHistoryStep(1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        st.handleHistoryStep(-1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        st.handleMoveCursor(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        st.handleMoveCursor(1);
      } else if ((e.key >= '0' && e.key <= '9') || '+-*/().^%!'.includes(e.key)) {
        st.insertAtCursor(e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        st.handleCompute();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        st.handleBackspace();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        st.handleClearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, tab, popover]);

  // Base converter sync
  const syncFromInt = (n: number | null) => {
    if (n === null || !Number.isFinite(n) || !Number.isSafeInteger(n)) return;
    setDecInput(String(n));
    setBinInput(n < 0 ? `-${Math.abs(n).toString(2)}` : n.toString(2));
    setOctInput(n < 0 ? `-${Math.abs(n).toString(8)}` : n.toString(8));
    setHexInput(
      n < 0 ? `-${Math.abs(n).toString(16).toUpperCase()}` : n.toString(16).toUpperCase()
    );
  };

  // Quadratic solver
  const solveQuadratic = () => {
    if (!quadA.trim() || !quadB.trim() || !quadC.trim()) {
      return isBn ? 'a, b ও c-এর মান লিখুন' : 'Enter values for a, b, and c';
    }
    const a = Number(quadA);
    const b = Number(quadB);
    const c = Number(quadC);
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) {
      return isBn ? 'a ≠ 0 হতে হবে' : 'Coefficient a must be non-zero';
    }
    const d = b * b - 4 * a * c;
    if (d > 0) {
      const x1 = formatNumResult((-b + Math.sqrt(d)) / (2 * a));
      const x2 = formatNumResult((-b - Math.sqrt(d)) / (2 * a));
      return `x₁ = ${x1},  x₂ = ${x2}  (D = ${formatNumResult(d)})`;
    }
    if (d === 0) {
      return `x = ${formatNumResult(-b / (2 * a))}  (Equal Roots)`;
    }
    const realPart = formatNumResult(-b / (2 * a));
    const imagPart = formatNumResult(Math.sqrt(-d) / (2 * a));
    return `x = ${realPart} ± ${imagPart}i  (Complex)`;
  };

  const computeDerivative = () => {
    try {
      if (!derivX0.trim()) return 'Invalid x₀';
      const x0 = Number(derivX0);
      if (!Number.isFinite(x0)) return 'Invalid x₀';
      const h = 1e-5;
      const fPlus = evaluateSafeMathExpression(calcFx, 'RAD', x0 + h, evalVarsMap, fnDefs);
      const fMinus = evaluateSafeMathExpression(calcFx, 'RAD', x0 - h, evalVarsMap, fnDefs);
      return formatNumResult((fPlus - fMinus) / (2 * h));
    } catch {
      return 'Undefined / Syntax Error';
    }
  };

  const computeIntegral = () => {
    try {
      if (!integA.trim() || !integB.trim()) return 'Invalid limits';
      const a = Number(integA);
      const b = Number(integB);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return 'Invalid limits';
      const n = 200;
      const h = (b - a) / n;
      let sum =
        evaluateSafeMathExpression(calcFx, 'RAD', a, evalVarsMap, fnDefs) +
        evaluateSafeMathExpression(calcFx, 'RAD', b, evalVarsMap, fnDefs);
      for (let i = 1; i < n; i++) {
        const coeff = i % 2 === 0 ? 2 : 4;
        sum += coeff * evaluateSafeMathExpression(calcFx, 'RAD', a + i * h, evalVarsMap, fnDefs);
      }
      return formatNumResult((h / 3) * sum);
    } catch {
      return 'Undefined / Syntax Error';
    }
  };

  const computeStats = () => {
    const nums = statsInput
      .split(/[\s,;]+/)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / nums.length;
    const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
    const sd = Math.sqrt(variance);
    return {
      count: nums.length,
      sum: formatNumResult(sum),
      mean: formatNumResult(mean),
      sd: formatNumResult(sd),
    };
  };

  if (!isOpen) return null;
  const stats = computeStats();

  // Expression rendered with blinking cursor inside LCD
  const exprBefore = exprInput.slice(0, Math.min(cursorPos, exprInput.length));
  const exprAfter = exprInput.slice(Math.min(cursorPos, exprInput.length));

  const keyBaseClass =
    'relative select-none flex items-center justify-center font-semibold cursor-pointer active:translate-y-[1px] transition-all border';
  const mainKeyStyle: React.CSSProperties = {
    background: 'linear-gradient(180deg, #525760 0%, #3d4148 100%)',
    borderColor: '#25282e',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 2px 4px rgba(0,0,0,0.45)',
    color: '#f8fafc',
  };
  const opKeyStyle: React.CSSProperties = {
    background: 'linear-gradient(180deg, #4b5059 0%, #363a41 100%)',
    borderColor: '#23262c',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 2px 4px rgba(0,0,0,0.45)',
    color: '#ffffff',
  };
  const sciKeyStyle: React.CSSProperties = {
    background: 'linear-gradient(180deg, #2d3138 0%, #202328 100%)',
    borderColor: '#131518',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), 0 2px 3px rgba(0,0,0,0.45)',
    color: '#e5e7eb',
  };

  const renderLegendKey = (opts: {
    label: React.ReactNode;
    shiftLegend?: string;
    onClick: () => void;
    style: React.CSSProperties;
    className?: string;
    ariaLabel?: string;
  }) => (
    <div className="flex flex-col items-center justify-end gap-0.5 min-w-0">
      <div
        className="text-[9px] font-bold leading-none h-[10px] tracking-tight truncate max-w-full"
        style={{ color: isShift ? '#fde047' : '#d6b85a' }}
      >
        {opts.shiftLegend || ''}
      </div>
      <button
        type="button"
        onClick={opts.onClick}
        aria-label={opts.ariaLabel}
        className={`${keyBaseClass} w-full ${opts.className || ''}`}
        style={opts.style}
      >
        {opts.label}
      </button>
    </div>
  );

  return (
    <div
      className="no-print fixed inset-0 z-[180] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className={
          'w-full max-h-[95dvh] overflow-y-auto rounded-3xl border shadow-2xl flex flex-col ' +
          (tab === 'calculate' ? 'max-w-[1040px]' : tab === 'home' ? 'max-w-[760px]' : 'max-w-[640px]')
        }
        style={{
          background: '#080E1A',
          borderColor: 'rgba(148, 174, 214, 0.2)',
        }}
      >
        {/* Compact Top Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b sticky top-0 z-20"
          style={{
            background: 'linear-gradient(120deg, #0D1628 0%, #0F1A2E 100%)',
            borderColor: 'rgba(148, 174, 214, 0.16)',
          }}
        >
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-8 h-8 rounded-xl border flex items-center justify-center"
              style={{
                background: 'rgba(94, 234, 212, 0.14)',
                borderColor: 'rgba(94, 234, 212, 0.3)',
                color: '#5EEAD4',
              }}
            >
              <CalcIcon className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-display text-xs sm:text-sm font-extrabold text-slate-100">
                ZIHNORA
              </span>
              <span className="text-[11px] font-mono-num font-extrabold text-[#5EEAD4] tracking-wide">
                fx-991CW
              </span>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 bg-[#121D32] p-1 rounded-xl border border-slate-700/40 overflow-x-auto max-w-full">
            {(
              [
                { id: 'calculate' as const, label: 'fx-991CW', icon: <CalcIcon className="w-3 h-3" /> },
                { id: 'home' as const, label: isBn ? 'HOME (১২)' : 'HOME (12)', icon: <LayoutGrid className="w-3 h-3" /> },
                { id: 'base' as const, label: isBn ? 'বেস-N' : 'Base-N', icon: <Binary className="w-3 h-3" /> },
                { id: 'solver' as const, label: isBn ? 'সলভার / ∫' : 'Solver / ∫', icon: <Sigma className="w-3 h-3" /> },
                { id: 'ai' as const, label: isBn ? 'এআই সলভার' : 'AI Solver', icon: <Sparkles className="w-3 h-3" /> },
                { id: 'constants' as const, label: isBn ? 'ধ্রুবক' : 'Const', icon: <Atom className="w-3 h-3" /> },
              ]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setPopover('none');
                }}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                style={{
                  background: tab === t.id ? 'rgba(94, 234, 212, 0.16)' : 'transparent',
                  color: tab === t.id ? '#5EEAD4' : '#94a3b8',
                  boxShadow: tab === t.id ? 'inset 0 0 0 1px rgba(94, 234, 212, 0.28)' : 'none',
                }}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors"
            aria-label="Close calculator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main View */}
        {tab === 'calculate' ? (
          <div className="p-3 sm:p-4">
            {/* Mobile panel switcher */}
            <div className="flex lg:hidden items-center justify-center gap-1.5 mb-3">
              {(
                [
                  { id: 'history' as const, label: isBn ? 'হিস্ট্রি' : 'History', count: history.length },
                  { id: 'calc' as const, label: isBn ? 'ক্যালকুলেটর' : 'Calculator' },
                  { id: 'vars' as const, label: isBn ? 'ভ্যারিয়েবল' : 'Variables' },
                ]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setMobilePanel(p.id)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
                  style={{
                    background: mobilePanel === p.id ? '#253042' : '#12161f',
                    borderColor: mobilePanel === p.id ? '#65d6c4' : '#262d3a',
                    color: mobilePanel === p.id ? '#65d6c4' : '#94a3b8',
                  }}
                >
                  {p.label}
                  {typeof p.count === 'number' && p.count > 0 ? ` (${p.count})` : ''}
                </button>
              ))}
            </div>

            {/* 3-Column Casio ClassWiz Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,1fr)_356px_minmax(240px,1fr)] gap-3 sm:gap-4 items-stretch">
              {/* LEFT PANEL: History */}
              <div
                className={
                  'rounded-2xl border flex flex-col overflow-hidden min-h-[380px] lg:min-h-[590px] ' +
                  (mobilePanel === 'history' ? 'flex' : 'hidden lg:flex')
                }
                style={{ background: '#0e1117', borderColor: '#262d3a' }}
              >
                <div
                  className="flex items-center justify-between px-4 py-3 border-b shrink-0"
                  style={{ borderColor: '#202632' }}
                >
                  <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm">
                    <History className="w-4 h-4 text-slate-300" />
                    <span>{isBn ? 'হিস্ট্রি' : 'History'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHistory([]);
                      setHistoryCursor(-1);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 cursor-pointer transition-colors"
                    title={isBn ? 'হিস্ট্রি মুছুন' : 'Clear history'}
                    aria-label="Clear history"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[520px]">
                  {history.length === 0 ? (
                    <div className="h-full min-h-[260px] flex items-center justify-center px-4 text-center">
                      <p className="text-xs sm:text-sm text-slate-300/80 leading-relaxed">
                        {isBn
                          ? 'আপনার হিসাবগুলো এখানে দেখাবে।\nআবার দেখতে যেকোনো একটিতে ট্যাপ করুন।'
                          : 'Your calculations show here.\nTap one to see it again.'}
                      </p>
                    </div>
                  ) : (
                    history.map((h) => (
                      <div
                        key={h.id}
                        className="group rounded-xl border p-2.5 flex items-center justify-between gap-2 transition-colors hover:border-[#65d6c4]/60 cursor-pointer"
                        style={{ background: '#141923', borderColor: '#242c3b' }}
                        onClick={() => {
                          setExprInput(h.expression);
                          setCursorPos(h.expression.length);
                          if (typeof h.numericValue === 'number') {
                            setLastNumeric(h.numericValue);
                          } else if (Number.isFinite(Number(h.result))) {
                            setLastNumeric(Number(h.result));
                          }
                          setErrorMsg(null);
                          setHasEvaluated(true);
                          setIsStandby(false);
                          setMobilePanel('calc');
                        }}
                      >
                        <div className="min-w-0 flex-1 text-left">
                          <div className="text-[11px] font-mono-num text-slate-400 truncate">
                            {h.expression}
                          </div>
                          <div className="text-sm font-mono-num font-bold text-slate-100 truncate">
                            = {h.result}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHistory((prev) => prev.filter((item) => item.id !== h.id));
                          }}
                          className="p-1 rounded text-slate-500 hover:text-rose-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer shrink-0 transition-opacity"
                          aria-label="Delete calculation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* CENTER: Physical CLASSROOM Calculator Chassis */}
              <div
                className={
                  'mx-auto w-full max-w-[356px] relative ' +
                  (mobilePanel === 'calc' ? 'block' : 'hidden lg:block')
                }
              >
                <div
                  className="rounded-[28px] p-4 border relative select-none"
                  style={{
                    background:
                      'linear-gradient(180deg, #252930 0%, #191c21 28%, #14171c 100%)',
                    borderColor: '#3a414d',
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -2px 6px rgba(0,0,0,0.6), 0 24px 60px rgba(0,0,0,0.65)',
                  }}
                >
                  {/* Authentic fx-991CW Header & Solar Window */}
                  <div className="flex items-center justify-between px-1.5 pb-2">
                    <div className="flex flex-col leading-none">
                      <span className="text-[11px] font-extrabold tracking-[0.22em] text-slate-200 uppercase">
                        ZIHNORA
                      </span>
                      <span className="text-[9.5px] font-mono-num font-bold tracking-wider text-[#65d6c4] mt-0.5">
                        fx-991CW
                      </span>
                    </div>
                    <div
                      className="h-5 w-20 rounded-[4px] border overflow-hidden grid grid-cols-4"
                      style={{
                        background: 'linear-gradient(180deg, #2b221e 0%, #1d1715 100%)',
                        borderColor: '#3a3330',
                        boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.8)',
                      }}
                      title="Solar Cell"
                    >
                      <div className="border-r border-[#4c3e38]/40" />
                      <div className="border-r border-[#4c3e38]/40" />
                      <div className="border-r border-[#4c3e38]/40" />
                      <div />
                    </div>
                  </div>

                  {/* Olive/Sage LCD Screen Frame */}
                  <div
                    className="rounded-xl p-2 border"
                    style={{
                      background: '#0f1215',
                      borderColor: '#2c323b',
                      boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.8)',
                    }}
                  >
                    <div
                      className="rounded-lg px-3 py-2 min-h-[104px] flex flex-col justify-between relative overflow-hidden transition-opacity duration-200"
                      style={{
                        background: isStandby
                          ? 'linear-gradient(180deg, #747d6d 0%, #6a7264 100%)'
                          : 'linear-gradient(180deg, #cad3bf 0%, #b9c3ae 100%)',
                        boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.22)',
                        color: '#171c14',
                      }}
                    >
                      {/* Top LCD Status Bar */}
                      <div className="flex items-center justify-between text-[10px] font-bold leading-none font-mono-num">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setAngleMode((m) => (m === 'DEG' ? 'RAD' : m === 'RAD' ? 'GRAD' : 'DEG'))
                            }
                            className="px-1 py-[1px] rounded-[2px] border border-[#171c14]/70 bg-[#171c14] text-[#cad3bf] cursor-pointer leading-tight"
                            title={isBn ? 'DEG / RAD / GRAD পরিবর্তন করুন' : 'Toggle DEG / RAD / GRAD'}
                          >
                            {angleMode === 'DEG' ? 'D' : angleMode === 'RAD' ? 'R' : 'G'}
                          </button>
                          {isShift && (
                            <span className="px-1 py-[1px] rounded-[2px] bg-[#171c14] text-[#f4d57c] leading-tight">
                              S
                            </span>
                          )}
                          {storeMode && (
                            <span className="px-1 py-[1px] rounded-[2px] bg-[#171c14] text-[#cad3bf] leading-tight">
                              STO
                            </span>
                          )}
                          {displayFormat !== 'dec' && (
                            <span className="text-[9px] uppercase tracking-wide opacity-80">
                              {displayFormat === 'frac'
                                ? 'a/b'
                                : displayFormat === 'mix'
                                  ? 'a b/c'
                                  : displayFormat === 'sci'
                                    ? 'SCI'
                                    : displayFormat === 'eng'
                                      ? 'ENG'
                                      : 'DMS'}
                            </span>
                          )}
                          {fixDecimals !== null && (
                            <span className="text-[9px] opacity-80">FIX{fixDecimals}</span>
                          )}
                        </div>
                        <span className="text-[10px] font-semibold opacity-85 tracking-tight">
                          {isStandby ? 'Standby' : 'Calculate · CW'}
                        </span>
                      </div>

                      {/* Expression input line with live cursor */}
                      {!isStandby && (
                        <>
                          <div
                            className="relative mt-1.5 min-h-[28px] flex items-center cursor-text"
                            onClick={() => exprInputRef.current?.focus()}
                          >
                            <input
                              ref={exprInputRef}
                              type="text"
                              value={exprInput}
                              onChange={(e) => {
                                setErrorMsg(null);
                                setHasEvaluated(false);
                                setExprInput(e.target.value);
                                setCursorPos(e.target.selectionStart ?? e.target.value.length);
                              }}
                              onClick={(e) =>
                                setCursorPos((e.target as HTMLInputElement).selectionStart ?? exprInput.length)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === '=') {
                                  e.preventDefault();
                                  handleCompute();
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  onClose();
                                }
                              }}
                              aria-label="Calculator expression"
                              className="sr-only"
                            />
                            <div className="w-full font-mono-num text-[20px] font-bold leading-snug break-all text-[#161a14] min-h-[28px]">
                              <span>{exprBefore}</span>
                              <span
                                className="inline-block w-[2px] h-[19px] bg-[#161a14] align-middle mx-[0.5px] animate-pulse"
                                aria-hidden="true"
                              />
                              <span>{exprAfter}</span>
                            </div>
                          </div>

                          {/* Result line */}
                          <div className="flex items-end justify-between gap-2 pt-0.5 min-h-[24px]">
                            <button
                              type="button"
                              onClick={handleCopyResult}
                              className="text-[9px] font-bold text-[#171c14]/65 hover:text-[#171c14] inline-flex items-center gap-0.5 cursor-pointer"
                              title={isBn ? 'ফলাফল কপি করুন' : 'Copy result'}
                            >
                              {copied ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                              <span>{copied ? (isBn ? 'কপিড' : 'Copied') : ''}</span>
                            </button>
                            <div className="font-mono-num font-extrabold text-[19px] leading-none text-right truncate text-[#141911]">
                              {errorMsg ? errorMsg : hasEvaluated ? formattedResult : ''}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Bottom Bezel CLASSWIZ / fx-991CW Label */}
                    <div className="flex items-center justify-between pt-1.5 px-1">
                      <span className="text-[8.5px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                        CLASSWIZ
                      </span>
                      <span className="text-[8.5px] font-mono-num font-bold tracking-[0.18em] text-[#65d6c4]/90">
                        fx-991CW · Natural-VPAM
                      </span>
                    </div>
                  </div>

                  {/* Popover Menus (Catalog / Tools / Settings / Function) */}
                  {popover !== 'none' && (
                    <div
                      className="absolute left-4 right-4 top-[176px] z-30 rounded-2xl border p-3 shadow-2xl space-y-2.5"
                      style={{ background: '#141923', borderColor: '#374151' }}
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                        <span className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                          {popover === 'catalog'
                            ? isBn
                              ? 'fx-991CW ক্যাটালগ'
                              : 'fx-991CW Catalog'
                            : popover === 'fn'
                              ? isBn
                                ? 'ফাংশন (f / g)'
                                : 'Functions f(x) / g(x)'
                              : popover === 'tools'
                                ? isBn
                                  ? 'টুলস'
                                  : 'Tools'
                                : isBn
                                  ? 'সেটিংস'
                                  : 'Settings'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPopover('none')}
                          className="text-slate-400 hover:text-white cursor-pointer"
                          aria-label="Close popup"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {popover === 'fn' && (
                        <div className="space-y-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => insertAtCursor('f(')}
                            className="w-full py-2 px-3 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 text-left flex items-center justify-between cursor-pointer font-mono-num"
                          >
                            <span className="font-bold text-[#65d6c4]">f(x)</span>
                            <span className="text-[10px] text-slate-400 truncate max-w-[160px]">
                              {fnDefs.f || (isBn ? 'মান লিখুন' : 'Define on right')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => insertAtCursor('g(')}
                            className="w-full py-2 px-3 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 text-left flex items-center justify-between cursor-pointer font-mono-num"
                          >
                            <span className="font-bold text-[#7ba4ff]">g(x)</span>
                            <span className="text-[10px] text-slate-400 truncate max-w-[160px]">
                              {fnDefs.g || (isBn ? 'মান লিখুন' : 'Define on right')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPopover('none');
                              setTab('table');
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-[#1c2c33] hover:bg-[#243942] text-[#65d6c4] font-bold text-center cursor-pointer"
                          >
                            {isBn ? 'f(x) / g(x) টেবিল খুলুন' : 'Open f(x) / g(x) Table'}
                          </button>
                        </div>
                      )}

                      {popover === 'catalog' && (
                        <div className="space-y-2">
                          <div className="flex gap-1 bg-[#0e121a] p-0.5 rounded-lg border border-slate-800">
                            {(
                              [
                                { id: 'func', lbl: 'Func' },
                                { id: 'prob', lbl: 'Prob' },
                                { id: 'hyper', lbl: 'Hyper' },
                                { id: 'apps', lbl: 'CW Apps' },
                              ] as const
                            ).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setCatalogCat(c.id)}
                                className="flex-1 py-1 rounded-md text-[10px] font-bold cursor-pointer"
                                style={{
                                  background: catalogCat === c.id ? '#253042' : 'transparent',
                                  color: catalogCat === c.id ? '#65d6c4' : '#94a3b8',
                                }}
                              >
                                {c.lbl}
                              </button>
                            ))}
                          </div>

                          {catalogCat === 'apps' ? (
                            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                              {(
                                [
                                  { id: 'equation', lbl: 'Equation' },
                                  { id: 'table', lbl: 'Table' },
                                  { id: 'complex', lbl: 'Complex' },
                                  { id: 'matrix', lbl: 'Matrix' },
                                  { id: 'vector', lbl: 'Vector' },
                                  { id: 'ratio', lbl: 'Ratio' },
                                  { id: 'verify', lbl: 'Verify' },
                                  { id: 'base', lbl: 'Base-N' },
                                ] as const
                              ).map((a) => (
                                <button
                                  key={a.id}
                                  type="button"
                                  onClick={() => {
                                    setPopover('none');
                                    setTab(a.id);
                                  }}
                                  className="py-1.5 px-2 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-[#65d6c4] font-bold cursor-pointer border border-slate-700/60"
                                >
                                  {a.lbl}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-num">
                              {(catalogCat === 'func'
                                ? [
                                    { lbl: 'abs', tok: 'abs(' },
                                    { lbl: '∛', tok: 'cbrt(' },
                                    { lbl: 'e^x', tok: 'exp(' },
                                    { lbl: 'mod', tok: ' mod ' },
                                    { lbl: 'gcd(,)', tok: 'gcd(' },
                                    { lbl: 'lcm(,)', tok: 'lcm(' },
                                    { lbl: 'floor', tok: 'floor(' },
                                    { lbl: 'ceil', tok: 'ceil(' },
                                    { lbl: 'round', tok: 'round(' },
                                    { lbl: 'π', tok: 'π' },
                                    { lbl: 'e', tok: 'e' },
                                    { lbl: ',', tok: ',' },
                                  ]
                                : catalogCat === 'prob'
                                  ? [
                                      { lbl: 'nCr(,)', tok: 'nCr(' },
                                      { lbl: 'nPr(,)', tok: 'nPr(' },
                                      { lbl: 'n!', tok: '!' },
                                      { lbl: 'Ran#', tok: 'ran()' },
                                      { lbl: '%', tok: '%' },
                                      { lbl: ',', tok: ',' },
                                    ]
                                  : [
                                      { lbl: 'sinh', tok: 'sinh(' },
                                      { lbl: 'cosh', tok: 'cosh(' },
                                      { lbl: 'tanh', tok: 'tanh(' },
                                      { lbl: 'asinh', tok: 'asinh(' },
                                      { lbl: 'acosh', tok: 'acosh(' },
                                      { lbl: 'atanh', tok: 'atanh(' },
                                    ]
                              ).map((item) => (
                                <button
                                  key={item.lbl}
                                  type="button"
                                  onClick={() => insertAtCursor(item.tok)}
                                  className="py-1.5 px-2 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 font-bold cursor-pointer border border-slate-700/60"
                                >
                                  {item.lbl}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {popover === 'tools' && (
                        <div className="grid grid-cols-1 gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              handleCopyResult();
                              setPopover('none');
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#65d6c4]" />
                            <span>{isBn ? 'ফলাফল কপি করুন' : 'Copy Result'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStoreMode(true);
                              setPopover('none');
                              setMobilePanel('vars');
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <Braces className="w-3.5 h-3.5 text-[#7ba4ff]" />
                            <span>{isBn ? 'ফলাফল ভ্যারিয়েবলে সেভ করুন' : 'Store Result in Variable'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPopover('none');
                              setTab('verify');
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{isBn ? 'সমীকরণ যাচাই (Verify)' : 'Open Verify Mode'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSendToAi}
                            className="w-full py-2 px-3 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-100 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>{isBn ? 'এআই সলভারে পাঠান' : 'Solve Step-by-Step with AI'}</span>
                          </button>
                        </div>
                      )}

                      {popover === 'settings' && (
                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-center justify-between text-slate-200 gap-2">
                            <span>{isBn ? 'কোণ একক' : 'Angle Unit'}</span>
                            <div className="inline-flex bg-[#0f131b] rounded-lg p-0.5 border border-slate-700">
                              {(['DEG', 'RAD', 'GRAD'] as AngleMode[]).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setAngleMode(m)}
                                  className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer"
                                  style={{
                                    background: angleMode === m ? '#65d6c4' : 'transparent',
                                    color: angleMode === m ? '#071519' : '#94a3b8',
                                  }}
                                >
                                  {m}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-1 text-slate-200">
                            <span>{isBn ? 'ফলাফল ফরম্যাট (FORMAT)' : 'Output Format'}</span>
                            <div className="grid grid-cols-6 gap-0.5 bg-[#0f131b] rounded-lg p-0.5 border border-slate-700">
                              {(
                                [
                                  { id: 'dec', lbl: 'DEC' },
                                  { id: 'frac', lbl: 'a/b' },
                                  { id: 'mix', lbl: 'a b/c' },
                                  { id: 'sci', lbl: 'SCI' },
                                  { id: 'eng', lbl: 'ENG' },
                                  { id: 'dms', lbl: 'DMS' },
                                ] as const
                              ).map((f) => (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => setDisplayFormat(f.id)}
                                  className="py-1 rounded-md text-[9.5px] font-bold cursor-pointer"
                                  style={{
                                    background: displayFormat === f.id ? '#65d6c4' : 'transparent',
                                    color: displayFormat === f.id ? '#071519' : '#94a3b8',
                                  }}
                                >
                                  {f.lbl}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-slate-200 gap-2">
                            <span>{isBn ? 'দশমিক ঘর (Fix)' : 'Rounding (Fix)'}</span>
                            <div className="inline-flex bg-[#0f131b] rounded-lg p-0.5 border border-slate-700">
                              {(
                                [
                                  { v: null, lbl: 'Norm' },
                                  { v: 2, lbl: 'Fix 2' },
                                  { v: 4, lbl: 'Fix 4' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.lbl}
                                  type="button"
                                  onClick={() => setFixDecimals(opt.v)}
                                  className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer"
                                  style={{
                                    background: fixDecimals === opt.v ? '#65d6c4' : 'transparent',
                                    color: fixDecimals === opt.v ? '#071519' : '#94a3b8',
                                  }}
                                >
                                  {opt.lbl}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Upper Navigation Cluster (ON, HOME, SETTINGS, Back, D-Pad, Page rocker) */}
                  <div className="mt-3.5 grid grid-cols-[44px_44px_1fr_44px] items-center gap-2">
                    {/* Col 1: ON + SETTINGS */}
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] font-bold tracking-wide text-slate-300">ON</span>
                        <button
                          type="button"
                          onClick={handlePowerOn}
                          className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform border"
                          style={sciKeyStyle}
                          aria-label="Power ON / Reset"
                        >
                          <span className="w-[1.5px] h-2.5 bg-slate-300 rounded-full" />
                        </button>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] font-bold tracking-wide text-slate-300">SETTINGS</span>
                        <button
                          type="button"
                          onClick={() => setPopover((p) => (p === 'settings' ? 'none' : 'settings'))}
                          className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform border"
                          style={sciKeyStyle}
                          aria-label="Calculator Settings"
                        >
                          <Menu className="w-4 h-4 text-slate-200" />
                        </button>
                      </div>
                    </div>

                    {/* Col 2: HOME + BACK */}
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] font-bold tracking-wide text-slate-300">HOME</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPopover('none');
                            setTab('home');
                          }}
                          className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform border"
                          style={sciKeyStyle}
                          title={isBn ? 'fx-991CW HOME অ্যাপ মেনু' : 'Open fx-991CW HOME menu'}
                          aria-label="Home modes"
                        >
                          <Home className="w-4 h-4 text-slate-200" />
                        </button>
                      </div>
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[8px] font-bold tracking-wide text-transparent">.</span>
                        <button
                          type="button"
                          onClick={() => handleHistoryStep(1)}
                          className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform border"
                          style={sciKeyStyle}
                          title={isBn ? 'পূর্ববর্তী হিসাব' : 'Recall previous'}
                          aria-label="Recall previous calculation"
                        >
                          <CornerDownLeft className="w-4 h-4 text-slate-200" />
                        </button>
                      </div>
                    </div>

                    {/* Col 3: Circular D-Pad + OK */}
                    <div className="flex items-center justify-center">
                      <div className="relative w-[112px] h-[108px] flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => handleHistoryStep(1)}
                          className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-8 rounded-t-2xl rounded-b-md flex items-center justify-center cursor-pointer active:scale-95 border"
                          style={sciKeyStyle}
                          aria-label="History up"
                        >
                          <ChevronUp className="w-4 h-4 text-slate-200" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHistoryStep(-1)}
                          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-8 rounded-b-2xl rounded-t-md flex items-center justify-center cursor-pointer active:scale-95 border"
                          style={sciKeyStyle}
                          aria-label="History down"
                        >
                          <ChevronDown className="w-4 h-4 text-slate-200" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCursor(-1)}
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-10 rounded-l-2xl rounded-r-md flex items-center justify-center cursor-pointer active:scale-95 border"
                          style={sciKeyStyle}
                          aria-label="Cursor left"
                        >
                          <ChevronLeft className="w-4 h-4 text-slate-200" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCursor(1)}
                          className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-10 rounded-r-2xl rounded-l-md flex items-center justify-center cursor-pointer active:scale-95 border"
                          style={sciKeyStyle}
                          aria-label="Cursor right"
                        >
                          <ChevronRight className="w-4 h-4 text-slate-200" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCompute()}
                          className="w-10 h-10 rounded-full text-[11px] font-extrabold text-slate-100 flex items-center justify-center cursor-pointer active:scale-95 border z-10"
                          style={{
                            background: 'linear-gradient(180deg, #3b4049 0%, #252930 100%)',
                            borderColor: '#171a1f',
                            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 2px 6px rgba(0,0,0,0.55)',
                          }}
                          aria-label="OK evaluate"
                        >
                          OK
                        </button>
                      </div>
                    </div>

                    {/* Col 4: Page Up/Down Rocker */}
                    <div className="flex flex-col items-center justify-center">
                      <div
                        className="w-9 rounded-full border overflow-hidden flex flex-col"
                        style={{ background: '#202329', borderColor: '#131518', boxShadow: '0 2px 5px rgba(0,0,0,0.45)' }}
                      >
                        <button
                          type="button"
                          onClick={() => handleHistoryStep(1)}
                          className="h-10 flex items-center justify-center text-slate-300 hover:bg-slate-700/40 cursor-pointer border-b border-slate-800"
                          aria-label="Page up"
                        >
                          <ChevronsUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCycleFormat()}
                          className="h-10 flex items-center justify-center text-slate-300 hover:bg-slate-700/40 cursor-pointer"
                          title={isBn ? 'ফরম্যাট বদলান' : 'Toggle format'}
                          aria-label="Page down format"
                        >
                          <ChevronsDown className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Gold SHIFT + Function Row */}
                  <div className="mt-2.5 grid grid-cols-5 gap-2 items-end">
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[8px] font-bold tracking-wide text-[#f1d176]">SHIFT</span>
                      <button
                        type="button"
                        onClick={() => setIsShift((v) => !v)}
                        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-all border"
                        style={{
                          background: isShift
                            ? 'linear-gradient(180deg, #fce28c 0%, #eab308 100%)'
                            : 'linear-gradient(180deg, #e7d08c 0%, #bfa254 100%)',
                          borderColor: isShift ? '#fef08a' : '#856e32',
                          boxShadow: isShift
                            ? '0 0 14px rgba(250, 204, 21, 0.55), inset 0 1px 0 rgba(255,255,255,0.6)'
                            : 'inset 0 1px 0 rgba(255,255,255,0.45), 0 2px 5px rgba(0,0,0,0.45)',
                          color: '#1b1d20',
                        }}
                        aria-label="Toggle SHIFT"
                      >
                        <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[7px] font-bold tracking-wide text-slate-300">VARIABLE</span>
                      <button
                        type="button"
                        onClick={() => {
                          setStoreMode((s) => !s);
                          setMobilePanel('vars');
                        }}
                        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 border"
                        style={{
                          ...sciKeyStyle,
                          borderColor: storeMode ? '#7ba4ff' : '#131518',
                          color: storeMode ? '#7ba4ff' : '#e5e7eb',
                        }}
                        title={isBn ? 'ভ্যারিয়েবলে মান সংরক্ষণ' : 'Store value to variable'}
                        aria-label="Variable store mode"
                      >
                        <Braces className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[7px] font-bold tracking-wide text-slate-300">FUNCTION</span>
                      <button
                        type="button"
                        onClick={() => setPopover((p) => (p === 'fn' ? 'none' : 'fn'))}
                        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 border"
                        style={sciKeyStyle}
                        title={isBn ? 'f(x), g(x) ও টেবিল মেনু' : 'Functions f(x), g(x) & Table'}
                        aria-label="Open function menu"
                      >
                        <FunctionSquare className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[7px] font-bold tracking-wide text-slate-300">CATALOG</span>
                      <button
                        type="button"
                        onClick={() => setPopover((p) => (p === 'catalog' ? 'none' : 'catalog'))}
                        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 border"
                        style={sciKeyStyle}
                        aria-label="Function catalog"
                      >
                        <BookOpen className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[7px] font-bold tracking-wide text-slate-300">TOOLS</span>
                      <button
                        type="button"
                        onClick={() => setPopover((p) => (p === 'tools' ? 'none' : 'tools'))}
                        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 border"
                        style={sciKeyStyle}
                        aria-label="Tools menu"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Scientific Function Rows (2 x 6) */}
                  <div className="mt-2 grid grid-cols-6 gap-1.5">
                    {renderLegendKey({
                      label: <span className="italic font-serif text-base">x</span>,
                      shiftLegend: 'QR',
                      onClick: () => (isShift ? handleSendToAi() : insertAtCursor('x')),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Variable x',
                    })}
                    {renderLegendKey({
                      label: (
                        <span className="flex flex-col items-center leading-[0.65] text-[9px]">
                          <span className="w-2.5 h-[5px] border border-slate-200 rounded-[1px]" />
                          <span className="w-3 h-[1px] bg-slate-200 my-[1.5px]" />
                          <span className="w-2.5 h-[5px] border border-slate-200 rounded-[1px] bg-slate-200/70" />
                        </span>
                      ),
                      shiftLegend: 'a b/c',
                      onClick: () => {
                        if (isShift) {
                          handleCycleFormat();
                          setIsShift(false);
                        } else {
                          insertAtCursor('÷');
                        }
                      },
                      style: sciKeyStyle,
                      className: 'h-9 rounded-lg',
                      ariaLabel: 'Fraction',
                    })}
                    {renderLegendKey({
                      label: <span className="text-sm font-bold">√□</span>,
                      shiftLegend: '∛',
                      onClick: () => insertAtCursor(isShift ? 'cbrt(' : 'sqrt('),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-lg',
                      ariaLabel: 'Square root',
                    })}
                    {renderLegendKey({
                      label: <span className="text-xs font-bold">■<sup className="text-[8px]">□</sup></span>,
                      shiftLegend: 'x⁻¹',
                      onClick: () => insertAtCursor(isShift ? '^(-1)' : '^('),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-lg',
                      ariaLabel: 'Exponent',
                    })}
                    {renderLegendKey({
                      label: <span className="text-xs font-bold">■<sup className="text-[8px]">2</sup></span>,
                      shiftLegend: 'log',
                      onClick: () => insertAtCursor(isShift ? 'log(' : '^2'),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-lg',
                      ariaLabel: 'Square',
                    })}
                    {renderLegendKey({
                      label: <span className="text-[11px] font-bold">log□</span>,
                      shiftLegend: 'ln',
                      onClick: () => insertAtCursor(isShift ? 'ln(' : 'log('),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-lg',
                      ariaLabel: 'Logarithm',
                    })}
                  </div>

                  <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                    {renderLegendKey({
                      label: <span className="text-[11px] font-bold">Ans</span>,
                      shiftLegend: 'STO',
                      onClick: () => {
                        if (isShift) {
                          setStoreMode(true);
                          setIsShift(false);
                          setMobilePanel('vars');
                        } else {
                          insertAtCursor('Ans');
                        }
                      },
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Previous answer',
                    })}
                    {renderLegendKey({
                      label: <span className="text-[11px] font-bold">sin</span>,
                      shiftLegend: 'sin⁻¹',
                      onClick: () => insertAtCursor(isShift ? 'asin(' : 'sin('),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Sine',
                    })}
                    {renderLegendKey({
                      label: <span className="text-[11px] font-bold">cos</span>,
                      shiftLegend: 'cos⁻¹',
                      onClick: () => insertAtCursor(isShift ? 'acos(' : 'cos('),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Cosine',
                    })}
                    {renderLegendKey({
                      label: <span className="text-[11px] font-bold">tan</span>,
                      shiftLegend: 'tan⁻¹',
                      onClick: () => insertAtCursor(isShift ? 'atan(' : 'tan('),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Tangent',
                    })}
                    {renderLegendKey({
                      label: <span className="text-sm font-bold">(</span>,
                      shiftLegend: '=',
                      onClick: () => (isShift ? handleCompute() : insertAtCursor('(')),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Open parenthesis',
                    })}
                    {renderLegendKey({
                      label: <span className="text-sm font-bold">)</span>,
                      shiftLegend: 'n!',
                      onClick: () => insertAtCursor(isShift ? '!' : ')'),
                      style: sciKeyStyle,
                      className: 'h-9 rounded-full',
                      ariaLabel: 'Close parenthesis',
                    })}
                  </div>

                  {/* Main Physical Numeric & Operator Keypad (4 x 5) */}
                  <div className="mt-2.5 grid grid-cols-5 gap-x-2 gap-y-1.5">
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">7</span>,
                      shiftLegend: 'π',
                      onClick: () => insertAtCursor(isShift ? 'π' : '7'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">8</span>,
                      shiftLegend: 'e',
                      onClick: () => insertAtCursor(isShift ? 'e' : '8'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">9</span>,
                      shiftLegend: '%',
                      onClick: () => insertAtCursor(isShift ? '%' : '9'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <Delete className="w-4 h-4" />,
                      shiftLegend: 'INS',
                      onClick: handleBackspace,
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                      ariaLabel: 'Backspace',
                    })}
                    {renderLegendKey({
                      label: <span className="text-sm font-extrabold">AC</span>,
                      shiftLegend: 'OFF',
                      onClick: handleClearAll,
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                      ariaLabel: 'All clear',
                    })}

                    {renderLegendKey({
                      label: <span className="text-lg font-bold">4</span>,
                      shiftLegend: 'A',
                      onClick: () => insertAtCursor(isShift ? 'A' : '4'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">5</span>,
                      shiftLegend: 'B',
                      onClick: () => insertAtCursor(isShift ? 'B' : '5'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">6</span>,
                      shiftLegend: 'C',
                      onClick: () => insertAtCursor(isShift ? 'C' : '6'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">×</span>,
                      onClick: () => insertAtCursor('×'),
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">÷</span>,
                      onClick: () => insertAtCursor('÷'),
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                    })}

                    {renderLegendKey({
                      label: <span className="text-lg font-bold">1</span>,
                      shiftLegend: 'D',
                      onClick: () => insertAtCursor(isShift ? 'D' : '1'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">2</span>,
                      shiftLegend: 'E',
                      onClick: () => insertAtCursor(isShift ? 'E' : '2'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">3</span>,
                      shiftLegend: 'F',
                      onClick: () => insertAtCursor(isShift ? 'F' : '3'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">+</span>,
                      shiftLegend: 'mod',
                      onClick: () => insertAtCursor(isShift ? ' mod ' : '+'),
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-lg font-bold">−</span>,
                      shiftLegend: '(-)',
                      onClick: () => insertAtCursor(isShift ? '(-' : '-'),
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                    })}

                    {renderLegendKey({
                      label: <span className="text-lg font-bold">0</span>,
                      shiftLegend: 'x',
                      onClick: () => insertAtCursor(isShift ? 'x' : '0'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-xl font-bold leading-none">.</span>,
                      shiftLegend: 'y',
                      onClick: () => insertAtCursor(isShift ? 'y' : '.'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: <span className="text-xs font-bold">×10<sup className="text-[8px]">n</sup></span>,
                      shiftLegend: 'z',
                      onClick: () => insertAtCursor(isShift ? 'z' : '×10^'),
                      style: mainKeyStyle,
                      className: 'h-11 rounded-full',
                    })}
                    {renderLegendKey({
                      label: (
                        <span className="flex flex-col items-center leading-none">
                          <RefreshCw className="w-3.5 h-3.5 mb-[1px]" />
                          <span className="text-[6.5px] font-extrabold tracking-tighter">FORMAT</span>
                        </span>
                      ),
                      onClick: handleCycleFormat,
                      style: opKeyStyle,
                      className: 'h-11 rounded-full',
                      ariaLabel: 'Toggle result format',
                    })}
                    {renderLegendKey({
                      label: <span className="text-xs font-extrabold tracking-wide">EXE</span>,
                      shiftLegend: '≈',
                      onClick: () => handleCompute(isShift),
                      style: {
                        background: 'linear-gradient(180deg, #565d68 0%, #3d424b 100%)',
                        borderColor: '#23262c',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 5px rgba(0,0,0,0.5)',
                        color: '#ffffff',
                      },
                      className: 'h-11 rounded-full',
                      ariaLabel: 'Execute calculation',
                    })}
                  </div>
                </div>
              </div>

              {/* RIGHT PANEL: Variables + f(x) / g(x) + Keyboard Hint */}
              <div
                className={
                  'rounded-2xl border flex flex-col overflow-hidden min-h-[380px] lg:min-h-[590px] ' +
                  (mobilePanel === 'vars' ? 'flex' : 'hidden lg:flex')
                }
                style={{ background: '#0e1117', borderColor: '#262d3a' }}
              >
                <div
                  className="flex items-center justify-between px-4 py-3 border-b shrink-0"
                  style={{ borderColor: '#202632' }}
                >
                  <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm">
                    <Braces className="w-4 h-4 text-slate-300" />
                    <span>{isBn ? 'ভ্যারিয়েবল' : 'Variables'}</span>
                  </div>
                  {storeMode && (
                    <span className="text-[10px] font-bold text-[#65d6c4]">
                      {isBn ? 'সেভ করতে ট্যাপ করুন' : 'Tap var to store'}
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-2 space-y-0.5 font-mono-num">
                  {VAR_KEYS.map((k) => {
                    const isLower = k === 'x' || k === 'y' || k === 'z';
                    return (
                      <div
                        key={k}
                        className="group flex items-center justify-between py-2 border-b border-slate-800/40 last:border-b-0"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (storeMode) {
                              handleStoreToVar(k);
                            } else {
                              insertAtCursor(k);
                              setMobilePanel('calc');
                            }
                          }}
                          className={
                            'flex-1 flex items-center justify-between text-left cursor-pointer hover:opacity-90 pr-2 ' +
                            (storeMode ? 'ring-1 ring-[#65d6c4]/40 rounded px-1.5 -mx-1.5 py-0.5' : '')
                          }
                        >
                          <span
                            className={
                              'text-sm font-bold ' + (isLower ? 'italic font-serif text-base' : '')
                            }
                            style={{ color: '#7ba4ff' }}
                          >
                            {k}
                          </span>
                          <span className="text-sm font-semibold tabular-nums text-slate-200">
                            {formatNumResult(variables[k])}
                          </span>
                        </button>
                        {!storeMode && (
                          <button
                            type="button"
                            onClick={() => handleStoreToVar(k)}
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-[#65d6c4] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer transition-opacity shrink-0"
                            title={isBn ? 'বর্তমান ফলাফল সংরক্ষণ করুন' : 'Store current result'}
                          >
                            STO
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {/* Ans Row */}
                  <button
                    type="button"
                    onClick={() => {
                      insertAtCursor('Ans');
                      setMobilePanel('calc');
                    }}
                    className="w-full flex items-center justify-between py-2 border-b border-slate-800/60 cursor-pointer hover:opacity-90 text-left"
                  >
                    <span className="text-sm font-bold" style={{ color: '#7ba4ff' }}>
                      Ans
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-slate-100">
                      {lastAns}
                    </span>
                  </button>

                  {/* f(x)= and g(x)= editable functions */}
                  <div className="pt-2.5 space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-300 font-semibold shrink-0 w-9">f(x)=</span>
                      <input
                        type="text"
                        value={fnDefs.f}
                        onChange={(e) => setFnDefs((prev) => ({ ...prev, f: e.target.value }))}
                        placeholder="x^2 + 1"
                        className="flex-1 min-w-0 bg-[#141923] border border-slate-800 focus:border-[#65d6c4] rounded-md px-2 py-1 text-xs text-slate-100 font-mono-num focus:outline-none"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-300 font-semibold shrink-0 w-9">g(x)=</span>
                      <input
                        type="text"
                        value={fnDefs.g}
                        onChange={(e) => setFnDefs((prev) => ({ ...prev, g: e.target.value }))}
                        placeholder="2*x + 3"
                        className="flex-1 min-w-0 bg-[#141923] border border-slate-800 focus:border-[#65d6c4] rounded-md px-2 py-1 text-xs text-slate-100 font-mono-num focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                {/* Keyboard Hint Footer Card */}
                <div className="p-3 shrink-0">
                  <div
                    className="rounded-xl border px-3 py-2.5 space-y-1"
                    style={{ background: '#141923', borderColor: '#242c3b' }}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <Keyboard className="w-3.5 h-3.5 text-[#7ba4ff]" />
                      <span>{isBn ? 'কীবোর্ড' : 'Keyboard'}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="font-bold text-slate-100">0-9 . + - * /</span>
                      <span className="text-slate-400">Type</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : tab === 'home' ||
          tab === 'equation' ||
          tab === 'table' ||
          tab === 'complex' ||
          tab === 'matrix' ||
          tab === 'vector' ||
          tab === 'ratio' ||
          tab === 'verify' ? (
          <CwAppsPanel
            app={tab}
            language={language}
            angleMode={angleMode}
            fnDefs={fnDefs}
            onUpdateFnDefs={setFnDefs}
            onSelectApp={(next) => {
              setTab(next);
              setPopover('none');
            }}
            evalSafe={(expr, xVar) =>
              evaluateSafeMathExpression(expr, angleMode, xVar, evalVarsMap, fnDefs)
            }
          />
        ) : tab === 'base' ? (
          <div className="p-5 space-y-3 text-slate-100">
            <p className="text-xs text-slate-400">
              {isBn
                ? 'HSC ICT অধ্যায় ৩-এর জন্য ডেসিমাল, বাইনারি, অক্টাল ও হেক্সাডেসিমাল তাৎক্ষণিক রূপান্তর:'
                : 'Instant Base-N converter (Decimal, Binary, Octal, Hexadecimal for ICT Chapter 3):'}
            </p>
            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-bold block mb-1 text-[#7ba4ff]">Decimal (Base 10)</label>
                <input
                  type="text"
                  value={decInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDecInput(v);
                    if (/^-?\d+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 10));
                  }}
                  className="w-full rounded-xl bg-[#141923] border border-[#2a3345] px-3 py-2 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-[#65d6c4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1 text-[#5ad8a6]">Binary (Base 2)</label>
                <input
                  type="text"
                  value={binInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBinInput(v);
                    if (/^-?[01]+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 2));
                  }}
                  className="w-full rounded-xl bg-[#141923] border border-[#2a3345] px-3 py-2 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-[#65d6c4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1 text-[#e8c98a]">Octal (Base 8)</label>
                <input
                  type="text"
                  value={octInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setOctInput(v);
                    if (/^-?[0-7]+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 8));
                  }}
                  className="w-full rounded-xl bg-[#141923] border border-[#2a3345] px-3 py-2 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-[#65d6c4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1 text-[#65d6c4]">Hexadecimal (Base 16)</label>
                <input
                  type="text"
                  value={hexInput}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase();
                    setHexInput(v);
                    if (/^-?[0-9A-F]+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 16));
                  }}
                  className="w-full rounded-xl bg-[#141923] border border-[#2a3345] px-3 py-2 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-[#65d6c4]"
                />
              </div>
            </div>
          </div>
        ) : tab === 'solver' ? (
          <div className="p-5 space-y-4 text-slate-100">
            <div className="p-3.5 rounded-xl border space-y-2 bg-[#12161f] border-[#252d3c]">
              <div className="text-xs font-bold text-[#e8c98a]">
                {isBn ? 'দ্বিঘাত সমীকরণ সমাধান (ax² + bx + c = 0)' : 'Quadratic Equation Solver (ax² + bx + c = 0)'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={quadA} onChange={(e) => setQuadA(e.target.value)} placeholder="a" className="rounded-lg bg-[#0c1017] border border-[#2a3345] px-2.5 py-1.5 text-xs font-mono-num text-slate-100" />
                <input type="number" value={quadB} onChange={(e) => setQuadB(e.target.value)} placeholder="b" className="rounded-lg bg-[#0c1017] border border-[#2a3345] px-2.5 py-1.5 text-xs font-mono-num text-slate-100" />
                <input type="number" value={quadC} onChange={(e) => setQuadC(e.target.value)} placeholder="c" className="rounded-lg bg-[#0c1017] border border-[#2a3345] px-2.5 py-1.5 text-xs font-mono-num text-slate-100" />
              </div>
              <div className="text-xs font-mono-num font-bold pt-1 text-[#5ad8a6]">
                {solveQuadratic()}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border space-y-2.5 bg-[#12161f] border-[#252d3c]">
              <div className="text-xs font-bold text-[#7ba4ff]">
                {isBn ? 'ক্যালকুলাস: d/dx ও নির্দিষ্ট সমাকল ∫ f(x) dx' : 'Calculus: Numerical d/dx & Definite Integral ∫'}
              </div>
              <input
                type="text"
                value={calcFx}
                onChange={(e) => setCalcFx(e.target.value)}
                placeholder="f(x) e.g. x^2 + 3*x or sin(x)"
                className="w-full rounded-lg bg-[#0c1017] border border-[#2a3345] px-3 py-1.5 text-xs font-mono-num text-slate-100"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg border space-y-1 bg-[#0c1017] border-[#232b3a]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">d/dx at x₀ =</span>
                    <input type="number" value={derivX0} onChange={(e) => setDerivX0(e.target.value)} className="w-16 rounded bg-[#141923] border border-[#2a3345] px-2 py-1 text-xs font-mono-num text-slate-100" />
                  </div>
                  <div className="font-mono-num font-bold text-[#e8c98a]">
                    f&apos;({derivX0}) ≈ {computeDerivative()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border space-y-1 bg-[#0c1017] border-[#232b3a]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold">∫ from</span>
                    <input type="number" value={integA} onChange={(e) => setIntegA(e.target.value)} className="w-14 rounded bg-[#141923] border border-[#2a3345] px-1.5 py-1 text-xs font-mono-num text-slate-100" />
                    <span>to</span>
                    <input type="number" value={integB} onChange={(e) => setIntegB(e.target.value)} className="w-14 rounded bg-[#141923] border border-[#2a3345] px-1.5 py-1 text-xs font-mono-num text-slate-100" />
                  </div>
                  <div className="font-mono-num font-bold text-[#5ad8a6]">
                    Area ≈ {computeIntegral()}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border space-y-2 bg-[#12161f] border-[#252d3c]">
              <div className="text-xs font-bold">
                {isBn ? 'পরিসংখ্যান (গড় ও পরিমিত ব্যবধান)' : 'Quick Statistics (Mean & SD)'}
              </div>
              <input
                type="text"
                value={statsInput}
                onChange={(e) => setStatsInput(e.target.value)}
                placeholder="Comma separated values: 82, 88, 91..."
                className="w-full rounded-lg bg-[#0c1017] border border-[#2a3345] px-3 py-1.5 text-xs font-mono-num text-slate-100"
              />
              {stats && (
                <div className="grid grid-cols-4 gap-2 text-[11px] font-mono-num pt-1">
                  <div>n: <strong>{stats.count}</strong></div>
                  <div>Σ: <strong>{stats.sum}</strong></div>
                  <div className="text-[#7ba4ff]">Mean: <strong>{stats.mean}</strong></div>
                  <div className="text-[#e8c98a]">σ: <strong>{stats.sd}</strong></div>
                </div>
              )}
            </div>
          </div>
        ) : tab === 'ai' ? (
          <div className="p-5 space-y-3 text-slate-100">
            <div className="flex items-center gap-2.5 p-3 rounded-xl border bg-[#121d24] border-[#65d6c4]/40">
              <Sparkles className="w-5 h-5 shrink-0 text-[#65d6c4]" />
              <div className="text-xs">
                <span className="font-bold block text-slate-100">
                  {isBn ? 'ZIHNORA এআই ম্যাথ ও ফিজিক্স সলভার' : 'ZIHNORA AI Math & Physics Solver'}
                </span>
                <span className="text-slate-400">
                  {isBn
                    ? 'যেকোনো গাণিতিক সমস্যা, সমীকরণ বা শব্দ সমস্যা লিখে ধাপভিত্তিক সমাধান পান।'
                    : 'Ask any math problem, calculus equation, or physics numerical.'}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <textarea
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder={
                  isBn
                    ? 'যেমন: x^2 - 5x + 6 = 0 সমাধান কর...'
                    : 'e.g., Solve integral of x*sin(x) dx or quadratic equation...'
                }
                rows={3}
                className="w-full rounded-xl bg-[#12161f] border border-[#2a3345] p-3 text-xs font-mono-num text-slate-100 resize-none focus:outline-none focus:border-[#65d6c4]"
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex flex-wrap gap-1">
                  {[
                    { lbl: isBn ? 'দ্বিঘাত সমীকরণ' : 'Quadratic', q: 'Solve x^2 - 7x + 12 = 0' },
                    { lbl: isBn ? 'যোগজীকরণ' : 'Integration', q: 'Find integral of x*e^x dx' },
                    { lbl: isBn ? 'ত্রিকোণমিতি' : 'Trigonometry', q: 'Prove sin^2(x) + cos^2(x) = 1' },
                  ].map((ex) => (
                    <button
                      key={ex.lbl}
                      type="button"
                      onClick={() => setAiQuery(ex.q)}
                      className="px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer bg-[#141923] border-[#262d3a] text-slate-300 hover:border-[#65d6c4]"
                    >
                      {ex.lbl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleAskAi()}
                  disabled={aiLoading || !aiQuery.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 bg-[#65d6c4] text-[#07161a]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {aiLoading ? (isBn ? 'সমাধান হচ্ছে...' : 'Solving...') : isBn ? 'এআই সমাধান' : 'Solve with AI'}
                  </span>
                </button>
              </div>
            </div>

            {aiResult && (
              <div className="p-3.5 rounded-xl border max-h-[260px] overflow-y-auto space-y-2 text-xs leading-relaxed font-mono-num bg-[#12161f] border-[#2a3345] text-slate-100">
                <div className="font-bold pb-1 border-b border-slate-800 text-[#e8c98a]">
                  {isBn ? 'ধাপভিত্তিক সমাধান:' : 'Step-by-Step Solution:'}
                </div>
                <div className="whitespace-pre-wrap">{aiResult}</div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 space-y-2 max-h-[440px] overflow-y-auto text-slate-100">
            {SCIENCE_CONSTANTS.map((c) => (
              <div
                key={c.symbol}
                className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs bg-[#12161f] border-[#262d3a]"
              >
                <div>
                  <div className="font-bold">
                    <span className="font-mono-num mr-1.5 text-[#e8c98a]">{c.symbol}</span>
                    {isBn ? c.nameBn : c.nameEn}
                  </div>
                  <div className="text-[11px] font-mono-num mt-0.5 text-[#7ba4ff]">
                    {c.value} {c.unit}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    insertAtCursor(c.value);
                    setTab('calculate');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] border border-slate-700 text-[11px] font-bold text-[#65d6c4] cursor-pointer shrink-0"
                >
                  {isBn ? 'ব্যবহার' : 'Use'}
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
};
