import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calculator as CalcIcon,
  Copy,
  Check,
  History,
  RotateCcw,
  X,
  Minimize2,
  Sparkles,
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

export const ScientificCalculator: React.FC<ScientificCalculatorProps> = ({
  language,
  isOpen,
  onClose,
}) => {
  const isBn = language === 'bn';
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG');
  const [memory, setMemory] = useState<number>(0);
  const [hasMemory, setHasMemory] = useState(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem('zihnora_calc_history');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSecond, setIsSecond] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('zihnora_calc_history', JSON.stringify(history.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [history]);

  const factorial = (n: number): number => {
    if (n < 0 || !Number.isInteger(n)) return NaN;
    if (n > 170) return Infinity;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  };

  const evaluateMath = (expr: string): number => {
    let sanitized = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, `${Math.PI}`)
      .replace(/e(?![a-z])/g, `${Math.E}`)
      .replace(/\^/g, '**');

    // Handle Factorials: e.g. 5! -> factorial(5)
    sanitized = sanitized.replace(/(\d+(\.\d+)?)!/g, (_, num) => `${factorial(Number(num))}`);

    // Custom scope for mathematical functions
    const degToRad = (val: number) => (angleMode === 'DEG' ? (val * Math.PI) / 180 : val);
    const radToDeg = (val: number) => (angleMode === 'DEG' ? (val * 180) / Math.PI : val);

    const scope: Record<string, unknown> = {
      sin: (x: number) => Math.sin(degToRad(x)),
      cos: (x: number) => Math.cos(degToRad(x)),
      tan: (x: number) => Math.tan(degToRad(x)),
      asin: (x: number) => radToDeg(Math.asin(x)),
      acos: (x: number) => radToDeg(Math.acos(x)),
      atan: (x: number) => radToDeg(Math.atan(x)),
      sinh: Math.sinh,
      cosh: Math.cosh,
      tanh: Math.tanh,
      log: Math.log10,
      ln: Math.log,
      sqrt: Math.sqrt,
      cbrt: Math.cbrt,
      abs: Math.abs,
      fact: factorial,
      PI: Math.PI,
      E: Math.E,
    };

    // Safe parser using Function with restricted scope
    const keys = Object.keys(scope);
    const values = Object.values(scope);
    const fn = new Function(...keys, `"use strict"; return (${sanitized});`);
    const val = fn(...values);
    if (typeof val !== 'number' || Number.isNaN(val)) throw new Error('Invalid calculation');
    return val;
  };

  const handleCompute = () => {
    if (!expression && display === '0') return;
    const fullExpr = expression ? `${expression} ${display}` : display;
    try {
      const resVal = evaluateMath(fullExpr);
      // Clean display representation
      const formatted = Number.isInteger(resVal)
        ? String(resVal)
        : Number(resVal.toFixed(9)).toString();

      const newItem: CalcHistoryItem = {
        id: `calc-${Date.now()}`,
        expression: fullExpr,
        result: formatted,
        timestamp: Date.now(),
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 29)]);
      setDisplay(formatted);
      setExpression('');
    } catch {
      setDisplay('Error');
      setExpression('');
    }
  };

  const inputDigit = (digit: string) => {
    if (display === '0' || display === 'Error') {
      setDisplay(digit);
    } else {
      setDisplay((prev) => prev + digit);
    }
  };

  const inputOperator = (op: string) => {
    if (display === 'Error') return;
    if (expression && display === '') {
      setExpression((prev) => prev.slice(0, -1) + op);
      return;
    }
    setExpression((prev) => (prev ? `${prev} ${display} ${op}` : `${display} ${op}`));
    setDisplay('0');
  };

  const clearAll = () => {
    setDisplay('0');
    setExpression('');
  };

  const backspace = () => {
    if (display === 'Error') {
      setDisplay('0');
      return;
    }
    if (display.length > 1) {
      setDisplay((prev) => prev.slice(0, -1));
    } else {
      setDisplay('0');
    }
  };

  const applySingleFunction = (func: (n: number) => number, funcName: string) => {
    try {
      const num = Number(display);
      if (Number.isNaN(num)) return;
      const res = func(num);
      const formatted = Number.isInteger(res) ? String(res) : Number(res.toFixed(9)).toString();
      setHistory((prev) => [
        {
          id: `calc-${Date.now()}`,
          expression: `${funcName}(${num})`,
          result: formatted,
          timestamp: Date.now(),
        },
        ...prev,
      ]);
      setDisplay(formatted);
    } catch {
      setDisplay('Error');
    }
  };

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        inputDigit(e.key);
      } else if (e.key === '.') {
        if (!display.includes('.')) setDisplay((prev) => prev + '.');
      } else if (e.key === '+' || e.key === '-') {
        inputOperator(e.key);
      } else if (e.key === '*') {
        inputOperator('×');
      } else if (e.key === '/') {
        inputOperator('÷');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleCompute();
      } else if (e.key === 'Backspace') {
        backspace();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, display, expression, angleMode]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(display);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!isOpen) return null;

  return (
    <div className="no-print fixed inset-0 z-[180] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="fm-card w-full max-w-[520px] overflow-hidden flex flex-col border shadow-2xl"
        style={{
          background: 'linear-gradient(160deg, #101a2f, #0a1120 70%)',
          borderColor: 'rgba(232, 201, 138, 0.35)',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.6), 0 0 24px rgba(232, 201, 138, 0.15)',
        }}
      >
        {/* Top Header */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--fm-line)' }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-gold)' }}
            >
              <CalcIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold flex items-center gap-1.5">
                <span>{isBn ? 'ZIHNORA বৈজ্ঞানিক ক্যালকুলেটর' : 'Scientific Calculator'}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded font-mono-num bg-white/10" style={{ color: 'var(--fm-cyan)' }}>
                  PRO
                </span>
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="p-1.5 rounded-lg text-xs font-semibold hover:bg-white/10 transition-colors"
              style={{ color: showHistory ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
              title={isBn ? 'হিস্ট্রি দেখুন' : 'History'}
            >
              <History className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Display Screen */}
        <div className="p-4 bg-black/40 border-b relative" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex items-center justify-between text-[11px] mb-1 font-mono-num" style={{ color: 'var(--fm-muted)' }}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                className="px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer hover:border-amber-400"
                style={{
                  background: 'rgba(232, 201, 138, 0.15)',
                  color: 'var(--fm-gold)',
                  borderColor: 'rgba(232, 201, 138, 0.4)',
                }}
              >
                {angleMode}
              </button>
              {hasMemory && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-900/50 text-cyan-300">
                  M: {memory}
                </span>
              )}
            </div>
            <div className="truncate max-w-[260px] text-right font-mono">
              {expression || ' '}
            </div>
          </div>

          <div className="flex items-end justify-between gap-2">
            <button
              type="button"
              onClick={copyToClipboard}
              className="p-1 rounded hover:bg-white/10 text-xs text-muted-foreground flex items-center gap-1 cursor-pointer"
              title="Copy result"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            </button>
            <div className="text-3xl font-extrabold font-mono-num tracking-tight truncate text-right text-white">
              {display}
            </div>
          </div>
        </div>

        {/* Optional History Drawer */}
        {showHistory ? (
          <div className="p-4 max-h-[360px] overflow-y-auto space-y-2">
            <div className="flex items-center justify-between text-xs font-bold pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
              <span>{isBn ? 'পূর্ববর্তী হিসাবসমূহ' : 'Calculation History'}</span>
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-[11px] text-rose-400 hover:underline"
              >
                {isBn ? 'সব মুছুন' : 'Clear All'}
              </button>
            </div>
            {history.length === 0 ? (
              <div className="text-center py-8 text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কোনো হিসাব পাওয়া যায়নি।' : 'No past calculations yet.'}
              </div>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  onClick={() => {
                    setDisplay(h.result);
                    setShowHistory(false);
                  }}
                  className="p-2.5 rounded-xl border text-right cursor-pointer hover:border-amber-400 transition-colors"
                  style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="text-[11px] font-mono-num text-slate-400">{h.expression}</div>
                  <div className="text-base font-extrabold font-mono-num text-amber-300">= {h.result}</div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Scientific Keypad Grid */
          <div className="p-3.5 space-y-2 select-none">
            {/* Memory & Secondary controls */}
            <div className="grid grid-cols-6 gap-1.5 text-xs font-bold font-mono">
              <button
                type="button"
                onClick={() => setIsSecond((v) => !v)}
                className="py-1.5 rounded-lg border cursor-pointer"
                style={{
                  background: isSecond ? 'var(--fm-gold)' : 'var(--fm-input)',
                  color: isSecond ? '#111' : 'var(--fm-gold)',
                  borderColor: 'var(--fm-line)',
                }}
              >
                2nd
              </button>
              <button
                type="button"
                onClick={() => {
                  setMemory(0);
                  setHasMemory(false);
                }}
                className="py-1.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
              >
                MC
              </button>
              <button
                type="button"
                onClick={() => {
                  if (hasMemory) setDisplay(String(memory));
                }}
                className="py-1.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
              >
                MR
              </button>
              <button
                type="button"
                onClick={() => {
                  const val = Number(display);
                  if (!Number.isNaN(val)) {
                    setMemory((prev) => prev + val);
                    setHasMemory(true);
                  }
                }}
                className="py-1.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
              >
                M+
              </button>
              <button
                type="button"
                onClick={() => {
                  const val = Number(display);
                  if (!Number.isNaN(val)) {
                    setMemory((prev) => prev - val);
                    setHasMemory(true);
                  }
                }}
                className="py-1.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
              >
                M-
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="py-1.5 rounded-lg border font-black cursor-pointer"
                style={{ background: 'rgba(255, 146, 155, 0.2)', color: 'var(--fm-red)', borderColor: 'rgba(255, 146, 155, 0.4)' }}
              >
                AC
              </button>
            </div>

            {/* Scientific Math Row 1 */}
            <div className="grid grid-cols-6 gap-1.5 text-xs font-semibold font-mono">
              <button
                type="button"
                onClick={() =>
                  applySingleFunction(
                    (x) => (angleMode === 'DEG' ? Math.sin((x * Math.PI) / 180) : Math.sin(x)),
                    isSecond ? 'asin' : 'sin'
                  )
                }
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                {isSecond ? 'sin⁻¹' : 'sin'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applySingleFunction(
                    (x) => (angleMode === 'DEG' ? Math.cos((x * Math.PI) / 180) : Math.cos(x)),
                    isSecond ? 'acos' : 'cos'
                  )
                }
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                {isSecond ? 'cos⁻¹' : 'cos'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applySingleFunction(
                    (x) => (angleMode === 'DEG' ? Math.tan((x * Math.PI) / 180) : Math.tan(x)),
                    isSecond ? 'atan' : 'tan'
                  )
                }
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                {isSecond ? 'tan⁻¹' : 'tan'}
              </button>
              <button
                type="button"
                onClick={() => setDisplay(String(Math.PI))}
                className="py-2 rounded-lg border cursor-pointer hover:border-amber-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}
              >
                π
              </button>
              <button
                type="button"
                onClick={() => setDisplay(String(Math.E))}
                className="py-2 rounded-lg border cursor-pointer hover:border-amber-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}
              >
                e
              </button>
              <button
                type="button"
                onClick={backspace}
                className="py-2 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
              >
                ⌫
              </button>
            </div>

            {/* Scientific Math Row 2 */}
            <div className="grid grid-cols-6 gap-1.5 text-xs font-semibold font-mono">
              <button
                type="button"
                onClick={() => applySingleFunction((x) => Math.sqrt(x), '√')}
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                √x
              </button>
              <button
                type="button"
                onClick={() => applySingleFunction((x) => x * x, 'sqr')}
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                x²
              </button>
              <button
                type="button"
                onClick={() => inputOperator('^')}
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                xʸ
              </button>
              <button
                type="button"
                onClick={() => applySingleFunction((x) => Math.log10(x), 'log')}
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                log
              </button>
              <button
                type="button"
                onClick={() => applySingleFunction((x) => Math.log(x), 'ln')}
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                ln
              </button>
              <button
                type="button"
                onClick={() => applySingleFunction(factorial, 'fact')}
                className="py-2 rounded-lg border cursor-pointer hover:border-cyan-400"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
              >
                x!
              </button>
            </div>

            {/* Main Keypad Row 1: 7, 8, 9, (, ), ÷ */}
            <div className="grid grid-cols-6 gap-1.5 text-sm font-bold">
              <button
                type="button"
                onClick={() => inputDigit('7')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                7
              </button>
              <button
                type="button"
                onClick={() => inputDigit('8')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                8
              </button>
              <button
                type="button"
                onClick={() => inputDigit('9')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                9
              </button>
              <button
                type="button"
                onClick={() => inputDigit('(')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-cyan-300 font-mono"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                (
              </button>
              <button
                type="button"
                onClick={() => inputDigit(')')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-cyan-300 font-mono"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                )
              </button>
              <button
                type="button"
                onClick={() => inputOperator('÷')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-amber-300 font-mono"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                ÷
              </button>
            </div>

            {/* Main Keypad Row 2: 4, 5, 6, 1/x, %, × */}
            <div className="grid grid-cols-6 gap-1.5 text-sm font-bold">
              <button
                type="button"
                onClick={() => inputDigit('4')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                4
              </button>
              <button
                type="button"
                onClick={() => inputDigit('5')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                5
              </button>
              <button
                type="button"
                onClick={() => inputDigit('6')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                6
              </button>
              <button
                type="button"
                onClick={() => applySingleFunction((x) => 1 / x, '1/')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-xs font-mono text-cyan-300"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                1/x
              </button>
              <button
                type="button"
                onClick={() => applySingleFunction((x) => x / 100, '%')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-xs font-mono text-cyan-300"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                %
              </button>
              <button
                type="button"
                onClick={() => inputOperator('×')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-amber-300 font-mono"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                ×
              </button>
            </div>

            {/* Main Keypad Row 3: 1, 2, 3, ±, Exp, - */}
            <div className="grid grid-cols-6 gap-1.5 text-sm font-bold">
              <button
                type="button"
                onClick={() => inputDigit('1')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                1
              </button>
              <button
                type="button"
                onClick={() => inputDigit('2')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                2
              </button>
              <button
                type="button"
                onClick={() => inputDigit('3')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                3
              </button>
              <button
                type="button"
                onClick={() => {
                  const num = Number(display);
                  if (!Number.isNaN(num)) setDisplay(String(-num));
                }}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-xs font-mono text-cyan-300"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                ±
              </button>
              <button
                type="button"
                onClick={() => inputOperator('e+')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-xs font-mono text-cyan-300"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                EXP
              </button>
              <button
                type="button"
                onClick={() => inputOperator('-')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-amber-300 font-mono"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                -
              </button>
            </div>

            {/* Main Keypad Row 4: 0, ., =, + */}
            <div className="grid grid-cols-6 gap-1.5 text-sm font-bold">
              <button
                type="button"
                onClick={() => inputDigit('0')}
                className="col-span-2 py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-center"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                0
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!display.includes('.')) setDisplay((prev) => prev + '.');
                }}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                .
              </button>
              <button
                type="button"
                onClick={() => inputOperator('+')}
                className="py-2.5 rounded-lg border cursor-pointer hover:bg-white/10 text-amber-300 font-mono"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
              >
                +
              </button>
              <button
                type="button"
                onClick={handleCompute}
                className="col-span-2 py-2.5 rounded-lg border font-black flex items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
                style={{
                  background: 'linear-gradient(135deg, #e8c98a, #d4a754)',
                  color: '#0a1120',
                  borderColor: 'rgba(255, 255, 255, 0.4)',
                  boxShadow: '0 4px 14px rgba(232, 201, 138, 0.35)',
                }}
              >
                <span>=</span>
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
