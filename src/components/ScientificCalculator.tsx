import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Atom,
  Binary,
  Calculator as CalcIcon,
  Check,
  Copy,
  History,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import type { Language } from '../types';

interface ScientificCalculatorProps {
  language: Language;
  isOpen: boolean;
  onClose: () => void;
}

interface CalcHistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
}

type CalcTab = 'sci' | 'base' | 'solver' | 'constants';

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
  | { type: 'paren'; value: '(' | ')' };

function tokenizeMath(expr: string, xVar?: number): Token[] {
  const s = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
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

    // Identifiers (functions / constants / x / mod)
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        id += s[i++];
      }
      const lower = id.toLowerCase();
      if (lower === 'pi') {
        tokens.push({ type: 'num', value: Math.PI });
      } else if (lower === 'e') {
        tokens.push({ type: 'num', value: Math.E });
      } else if (lower === 'mod') {
        tokens.push({ type: 'op', value: '%' });
      } else if (lower === 'x' && typeof xVar === 'number') {
        tokens.push({ type: 'num', value: xVar });
      } else {
        tokens.push({ type: 'ident', value: lower });
      }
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
        // Peek next non-space char to decide postfix percentage (x/100) vs binary modulo
        let j = i + 1;
        while (j < s.length && /\s/.test(s[j])) j++;
        const nextCh = s[j];
        const prevIsVal =
          prev &&
          (prev.type === 'num' ||
            (prev.type === 'paren' && prev.value === ')') ||
            (prev.type === 'op' && (prev.value === '!' || prev.value === 'pct')));
        const nextStartsVal = nextCh && (/[0-9.a-zA-Z_(π]/.test(nextCh));
        if (prevIsVal && !nextStartsVal) {
          tokens.push({ type: 'op', value: 'pct' });
          i++;
          continue;
        }
      }

      // Handle unary + / -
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

  // Insert implicit multiplication (e.g., 2pi, 2(x), (2)(3), 3sin(x))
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

export function evaluateSafeMathExpression(
  expr: string,
  angleMode: 'DEG' | 'RAD' = 'RAD',
  xVar?: number
): number {
  const tokens = tokenizeMath(expr, xVar);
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
    } else if (tok.type === 'paren') {
      if (tok.value === '(') {
        ops.push(tok);
      } else {
        while (ops.length > 0 && !(ops[ops.length - 1].type === 'paren' && ops[ops.length - 1].value === '(')) {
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

  const degToRad = (v: number) => (angleMode === 'DEG' ? (v * Math.PI) / 180 : v);
  const radToDeg = (v: number) => (angleMode === 'DEG' ? (v * 180) / Math.PI : v);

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
  const [tab, setTab] = useState<CalcTab>('sci');
  const [calcMode, setCalcMode] = useState<'standard' | 'sci'>('sci');
  const [exprInput, setExprInput] = useState('');
  const [display, setDisplay] = useState('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG');
  const [memory, setMemory] = useState<number>(0);
  const [hasMemory, setHasMemory] = useState(false);
  const [lastAns, setLastAns] = useState<string>('0');
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSecond, setIsSecond] = useState(false);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);

  const [history, setHistory] = useState<CalcHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem('zihnora_calc_history');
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
        .slice(0, 30);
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

  useEffect(() => {
    try {
      localStorage.setItem('zihnora_calc_history', JSON.stringify(history.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [history]);

  const mapEvalError = (err: unknown): string => {
    const code = err instanceof Error ? err.message : '';
    if (code === 'DIV_ZERO') {
      return isBn ? '০ দিয়ে ভাগ করা যায় না' : 'Cannot divide by zero';
    }
    if (code === 'DOMAIN_ERROR') {
      return isBn ? 'গাণিতিক ডোমেইন ত্রুটি' : 'Math domain error';
    }
    return isBn ? 'ভুল গাণিতিক প্রকাশ' : 'Invalid syntax';
  };

  const appendToken = (tok: string) => {
    setErrorMsg(null);
    setExprInput((prev) => (prev === 'Error' ? tok : prev + tok));
  };

  const handleClearAll = () => {
    setExprInput('');
    setDisplay('0');
    setErrorMsg(null);
    setHistoryCursor(-1);
  };

  const handleToggleSign = () => {
    setErrorMsg(null);
    const cur = exprInput.trim();
    if (!cur) {
      if (display !== '0' && display !== 'Error') {
        const flipped = display.startsWith('-') ? display.slice(1) : `-${display}`;
        setExprInput(flipped);
        setDisplay(flipped);
      } else {
        setExprInput('-');
      }
      return;
    }
    if (cur.startsWith('-(') && cur.endsWith(')')) {
      setExprInput(cur.slice(2, -1));
    } else if (/^-?[0-9.]+$/.test(cur)) {
      setExprInput(cur.startsWith('-') ? cur.slice(1) : `-${cur}`);
    } else {
      setExprInput(`-(${cur})`);
    }
  };

  const handleCompute = () => {
    const source = exprInput.trim() || display;
    if (!source || source === 'Error') return;
    try {
      const val = evaluateSafeMathExpression(source, angleMode);
      const formatted = formatNumResult(val);
      if (formatted === 'Error') {
        setErrorMsg(isBn ? 'অবৈধ ফলাফল' : 'Invalid result');
        setDisplay('Error');
        return;
      }
      setErrorMsg(null);
      setHistory((prev) => [
        { id: `calc-${Date.now()}`, expression: source, result: formatted, timestamp: Date.now() },
        ...prev.slice(0, 29),
      ]);
      setDisplay(formatted);
      setLastAns(formatted);
      setExprInput(formatted);
    } catch (err) {
      setErrorMsg(mapEvalError(err));
      setDisplay('Error');
    }
  };

  const applyImmediateFn = (fnName: string) => {
    const source = exprInput.trim() || display;
    if (!source || source === 'Error') return;
    const wrapped = `${fnName}(${source})`;
    try {
      const val = evaluateSafeMathExpression(wrapped, angleMode);
      const formatted = formatNumResult(val);
      if (formatted === 'Error') {
        setErrorMsg(isBn ? 'গাণিতিক ডোমেইন ত্রুটি' : 'Math domain error');
        setDisplay('Error');
        return;
      }
      setErrorMsg(null);
      setHistory((prev) => [
        { id: `calc-${Date.now()}`, expression: wrapped, result: formatted, timestamp: Date.now() },
        ...prev.slice(0, 29),
      ]);
      setDisplay(formatted);
      setLastAns(formatted);
      setExprInput(formatted);
    } catch (err) {
      setErrorMsg(mapEvalError(err));
      setDisplay('Error');
    }
  };

  const handleMemoryAdd = (sign: 1 | -1) => {
    let val = Number(display);
    if ((!Number.isFinite(val) || display === 'Error') && exprInput.trim()) {
      try {
        val = evaluateSafeMathExpression(exprInput.trim(), angleMode);
      } catch {
        return;
      }
    }
    if (!Number.isFinite(val)) return;
    setMemory((m) => m + sign * val);
    setHasMemory(true);
  };

  // Keyboard shortcuts when calculator tab is active (stable listener via refs)
  const keyStateRef = React.useRef({
    history,
    historyCursor,
    appendToken,
    handleCompute,
    handleClearAll,
    onClose,
  });
  keyStateRef.current = {
    history,
    historyCursor,
    appendToken,
    handleCompute,
    handleClearAll,
    onClose,
  };

  useEffect(() => {
    if (!isOpen || tab !== 'sci') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const st = keyStateRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        st.onClose();
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'));
      if (e.key === 'ArrowUp' && st.history.length > 0) {
        e.preventDefault();
        const nextIdx = Math.min(st.history.length - 1, st.historyCursor + 1);
        setHistoryCursor(nextIdx);
        setExprInput(st.history[nextIdx].expression);
        setErrorMsg(null);
        return;
      }
      if (e.key === 'ArrowDown' && st.history.length > 0) {
        e.preventDefault();
        if (st.historyCursor <= 0) {
          setHistoryCursor(-1);
          setExprInput('');
        } else {
          const nextIdx = st.historyCursor - 1;
          setHistoryCursor(nextIdx);
          setExprInput(st.history[nextIdx].expression);
        }
        setErrorMsg(null);
        return;
      }
      if (inInput) return;
      if ((e.key >= '0' && e.key <= '9') || '+-*/().^%!'.includes(e.key)) {
        st.appendToken(e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        st.handleCompute();
      } else if (e.key === 'Backspace') {
        setErrorMsg(null);
        setExprInput((p) => p.slice(0, -1));
      } else if (e.key === 'Delete') {
        e.preventDefault();
        st.handleClearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, tab]);

  // Base converter sync (safe integer range check)
  const syncFromInt = (n: number | null) => {
    if (n === null || !Number.isFinite(n) || !Number.isSafeInteger(n)) return;
    setDecInput(String(n));
    setBinInput(n < 0 ? `-${Math.abs(n).toString(2)}` : n.toString(2));
    setOctInput(n < 0 ? `-${Math.abs(n).toString(8)}` : n.toString(8));
    setHexInput(n < 0 ? `-${Math.abs(n).toString(16).toUpperCase()}` : n.toString(16).toUpperCase());
  };

  // Quadratic solver output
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

  // Numerical Derivative & Definite Integral
  const computeDerivative = () => {
    try {
      if (!derivX0.trim()) return 'Invalid x₀';
      const x0 = Number(derivX0);
      if (!Number.isFinite(x0)) return 'Invalid x₀';
      const h = 1e-5;
      const fPlus = evaluateSafeMathExpression(calcFx, 'RAD', x0 + h);
      const fMinus = evaluateSafeMathExpression(calcFx, 'RAD', x0 - h);
      return formatNumResult((fPlus - fMinus) / (2 * h));
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      return code === 'DIV_ZERO' || code === 'DOMAIN_ERROR' ? 'Undefined / Domain Error' : 'Syntax Error';
    }
  };

  const computeIntegral = () => {
    try {
      if (!integA.trim() || !integB.trim()) return 'Invalid limits';
      const a = Number(integA);
      const b = Number(integB);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return 'Invalid limits';
      const n = 200; // Simpson's rule even steps
      const h = (b - a) / n;
      let sum = evaluateSafeMathExpression(calcFx, 'RAD', a) + evaluateSafeMathExpression(calcFx, 'RAD', b);
      for (let i = 1; i < n; i++) {
        const coeff = i % 2 === 0 ? 2 : 4;
        sum += coeff * evaluateSafeMathExpression(calcFx, 'RAD', a + i * h);
      }
      return formatNumResult((h / 3) * sum);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      return code === 'DIV_ZERO' || code === 'DOMAIN_ERROR' ? 'Undefined / Domain Error' : 'Syntax Error';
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
    return { count: nums.length, sum: formatNumResult(sum), mean: formatNumResult(mean), sd: formatNumResult(sd) };
  };

  if (!isOpen) return null;
  const stats = computeStats();

  return (
    <div className="no-print fixed inset-0 z-[180] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="fm-card w-full max-w-[580px] max-h-[92vh] overflow-y-auto flex flex-col border shadow-2xl"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}>
              <CalcIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold leading-tight">
                {isBn ? 'ZIHNORA স্মার্ট ক্যালকুলেটর' : 'ZIHNORA Smart Calculator'}
              </h3>
              <p className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'স্ট্যান্ডার্ড · সায়েন্টিফিক · বেস-N · ক্যালকুলাস' : 'Standard · Scientific · Base-N · Solver'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="p-2 rounded-lg text-xs cursor-pointer transition-colors hover:bg-[var(--fm-surface-2)]"
              style={{ color: showHistory ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
              title={isBn ? 'হিস্ট্রি' : 'History'}
              aria-label="Calculator History"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg cursor-pointer transition-colors hover:bg-[var(--fm-surface-2)]"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-4 pt-3 pb-2">
          {(
            [
              { id: 'sci' as const, label: isBn ? 'ক্যালকুলেটর' : 'Calculator', icon: <CalcIcon className="w-3.5 h-3.5" /> },
              { id: 'base' as const, label: isBn ? 'বেস-N (ICT)' : 'Base-N', icon: <Binary className="w-3.5 h-3.5" /> },
              { id: 'solver' as const, label: isBn ? 'সলভার/ক্যালকুলাস' : 'Solver / ∫', icon: <Sigma className="w-3.5 h-3.5" /> },
              { id: 'constants' as const, label: isBn ? 'ধ্রুবক' : 'Constants', icon: <Atom className="w-3.5 h-3.5" /> },
            ]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setShowHistory(false);
              }}
              className="py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              style={{
                background: tab === t.id ? 'var(--fm-accent-soft)' : 'var(--fm-input)',
                borderColor: tab === t.id ? 'var(--fm-accent)' : 'var(--fm-line)',
                color: tab === t.id ? 'var(--fm-accent)' : 'var(--fm-muted)',
              }}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>

        {showHistory ? (
          <div className="p-4 max-h-[400px] overflow-y-auto space-y-2">
            <div className="flex items-center justify-between text-xs font-bold pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
              <span>{isBn ? 'পূর্ববর্তী হিসাব' : 'Calculation History'}</span>
              <button type="button" onClick={() => setHistory([])} className="text-[11px] cursor-pointer hover:underline" style={{ color: 'var(--fm-red)' }}>
                {isBn ? 'সব মুছুন' : 'Clear'}
              </button>
            </div>
            {history.length === 0 ? (
              <div className="text-center py-8 text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনো কোনো হিসাব নেই।' : 'No past calculations yet.'}
              </div>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  className="w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors hover:border-[var(--fm-accent)]"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <button
                    type="button"
                    onClick={() => setHistory((prev) => prev.filter((item) => item.id !== h.id))}
                    className="p-1.5 rounded-lg cursor-pointer shrink-0 hover:opacity-80"
                    style={{ color: 'var(--fm-muted)' }}
                    title={isBn ? 'হিস্ট্রি থেকে মুছুন' : 'Delete entry'}
                    aria-label="Delete calculation entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExprInput(h.expression);
                      setDisplay(h.result);
                      setErrorMsg(null);
                      setShowHistory(false);
                      setTab('sci');
                    }}
                    className="flex-1 text-right cursor-pointer min-w-0"
                  >
                    <div className="text-[11px] font-mono-num truncate" style={{ color: 'var(--fm-muted)' }}>{h.expression}</div>
                    <div className="text-sm font-extrabold font-mono-num" style={{ color: 'var(--fm-accent)' }}>= {h.result}</div>
                  </button>
                </div>
              ))
            )}
          </div>
        ) : tab === 'sci' ? (
          <div className="p-4 space-y-3">
            {/* Standard vs Scientific Segmented Switcher */}
            <div className="flex items-center justify-between gap-2">
              <div
                className="inline-flex p-1 rounded-xl border"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <button
                  type="button"
                  onClick={() => setCalcMode('standard')}
                  className="px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                  style={{
                    background: calcMode === 'standard' ? 'var(--fm-accent)' : 'transparent',
                    color: calcMode === 'standard' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                  }}
                >
                  {isBn ? 'স্ট্যান্ডার্ড' : 'Standard'}
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('sci')}
                  className="px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                  style={{
                    background: calcMode === 'sci' ? 'var(--fm-accent)' : 'transparent',
                    color: calcMode === 'sci' ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                  }}
                >
                  {isBn ? 'সায়েন্টিফিক' : 'Scientific'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-mono-num">
                {calcMode === 'sci' && (
                  <button
                    type="button"
                    onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                    className="px-2.5 py-1 rounded-lg border text-[10px] font-extrabold cursor-pointer transition-colors"
                    style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)', borderColor: 'var(--fm-line)' }}
                  >
                    {angleMode}
                  </button>
                )}
                {hasMemory && (
                  <span className="px-2.5 py-1 rounded-lg border text-[10px] font-bold" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>
                    M = {formatNumResult(memory)}
                  </span>
                )}
              </div>
            </div>

            {/* Expression & Output Display */}
            <div
              className="p-4 rounded-2xl border space-y-2"
              style={{
                background: 'var(--fm-input)',
                borderColor: errorMsg ? 'var(--fm-red)' : 'var(--fm-line)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold truncate" style={{ color: errorMsg ? 'var(--fm-red)' : 'var(--fm-muted)' }}>
                  {errorMsg
                    ? errorMsg
                    : calcMode === 'standard'
                      ? isBn ? 'স্ট্যান্ডার্ড ক্যালকুলেশন' : 'Standard Calculation'
                      : isBn ? `সায়েন্টিফিক · ${angleMode}` : `Scientific · ${angleMode}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (display && display !== 'Error') {
                      navigator.clipboard?.writeText(display).catch(() => {});
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    }
                  }}
                  className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  style={{ color: copied ? 'var(--fm-green)' : 'var(--fm-muted)' }}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (isBn ? 'কপিড' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                </button>
              </div>
              <input
                type="text"
                value={exprInput}
                onChange={(e) => {
                  setErrorMsg(null);
                  setExprInput(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCompute();
                  }
                }}
                placeholder={
                  calcMode === 'standard'
                    ? isBn ? 'হিসাব লিখুন যেমন: 125 × 8 + 15%...' : 'Type e.g. 125 × 8 + 15%...'
                    : isBn ? 'সমীকরণ লিখুন (যেমন: sin(30) + sqrt(16))...' : 'Type expression e.g. sin(30) + 2*(5^2)...'
                }
                className="w-full bg-transparent text-xs sm:text-sm font-mono-num focus:outline-none text-right"
                style={{ color: 'var(--fm-muted)' }}
              />
              <div
                className="text-3xl sm:text-4xl font-extrabold font-mono-num text-right truncate leading-none pt-0.5"
                style={{ color: display === 'Error' ? 'var(--fm-red)' : 'var(--fm-text)' }}
              >
                {display}
              </div>
            </div>

            {calcMode === 'standard' ? (
              /* Dedicated Ergonomic 4-Column Standard Calculator Grid */
              <div className="space-y-2 select-none font-mono-num text-sm font-bold">
                <div className="grid grid-cols-4 gap-2 text-xs">
                  <button type="button" onClick={() => { setMemory(0); setHasMemory(false); }} className="py-2 rounded-xl border cursor-pointer transition-colors hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>MC</button>
                  <button type="button" onClick={() => { if (hasMemory) appendToken(formatNumResult(memory)); }} className="py-2 rounded-xl border cursor-pointer transition-colors hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: hasMemory ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}>MR</button>
                  <button type="button" onClick={() => handleMemoryAdd(1)} className="py-2 rounded-xl border cursor-pointer transition-colors hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>M+</button>
                  <button type="button" onClick={() => handleMemoryAdd(-1)} className="py-2 rounded-xl border cursor-pointer transition-colors hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>M−</button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={handleClearAll} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95" style={{ background: 'rgba(248, 129, 142, 0.14)', borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }}>AC</button>
                  <button type="button" onClick={() => { setErrorMsg(null); setExprInput((p) => p.slice(0, -1)); }} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>⌫</button>
                  <button type="button" onClick={() => appendToken('%')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>%</button>
                  <button type="button" onClick={() => appendToken('÷')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 text-base" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>÷</button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => appendToken('7')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>7</button>
                  <button type="button" onClick={() => appendToken('8')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>8</button>
                  <button type="button" onClick={() => appendToken('9')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>9</button>
                  <button type="button" onClick={() => appendToken('×')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 text-base" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>×</button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => appendToken('4')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>4</button>
                  <button type="button" onClick={() => appendToken('5')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>5</button>
                  <button type="button" onClick={() => appendToken('6')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>6</button>
                  <button type="button" onClick={() => appendToken('-')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 text-base" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>−</button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => appendToken('1')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>1</button>
                  <button type="button" onClick={() => appendToken('2')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>2</button>
                  <button type="button" onClick={() => appendToken('3')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>3</button>
                  <button type="button" onClick={() => appendToken('+')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 text-base" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>+</button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={handleToggleSign} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>+/−</button>
                  <button type="button" onClick={() => appendToken('0')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>0</button>
                  <button type="button" onClick={() => appendToken('.')} className="py-3 rounded-xl border cursor-pointer transition-transform active:scale-95 hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>.</button>
                  <button type="button" onClick={handleCompute} className="fm-btn-primary py-3 rounded-xl cursor-pointer text-base">=</button>
                </div>
              </div>
            ) : (
              /* Upgraded Full 6-Column Scientific Keypad Grid */
              <div className="space-y-1.5 select-none font-mono-num text-xs font-bold">
                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => setIsSecond((v) => !v)} className="py-2 rounded-xl border cursor-pointer" style={{ background: isSecond ? 'var(--fm-gold)' : 'var(--fm-input)', color: isSecond ? '#08101c' : 'var(--fm-gold)', borderColor: 'var(--fm-line)' }}>2nd</button>
                  <button type="button" onClick={() => { setMemory(0); setHasMemory(false); }} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>MC</button>
                  <button type="button" onClick={() => { if (hasMemory) appendToken(formatNumResult(memory)); }} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: hasMemory ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}>MR</button>
                  <button type="button" onClick={() => handleMemoryAdd(1)} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>M+</button>
                  <button type="button" onClick={() => handleMemoryAdd(-1)} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>M−</button>
                  <button type="button" onClick={handleClearAll} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'rgba(248, 129, 142, 0.14)', borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }}>AC</button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => appendToken(isSecond ? 'asin(' : 'sin(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>{isSecond ? 'sin⁻¹' : 'sin'}</button>
                  <button type="button" onClick={() => appendToken(isSecond ? 'acos(' : 'cos(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>{isSecond ? 'cos⁻¹' : 'cos'}</button>
                  <button type="button" onClick={() => appendToken(isSecond ? 'atan(' : 'tan(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>{isSecond ? 'tan⁻¹' : 'tan'}</button>
                  <button type="button" onClick={() => appendToken('(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>(</button>
                  <button type="button" onClick={() => appendToken(')')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>)</button>
                  <button type="button" onClick={() => { setErrorMsg(null); setExprInput((p) => p.slice(0, -1)); }} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>⌫</button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => appendToken(isSecond ? 'cbrt(' : 'sqrt(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>{isSecond ? '∛x' : '√x'}</button>
                  <button type="button" onClick={() => appendToken('7')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>7</button>
                  <button type="button" onClick={() => appendToken('8')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>8</button>
                  <button type="button" onClick={() => appendToken('9')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>9</button>
                  <button type="button" onClick={() => appendToken('^')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>xʸ</button>
                  <button type="button" onClick={() => appendToken('÷')} className="py-2 rounded-xl border cursor-pointer text-sm" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>÷</button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => appendToken('log(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>log</button>
                  <button type="button" onClick={() => appendToken('4')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>4</button>
                  <button type="button" onClick={() => appendToken('5')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>5</button>
                  <button type="button" onClick={() => appendToken('6')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>6</button>
                  <button type="button" onClick={() => appendToken('ln(')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>ln</button>
                  <button type="button" onClick={() => appendToken('×')} className="py-2 rounded-xl border cursor-pointer text-sm" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>×</button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => appendToken('!')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>n!</button>
                  <button type="button" onClick={() => appendToken('1')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>1</button>
                  <button type="button" onClick={() => appendToken('2')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>2</button>
                  <button type="button" onClick={() => appendToken('3')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>3</button>
                  <button type="button" onClick={() => applyImmediateFn('sqr')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>x²</button>
                  <button type="button" onClick={() => appendToken('-')} className="py-2 rounded-xl border cursor-pointer text-sm" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>−</button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => appendToken('π')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>π</button>
                  <button type="button" onClick={() => appendToken('e')} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>e</button>
                  <button type="button" onClick={() => appendToken('0')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>0</button>
                  <button type="button" onClick={() => appendToken('.')} className="py-2.5 rounded-xl border cursor-pointer text-sm hover:border-[var(--fm-accent)]" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>.</button>
                  <button type="button" onClick={handleToggleSign} className="py-2 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>+/−</button>
                  <button type="button" onClick={() => appendToken('+')} className="py-2 rounded-xl border cursor-pointer text-sm" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>+</button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  <button type="button" onClick={() => appendToken('%')} className="py-2.5 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>%</button>
                  <button type="button" onClick={() => appendToken(' mod ')} className="py-2.5 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>mod</button>
                  <button type="button" onClick={() => { if (lastAns && lastAns !== 'Error') appendToken(lastAns); }} className="py-2.5 rounded-xl border cursor-pointer" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}>ANS</button>
                  <button type="button" onClick={handleCompute} className="col-span-3 fm-btn-primary py-2.5 rounded-xl cursor-pointer text-base">=</button>
                </div>
              </div>
            )}
            <div className="hidden sm:flex items-center justify-between text-[10px] pt-1 px-0.5" style={{ color: 'var(--fm-muted)' }}>
              <span>{isBn ? 'কীবোর্ড: 0–9 + − × ÷ · Enter: হিসাব · Del: AC' : 'Keyboard: 0–9 + − * / · Enter: = · Del: Clear'}</span>
              <span>{isBn ? '↑/↓: হিস্ট্রি · Esc: বন্ধ' : '↑/↓: History · Esc: Close'}</span>
            </div>
          </div>
        ) : tab === 'base' ? (
          <div className="p-4 space-y-3">
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'HSC ICT অধ্যায় ৩-এর জন্য ডেসিমাল, বাইনারি, অক্টাল ও হেক্সাডেসিমাল তাৎক্ষণিক রূপান্তর:'
                : 'Instant Base-N converter (Decimal, Binary, Octal, Hexadecimal for ICT Chapter 3):'}
            </p>
            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--fm-cyan)' }}>Decimal (Base 10)</label>
                <input
                  type="text"
                  value={decInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDecInput(v);
                    if (/^-?\d+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 10));
                  }}
                  className="fm-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--fm-green)' }}>Binary (Base 2)</label>
                <input
                  type="text"
                  value={binInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBinInput(v);
                    if (/^-?[01]+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 2));
                  }}
                  className="fm-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--fm-gold)' }}>Octal (Base 8)</label>
                <input
                  type="text"
                  value={octInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setOctInput(v);
                    if (/^-?[0-7]+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 8));
                  }}
                  className="fm-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--fm-accent)' }}>Hexadecimal (Base 16)</label>
                <input
                  type="text"
                  value={hexInput}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase();
                    setHexInput(v);
                    if (/^-?[0-9A-F]+$/.test(v.trim())) syncFromInt(parseInt(v.trim(), 16));
                  }}
                  className="fm-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
            </div>
          </div>
        ) : tab === 'solver' ? (
          <div className="p-4 space-y-4">
            {/* Quadratic Solver */}
            <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                {isBn ? 'দ্বিঘাত সমীকরণ সমাধান (ax² + bx + c = 0)' : 'Quadratic Equation Solver (ax² + bx + c = 0)'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={quadA} onChange={(e) => setQuadA(e.target.value)} placeholder="a" className="fm-input px-2.5 py-1.5 text-xs font-mono-num" />
                <input type="number" value={quadB} onChange={(e) => setQuadB(e.target.value)} placeholder="b" className="fm-input px-2.5 py-1.5 text-xs font-mono-num" />
                <input type="number" value={quadC} onChange={(e) => setQuadC(e.target.value)} placeholder="c" className="fm-input px-2.5 py-1.5 text-xs font-mono-num" />
              </div>
              <div className="text-xs font-mono-num font-bold pt-1" style={{ color: 'var(--fm-green)' }}>
                {solveQuadratic()}
              </div>
            </div>

            {/* Derivative & Definite Integral */}
            <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="text-xs font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
                {isBn ? 'ক্যালকুলাস: d/dx ও নির্দিষ্ট সমাকল ∫ f(x) dx' : 'Calculus: Numerical d/dx & Definite Integral ∫'}
              </div>
              <input
                type="text"
                value={calcFx}
                onChange={(e) => setCalcFx(e.target.value)}
                placeholder="f(x) e.g. x^2 + 3*x or sin(x)"
                className="fm-input w-full px-3 py-1.5 text-xs font-mono-num"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg border space-y-1" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">d/dx at x₀ =</span>
                    <input type="number" value={derivX0} onChange={(e) => setDerivX0(e.target.value)} className="fm-input w-16 px-2 py-1 text-xs font-mono-num" />
                  </div>
                  <div className="font-mono-num font-extrabold" style={{ color: 'var(--fm-gold)' }}>
                    f&apos;({derivX0}) ≈ {computeDerivative()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border space-y-1" style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold">∫ from</span>
                    <input type="number" value={integA} onChange={(e) => setIntegA(e.target.value)} className="fm-input w-14 px-1.5 py-1 text-xs font-mono-num" />
                    <span>to</span>
                    <input type="number" value={integB} onChange={(e) => setIntegB(e.target.value)} className="fm-input w-14 px-1.5 py-1 text-xs font-mono-num" />
                  </div>
                  <div className="font-mono-num font-extrabold" style={{ color: 'var(--fm-green)' }}>
                    Area ≈ {computeIntegral()}
                  </div>
                </div>
              </div>
            </div>

            {/* Statistics */}
            <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
              <div className="text-xs font-extrabold">
                {isBn ? 'পরিসংখ্যান (গড় ও পরিমিত ব্যবধান)' : 'Quick Statistics (Mean & SD)'}
              </div>
              <input
                type="text"
                value={statsInput}
                onChange={(e) => setStatsInput(e.target.value)}
                placeholder="Comma separated values: 82, 88, 91..."
                className="fm-input w-full px-3 py-1.5 text-xs font-mono-num"
              />
              {stats && (
                <div className="grid grid-cols-4 gap-2 text-[11px] font-mono-num pt-1">
                  <div>n: <strong>{stats.count}</strong></div>
                  <div>Σ: <strong>{stats.sum}</strong></div>
                  <div style={{ color: 'var(--fm-cyan)' }}>Mean: <strong>{stats.mean}</strong></div>
                  <div style={{ color: 'var(--fm-gold)' }}>σ: <strong>{stats.sd}</strong></div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-2 max-h-[420px] overflow-y-auto">
            {SCIENCE_CONSTANTS.map((c) => (
              <div
                key={c.symbol}
                className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                <div>
                  <div className="font-bold">
                    <span className="font-mono-num mr-1.5" style={{ color: 'var(--fm-gold)' }}>{c.symbol}</span>
                    {isBn ? c.nameBn : c.nameEn}
                  </div>
                  <div className="text-[11px] font-mono-num mt-0.5" style={{ color: 'var(--fm-cyan)' }}>
                    {c.value} {c.unit}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    appendToken(c.value);
                    setTab('sci');
                  }}
                  className="fm-btn-secondary px-2.5 py-1 text-[11px] font-bold cursor-pointer shrink-0"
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
