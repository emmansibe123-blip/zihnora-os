import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  Binary,
  Calculator,
  CheckCircle2,
  Compass,
  Grid3x3,
  Layers,
  Percent,
  Sigma,
  Sparkles,
  Table2,
  Variable,
} from 'lucide-react';
import type { Language } from '../../types';

export type CwAppId =
  | 'home'
  | 'calculate'
  | 'table'
  | 'equation'
  | 'complex'
  | 'matrix'
  | 'vector'
  | 'ratio'
  | 'verify'
  | 'base'
  | 'solver'
  | 'ai'
  | 'constants';

export interface CwAppMeta {
  id: CwAppId;
  labelEn: string;
  labelBn: string;
  subEn: string;
  subBn: string;
  icon: React.ReactNode;
  accent: string;
}

export const CW_HOME_APPS: CwAppMeta[] = [
  {
    id: 'calculate',
    labelEn: 'Calculate',
    labelBn: 'ক্যালকুলেট',
    subEn: 'Standard & Sci',
    subBn: 'সায়েন্টিফিক হিসাব',
    icon: <Calculator className="w-5 h-5" />,
    accent: '#65d6c4',
  },
  {
    id: 'equation',
    labelEn: 'Equation',
    labelBn: 'সমীকরণ',
    subEn: 'Quad, Cubic, 2×2',
    subBn: 'দ্বিঘাত, ত্রিঘাত, ২×২',
    icon: <Variable className="w-5 h-5" />,
    accent: '#e8c98a',
  },
  {
    id: 'table',
    labelEn: 'Table',
    labelBn: 'টেবিল',
    subEn: 'f(x) & g(x) values',
    subBn: 'f(x) ও g(x) সারণি',
    icon: <Table2 className="w-5 h-5" />,
    accent: '#7ba4ff',
  },
  {
    id: 'complex',
    labelEn: 'Complex',
    labelBn: 'জটিল সংখ্যা',
    subEn: 'a + bi, |z|, arg',
    subBn: 'যোগ, গুণ, মডুলাস',
    icon: <Layers className="w-5 h-5" />,
    accent: '#c084fc',
  },
  {
    id: 'matrix',
    labelEn: 'Matrix',
    labelBn: 'ম্যাট্রিক্স',
    subEn: '2×2 Det, Inv, Mul',
    subBn: 'নির্ণায়ক, বিপরীত, গুণ',
    icon: <Grid3x3 className="w-5 h-5" />,
    accent: '#5ad8a6',
  },
  {
    id: 'vector',
    labelEn: 'Vector',
    labelBn: 'ভেক্টর',
    subEn: 'Dot, Cross, Angle',
    subBn: 'ডট, ক্রস ও কোণ',
    icon: <Compass className="w-5 h-5" />,
    accent: '#38bdf8',
  },
  {
    id: 'base',
    labelEn: 'Base-N',
    labelBn: 'বেস-N',
    subEn: 'DEC BIN OCT HEX',
    subBn: 'সংখ্যা পদ্ধতি রূপান্তর',
    icon: <Binary className="w-5 h-5" />,
    accent: '#fbbf24',
  },
  {
    id: 'ratio',
    labelEn: 'Ratio',
    labelBn: 'অনুপাত',
    subEn: 'A : B = X : D',
    subBn: 'অনুপাত সমাধান',
    icon: <Percent className="w-5 h-5" />,
    accent: '#fb7185',
  },
  {
    id: 'verify',
    labelEn: 'Verify',
    labelBn: 'যাচাই',
    subEn: 'True / False check',
    subBn: 'সত্য/মিথ্যা পরীক্ষা',
    icon: <CheckCircle2 className="w-5 h-5" />,
    accent: '#4ade80',
  },
  {
    id: 'solver',
    labelEn: 'Calculus / Stat',
    labelBn: 'ক্যালকুলাস / পরিসংখ্যান',
    subEn: 'd/dx, ∫, Mean, σ',
    subBn: 'অন্তরীকরণ, সমাকলন',
    icon: <Sigma className="w-5 h-5" />,
    accent: '#60a5fa',
  },
  {
    id: 'ai',
    labelEn: 'AI Solver',
    labelBn: 'এআই সলভার',
    subEn: 'Step-by-step AI',
    subBn: 'ধাপভিত্তিক সমাধান',
    icon: <Sparkles className="w-5 h-5" />,
    accent: '#f4d57c',
  },
  {
    id: 'constants',
    labelEn: 'Constants',
    labelBn: 'ধ্রুবক',
    subEn: 'Physics & Chem',
    subBn: 'পদার্থ ও রসায়ন মান',
    icon: <Atom className="w-5 h-5" />,
    accent: '#65d6c4',
  },
];

function fmt(n: number): string {
  if (!Number.isFinite(n)) return 'Error';
  if (Math.abs(n) < 1e-11) return '0';
  return Number.isInteger(n) ? String(n) : Number(n.toPrecision(8)).toString();
}

function fmtComplex(re: number, im: number): string {
  const r = Math.abs(re) < 1e-11 ? 0 : Number(re.toPrecision(7));
  const i = Math.abs(im) < 1e-11 ? 0 : Number(im.toPrecision(7));
  if (i === 0) return String(r);
  if (r === 0) return `${i === 1 ? '' : i === -1 ? '-' : i}i`;
  return `${r} ${i >= 0 ? '+' : '-'} ${Math.abs(i) === 1 ? '' : Math.abs(i)}i`;
}

// Solve real roots of cubic ax^3 + bx^2 + cx + d = 0 using Cardano/trigonometric method
function solveCubicRoots(a: number, b: number, c: number, d: number): string[] {
  if (Math.abs(a) < 1e-12) return ['a must be non-zero'];
  const p = b / a;
  const q = c / a;
  const r = d / a;

  // Depressed cubic t^3 + At + B = 0 where x = t - p/3
  const A = q - (p * p) / 3;
  const B = (2 * p * p * p) / 27 - (p * q) / 3 + r;
  const disc = (B * B) / 4 + (A * A * A) / 27;
  const shift = -p / 3;

  if (disc > 1e-12) {
    const sqrtD = Math.sqrt(disc);
    const u = Math.cbrt(-B / 2 + sqrtD);
    const v = Math.cbrt(-B / 2 - sqrtD);
    const x1 = u + v + shift;
    const realPart = -(u + v) / 2 + shift;
    const imagPart = (Math.sqrt(3) / 2) * Math.abs(u - v);
    return [
      `x₁ = ${fmt(x1)}`,
      `x₂ = ${fmtComplex(realPart, imagPart)}`,
      `x₃ = ${fmtComplex(realPart, -imagPart)}`,
    ];
  }

  if (Math.abs(disc) <= 1e-12) {
    const u = Math.cbrt(-B / 2);
    return [
      `x₁ = ${fmt(2 * u + shift)}`,
      `x₂ = ${fmt(-u + shift)}`,
      `x₃ = ${fmt(-u + shift)}`,
    ];
  }

  const rho = Math.sqrt(-(A * A * A) / 27);
  const phi = Math.acos(Math.max(-1, Math.min(1, -B / (2 * rho))));
  const m = 2 * Math.cbrt(rho);
  return [
    `x₁ = ${fmt(m * Math.cos(phi / 3) + shift)}`,
    `x₂ = ${fmt(m * Math.cos((phi + 2 * Math.PI) / 3) + shift)}`,
    `x₃ = ${fmt(m * Math.cos((phi + 4 * Math.PI) / 3) + shift)}`,
  ];
}

interface CwAppsPanelProps {
  app: CwAppId;
  language: Language;
  angleMode: 'DEG' | 'RAD' | 'GRAD';
  fnDefs: { f: string; g: string };
  onUpdateFnDefs: (next: { f: string; g: string }) => void;
  onSelectApp: (app: CwAppId) => void;
  evalSafe: (expr: string, xVar?: number) => number;
}

export const CwAppsPanel: React.FC<CwAppsPanelProps> = ({
  app,
  language,
  angleMode,
  fnDefs,
  onUpdateFnDefs,
  onSelectApp,
  evalSafe,
}) => {
  const isBn = language === 'bn';

  // Equation sub-mode
  const [eqMode, setEqMode] = useState<'quad' | 'sim2' | 'cubic'>('quad');
  const [qa, setQa] = useState('1');
  const [qb, setQb] = useState('-5');
  const [qc, setQc] = useState('6');
  const [s1, setS1] = useState({ a: '2', b: '3', c: '13' });
  const [s2, setS2] = useState({ a: '1', b: '-1', c: '1' });
  const [cb, setCb] = useState({ a: '1', b: '-6', c: '11', d: '-6' });

  // Table state
  const [tStart, setTStart] = useState('-2');
  const [tEnd, setTEnd] = useState('4');
  const [tStep, setTStep] = useState('1');

  // Complex state
  const [z1, setZ1] = useState({ re: '3', im: '4' });
  const [z2, setZ2] = useState({ re: '1', im: '-2' });
  const [cOp, setCOp] = useState<'+' | '-' | '*' | '/'>('+');

  // Matrix 2x2 state
  const [mA, setMA] = useState(['2', '1', '1', '3']);
  const [mB, setMB] = useState(['1', '4', '2', '0']);
  const [mOp, setMOp] = useState<'det' | 'inv' | 'mul' | 'add'>('det');

  // Vector 3D state
  const [vA, setVA] = useState(['1', '2', '3']);
  const [vB, setVB] = useState(['4', '-1', '2']);

  // Ratio state: A : B = X : D
  const [rA, setRA] = useState('3');
  const [rB, setRB] = useState('4');
  const [rD, setRD] = useState('12');

  // Verify state
  const [verifyLhs, setVerifyLhs] = useState('sin(30)^2 + cos(30)^2');
  const [verifyOp, setVerifyOp] = useState<'=' | '≠' | '<' | '≤' | '>' | '≥'>('=');
  const [verifyRhs, setVerifyRhs] = useState('1');

  const inputCls =
    'w-full rounded-lg bg-[#0b0f17] border border-[#2a3345] focus:border-[#65d6c4] focus:outline-none px-2.5 py-1.5 text-xs font-mono-num text-slate-100';

  const tableRows = useMemo(() => {
    const start = Number(tStart);
    const end = Number(tEnd);
    const step = Number(tStep);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step <= 0) {
      return [];
    }
    const rows: Array<{ x: string; fx: string; gx: string }> = [];
    let count = 0;
    for (let x = start; x <= end + 1e-9 && count < 45; x += step, count++) {
      let fx = '—';
      let gx = '—';
      if (fnDefs.f.trim()) {
        try {
          fx = fmt(evalSafe(fnDefs.f, x));
        } catch {
          fx = 'Err';
        }
      }
      if (fnDefs.g.trim()) {
        try {
          gx = fmt(evalSafe(fnDefs.g, x));
        } catch {
          gx = 'Err';
        }
      }
      rows.push({ x: fmt(x), fx, gx });
    }
    return rows;
  }, [tStart, tEnd, tStep, fnDefs, evalSafe]);

  const headerBack = (titleBn: string, titleEn: string) => (
    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
      <button
        type="button"
        onClick={() => onSelectApp('home')}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#65d6c4] hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{isBn ? 'HOME মেনু' : 'HOME Menu'}</span>
      </button>
      <span className="text-xs font-bold text-slate-200">{isBn ? titleBn : titleEn}</span>
      <button
        type="button"
        onClick={() => onSelectApp('calculate')}
        className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-slate-200 cursor-pointer"
      >
        fx-991CW
      </button>
    </div>
  );

  if (app === 'home') {
    return (
      <div className="p-4 sm:p-5 space-y-4 text-slate-100">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-sm font-extrabold tracking-wide text-slate-100 flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#65d6c4]/15 text-[#65d6c4] text-[10px] font-mono-num border border-[#65d6c4]/30">
                fx-991CW
              </span>
              <span>{isBn ? 'ক্লাসউইজ অ্যাপ মেনু (HOME)' : 'ClassWiz HOME Menu'}</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isBn
                ? 'যেকোনো fx-991CW মোড নির্বাচন করুন।'
                : 'Choose any fx-991CW calculation app.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectApp('calculate')}
            className="px-3 py-1.5 rounded-lg bg-[#65d6c4] text-[#07161a] text-xs font-bold cursor-pointer"
          >
            {isBn ? 'ক্যালকুলেটরে ফিরুন' : 'Back to Calculator'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {CW_HOME_APPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectApp(item.id)}
              className="group rounded-xl border p-3 text-left transition-all hover:border-[#65d6c4]/70 hover:-translate-y-0.5 cursor-pointer flex flex-col gap-2"
              style={{ background: '#121722', borderColor: '#252e3f' }}
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center"
                style={{ background: `${item.accent}20`, color: item.accent }}
              >
                {item.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-100 truncate">
                  {isBn ? item.labelBn : item.labelEn}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {isBn ? item.subBn : item.subEn}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (app === 'equation') {
    const quadRes = (() => {
      const a = Number(qa);
      const b = Number(qb);
      const c = Number(qc);
      if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) {
        return ['a ≠ 0 required'];
      }
      const d = b * b - 4 * a * c;
      if (d > 0) {
        return [
          `x₁ = ${fmt((-b + Math.sqrt(d)) / (2 * a))}`,
          `x₂ = ${fmt((-b - Math.sqrt(d)) / (2 * a))}`,
          `D = ${fmt(d)}`,
        ];
      }
      if (d === 0) return [`x = ${fmt(-b / (2 * a))} (Equal roots)`];
      return [
        `x₁ = ${fmtComplex(-b / (2 * a), Math.sqrt(-d) / (2 * a))}`,
        `x₂ = ${fmtComplex(-b / (2 * a), -Math.sqrt(-d) / (2 * a))}`,
      ];
    })();

    const simRes = (() => {
      const a1 = Number(s1.a), b1 = Number(s1.b), c1 = Number(s1.c);
      const a2 = Number(s2.a), b2 = Number(s2.b), c2 = Number(s2.c);
      const det = a1 * b2 - a2 * b1;
      if (!Number.isFinite(det) || Math.abs(det) < 1e-12) {
        return isBn ? 'অনন্য সমাধান নেই (det = 0)' : 'No unique solution (det = 0)';
      }
      const x = (c1 * b2 - c2 * b1) / det;
      const y = (a1 * c2 - a2 * c1) / det;
      return `x = ${fmt(x)},  y = ${fmt(y)}`;
    })();

    const cubicRes = solveCubicRoots(Number(cb.a), Number(cb.b), Number(cb.c), Number(cb.d));

    return (
      <div className="p-4 sm:p-5 space-y-4 text-slate-100">
        {headerBack('fx-991CW সমীকরণ সলভার', 'fx-991CW Equation Solver')}
        <div className="flex gap-1.5 flex-wrap">
          {(
            [
              { id: 'quad', label: isBn ? 'দ্বিঘাত (ax²+bx+c=0)' : 'Quadratic' },
              { id: 'sim2', label: isBn ? 'সহসমীকরণ (2×2)' : 'Simultaneous 2×2' },
              { id: 'cubic', label: isBn ? 'ত্রিঘাত (ax³+…=0)' : 'Cubic' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setEqMode(m.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border"
              style={{
                background: eqMode === m.id ? '#253042' : '#12161f',
                borderColor: eqMode === m.id ? '#65d6c4' : '#262d3a',
                color: eqMode === m.id ? '#65d6c4' : '#94a3b8',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {eqMode === 'quad' && (
          <div className="p-4 rounded-xl border bg-[#12161f] border-[#252d3c] space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-slate-400">a <input type="number" value={qa} onChange={(e) => setQa(e.target.value)} className={inputCls} /></label>
              <label className="text-[11px] text-slate-400">b <input type="number" value={qb} onChange={(e) => setQb(e.target.value)} className={inputCls} /></label>
              <label className="text-[11px] text-slate-400">c <input type="number" value={qc} onChange={(e) => setQc(e.target.value)} className={inputCls} /></label>
            </div>
            <div className="p-3 rounded-lg bg-[#0b0f17] font-mono-num text-sm font-bold text-[#65d6c4] space-y-1">
              {quadRes.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          </div>
        )}

        {eqMode === 'sim2' && (
          <div className="p-4 rounded-xl border bg-[#12161f] border-[#252d3c] space-y-3">
            <div className="text-[11px] text-slate-400">a₁x + b₁y = c₁ &nbsp;|&nbsp; a₂x + b₂y = c₂</div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={s1.a} onChange={(e) => setS1((p) => ({ ...p, a: e.target.value }))} placeholder="a₁" className={inputCls} />
              <input type="number" value={s1.b} onChange={(e) => setS1((p) => ({ ...p, b: e.target.value }))} placeholder="b₁" className={inputCls} />
              <input type="number" value={s1.c} onChange={(e) => setS1((p) => ({ ...p, c: e.target.value }))} placeholder="c₁" className={inputCls} />
              <input type="number" value={s2.a} onChange={(e) => setS2((p) => ({ ...p, a: e.target.value }))} placeholder="a₂" className={inputCls} />
              <input type="number" value={s2.b} onChange={(e) => setS2((p) => ({ ...p, b: e.target.value }))} placeholder="b₂" className={inputCls} />
              <input type="number" value={s2.c} onChange={(e) => setS2((p) => ({ ...p, c: e.target.value }))} placeholder="c₂" className={inputCls} />
            </div>
            <div className="p-3 rounded-lg bg-[#0b0f17] font-mono-num text-sm font-bold text-[#e8c98a]">
              {simRes}
            </div>
          </div>
        )}

        {eqMode === 'cubic' && (
          <div className="p-4 rounded-xl border bg-[#12161f] border-[#252d3c] space-y-3">
            <div className="text-[11px] text-slate-400">ax³ + bx² + cx + d = 0</div>
            <div className="grid grid-cols-4 gap-2">
              <label className="text-[11px] text-slate-400">a <input type="number" value={cb.a} onChange={(e) => setCb((p) => ({ ...p, a: e.target.value }))} className={inputCls} /></label>
              <label className="text-[11px] text-slate-400">b <input type="number" value={cb.b} onChange={(e) => setCb((p) => ({ ...p, b: e.target.value }))} className={inputCls} /></label>
              <label className="text-[11px] text-slate-400">c <input type="number" value={cb.c} onChange={(e) => setCb((p) => ({ ...p, c: e.target.value }))} className={inputCls} /></label>
              <label className="text-[11px] text-slate-400">d <input type="number" value={cb.d} onChange={(e) => setCb((p) => ({ ...p, d: e.target.value }))} className={inputCls} /></label>
            </div>
            <div className="p-3 rounded-lg bg-[#0b0f17] font-mono-num text-sm font-bold text-[#7ba4ff] space-y-1">
              {cubicRes.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (app === 'table') {
    return (
      <div className="p-4 sm:p-5 space-y-3 text-slate-100">
        {headerBack('fx-991CW ফাংশন টেবিল', 'fx-991CW Function Table')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="text-[11px] text-slate-300 space-y-1">
            <span className="font-bold text-[#65d6c4]">f(x) =</span>
            <input
              type="text"
              value={fnDefs.f}
              onChange={(e) => onUpdateFnDefs({ ...fnDefs, f: e.target.value })}
              placeholder="x^2 + 1"
              className={inputCls}
            />
          </label>
          <label className="text-[11px] text-slate-300 space-y-1">
            <span className="font-bold text-[#7ba4ff]">g(x) =</span>
            <input
              type="text"
              value={fnDefs.g}
              onChange={(e) => onUpdateFnDefs({ ...fnDefs, g: e.target.value })}
              placeholder="2*x + 3"
              className={inputCls}
            />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-[11px] text-slate-400">Start <input type="number" value={tStart} onChange={(e) => setTStart(e.target.value)} className={inputCls} /></label>
          <label className="text-[11px] text-slate-400">End <input type="number" value={tEnd} onChange={(e) => setTEnd(e.target.value)} className={inputCls} /></label>
          <label className="text-[11px] text-slate-400">Step <input type="number" value={tStep} onChange={(e) => setTStep(e.target.value)} className={inputCls} /></label>
        </div>

        <div className="rounded-xl border border-[#252d3c] overflow-hidden max-h-[280px] overflow-y-auto">
          <table className="w-full text-xs font-mono-num">
            <thead className="sticky top-0 bg-[#151c29] text-slate-300">
              <tr>
                <th className="py-2 px-3 text-left">x</th>
                <th className="py-2 px-3 text-right text-[#65d6c4]">f(x)</th>
                <th className="py-2 px-3 text-right text-[#7ba4ff]">g(x)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 bg-[#0e131d]">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-5 text-center text-slate-400">
                    {isBn ? 'সঠিক Start, End ও Step দিন।' : 'Enter valid Start, End, and Step.'}
                  </td>
                </tr>
              ) : (
                tableRows.map((row) => (
                  <tr key={row.x} className="hover:bg-slate-800/40">
                    <td className="py-1.5 px-3 text-slate-200 font-semibold">{row.x}</td>
                    <td className="py-1.5 px-3 text-right text-slate-100">{row.fx}</td>
                    <td className="py-1.5 px-3 text-right text-slate-300">{row.gx}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (app === 'complex') {
    const a = Number(z1.re) || 0, b = Number(z1.im) || 0;
    const c = Number(z2.re) || 0, d = Number(z2.im) || 0;
    let resRe = 0, resIm = 0;
    let err = false;
    if (cOp === '+') { resRe = a + c; resIm = b + d; }
    else if (cOp === '-') { resRe = a - c; resIm = b - d; }
    else if (cOp === '*') { resRe = a * c - b * d; resIm = a * d + b * c; }
    else {
      const den = c * c + d * d;
      if (den === 0) err = true;
      else { resRe = (a * c + b * d) / den; resIm = (b * c - a * d) / den; }
    }
    const mod1 = Math.hypot(a, b);
    const arg1Rad = Math.atan2(b, a);
    const arg1 =
      angleMode === 'DEG'
        ? `${fmt((arg1Rad * 180) / Math.PI)}°`
        : angleMode === 'GRAD'
          ? `${fmt((arg1Rad * 200) / Math.PI)}ᵍ`
          : `${fmt(arg1Rad)} rad`;

    return (
      <div className="p-4 sm:p-5 space-y-3 text-slate-100">
        {headerBack('fx-991CW জটিল সংখ্যা (Complex)', 'fx-991CW Complex Mode')}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-1.5">
            <div className="text-[11px] font-bold text-[#c084fc]">z₁ = a + bi</div>
            <div className="grid grid-cols-2 gap-1.5">
              <input type="number" value={z1.re} onChange={(e) => setZ1((p) => ({ ...p, re: e.target.value }))} placeholder="a" className={inputCls} />
              <input type="number" value={z1.im} onChange={(e) => setZ1((p) => ({ ...p, im: e.target.value }))} placeholder="b" className={inputCls} />
            </div>
            <div className="text-[10px] font-mono-num text-slate-400">
              |z₁| = {fmt(mod1)} · arg = {arg1}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-1.5">
            <div className="text-[11px] font-bold text-[#7ba4ff]">z₂ = c + di</div>
            <div className="grid grid-cols-2 gap-1.5">
              <input type="number" value={z2.re} onChange={(e) => setZ2((p) => ({ ...p, re: e.target.value }))} placeholder="c" className={inputCls} />
              <input type="number" value={z2.im} onChange={(e) => setZ2((p) => ({ ...p, im: e.target.value }))} placeholder="d" className={inputCls} />
            </div>
            <div className="text-[10px] font-mono-num text-slate-400">
              |z₂| = {fmt(Math.hypot(c, d))} · conj = {fmtComplex(c, -d)}
            </div>
          </div>
        </div>
        <div className="flex gap-2 justify-center">
          {(['+', '-', '*', '/'] as const).map((op) => (
            <button
              key={op}
              type="button"
              onClick={() => setCOp(op)}
              className="px-4 py-1.5 rounded-lg font-bold text-xs cursor-pointer border"
              style={{
                background: cOp === op ? '#253042' : '#12161f',
                borderColor: cOp === op ? '#c084fc' : '#262d3a',
                color: cOp === op ? '#c084fc' : '#cbd5e1',
              }}
            >
              z₁ {op === '*' ? '×' : op === '/' ? '÷' : op} z₂
            </button>
          ))}
        </div>
        <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-[#252d3c] font-mono-num space-y-1">
          <div className="text-[11px] text-slate-400">{isBn ? 'ফলাফল:' : 'Result:'}</div>
          <div className="text-base font-extrabold text-[#65d6c4]">
            {err ? 'Math ERROR (÷0)' : fmtComplex(resRe, resIm)}
          </div>
          {!err && (
            <div className="text-[11px] text-slate-300">
              |z| = {fmt(Math.hypot(resRe, resIm))}, &nbsp; z̄ = {fmtComplex(resRe, -resIm)}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (app === 'matrix') {
    const a = mA.map((v) => Number(v) || 0);
    const b = mB.map((v) => Number(v) || 0);
    const detA = a[0] * a[3] - a[1] * a[2];
    const renderMat = (vals: string[]) => (
      <div className="inline-grid grid-cols-2 gap-x-4 gap-y-1 px-4 py-2 border-x-2 border-[#65d6c4]/60 rounded font-mono-num text-sm font-bold text-slate-100">
        {vals.map((val, idx) => (
          <span key={idx} className="text-center min-w-[36px]">{val}</span>
        ))}
      </div>
    );

    return (
      <div className="p-4 sm:p-5 space-y-3 text-slate-100">
        {headerBack('fx-991CW ম্যাট্রিক্স (2×2)', 'fx-991CW Matrix (2×2)')}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-1.5">
            <div className="text-[11px] font-bold text-[#5ad8a6]">MatA</div>
            <div className="grid grid-cols-2 gap-1.5">
              {mA.map((v, i) => (
                <input
                  key={i}
                  type="number"
                  value={v}
                  onChange={(e) => {
                    const next = [...mA];
                    next[i] = e.target.value;
                    setMA(next);
                  }}
                  className={inputCls}
                />
              ))}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-1.5">
            <div className="text-[11px] font-bold text-[#7ba4ff]">MatB</div>
            <div className="grid grid-cols-2 gap-1.5">
              {mB.map((v, i) => (
                <input
                  key={i}
                  type="number"
                  value={v}
                  onChange={(e) => {
                    const next = [...mB];
                    next[i] = e.target.value;
                    setMB(next);
                  }}
                  className={inputCls}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'det', lbl: 'Det(A)' },
              { id: 'inv', lbl: 'A⁻¹' },
              { id: 'add', lbl: 'A + B' },
              { id: 'mul', lbl: 'A × B' },
            ] as const
          ).map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => setMOp(op.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border"
              style={{
                background: mOp === op.id ? '#253042' : '#12161f',
                borderColor: mOp === op.id ? '#5ad8a6' : '#262d3a',
                color: mOp === op.id ? '#5ad8a6' : '#cbd5e1',
              }}
            >
              {op.lbl}
            </button>
          ))}
        </div>
        <div className="p-4 rounded-xl bg-[#0b0f17] border border-[#252d3c] flex items-center justify-center min-h-[76px]">
          {mOp === 'det' && (
            <div className="text-base font-mono-num font-extrabold text-[#5ad8a6]">
              det(MatA) = {fmt(detA)}
            </div>
          )}
          {mOp === 'inv' && (
            Math.abs(detA) < 1e-12 ? (
              <span className="text-xs font-bold text-rose-400">
                {isBn ? 'ব্যতিক্রমী ম্যাট্রিক্স (বিপরীত নেই)' : 'Singular matrix (det = 0)'}
              </span>
            ) : (
              renderMat([
                fmt(a[3] / detA),
                fmt(-a[1] / detA),
                fmt(-a[2] / detA),
                fmt(a[0] / detA),
              ])
            )
          )}
          {mOp === 'add' && renderMat([fmt(a[0] + b[0]), fmt(a[1] + b[1]), fmt(a[2] + b[2]), fmt(a[3] + b[3])])}
          {mOp === 'mul' &&
            renderMat([
              fmt(a[0] * b[0] + a[1] * b[2]),
              fmt(a[0] * b[1] + a[1] * b[3]),
              fmt(a[2] * b[0] + a[3] * b[2]),
              fmt(a[2] * b[1] + a[3] * b[3]),
            ])}
        </div>
      </div>
    );
  }

  if (app === 'vector') {
    const a = vA.map((v) => Number(v) || 0);
    const b = vB.map((v) => Number(v) || 0);
    const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const magA = Math.hypot(a[0], a[1], a[2]);
    const magB = Math.hypot(b[0], b[1], b[2]);
    const cosAng = magA > 0 && magB > 0 ? Math.max(-1, Math.min(1, dot / (magA * magB))) : NaN;
    const angleDeg = Number.isFinite(cosAng) ? (Math.acos(cosAng) * 180) / Math.PI : NaN;

    return (
      <div className="p-4 sm:p-5 space-y-3 text-slate-100">
        {headerBack('fx-991CW ভেক্টর (3D)', 'fx-991CW Vector (3D)')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-1.5">
            <div className="text-[11px] font-bold text-[#38bdf8]">VctA (i, j, k)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {vA.map((val, i) => (
                <input
                  key={i}
                  type="number"
                  value={val}
                  onChange={(e) => {
                    const next = [...vA];
                    next[i] = e.target.value;
                    setVA(next);
                  }}
                  className={inputCls}
                />
              ))}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-1.5">
            <div className="text-[11px] font-bold text-[#65d6c4]">VctB (i, j, k)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {vB.map((val, i) => (
                <input
                  key={i}
                  type="number"
                  value={val}
                  onChange={(e) => {
                    const next = [...vB];
                    next[i] = e.target.value;
                    setVB(next);
                  }}
                  className={inputCls}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-[#252d3c] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono-num">
          <div><span className="text-slate-400">A · B = </span><strong className="text-[#38bdf8]">{fmt(dot)}</strong></div>
          <div><span className="text-slate-400">θ = </span><strong className="text-[#e8c98a]">{Number.isFinite(angleDeg) ? `${fmt(angleDeg)}°` : '—'}</strong></div>
          <div><span className="text-slate-400">|A| = </span><strong>{fmt(magA)}</strong> &nbsp; <span className="text-slate-400">|B| = </span><strong>{fmt(magB)}</strong></div>
          <div><span className="text-slate-400">A × B = </span><strong className="text-[#65d6c4]">({fmt(cross[0])}, {fmt(cross[1])}, {fmt(cross[2])})</strong></div>
        </div>
      </div>
    );
  }

  if (app === 'ratio') {
    const A = Number(rA), B = Number(rB), D = Number(rD);
    const xVal = B !== 0 && Number.isFinite(A) && Number.isFinite(B) && Number.isFinite(D) ? (A * D) / B : NaN;
    return (
      <div className="p-4 sm:p-5 space-y-3 text-slate-100">
        {headerBack('fx-991CW অনুপাত (Ratio)', 'fx-991CW Ratio Solver')}
        <div className="p-4 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-3">
          <div className="text-xs font-bold text-[#fb7185] text-center">A : B = X : D</div>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-slate-400">A <input type="number" value={rA} onChange={(e) => setRA(e.target.value)} className={inputCls} /></label>
            <label className="text-[11px] text-slate-400">B <input type="number" value={rB} onChange={(e) => setRB(e.target.value)} className={inputCls} /></label>
            <label className="text-[11px] text-slate-400">D <input type="number" value={rD} onChange={(e) => setRD(e.target.value)} className={inputCls} /></label>
          </div>
          <div className="p-3 rounded-lg bg-[#0b0f17] font-mono-num text-base font-extrabold text-center text-[#65d6c4]">
            X = {Number.isFinite(xVal) ? fmt(xVal) : 'Math ERROR'}
          </div>
        </div>
      </div>
    );
  }

  // verify
  const verifyStatus = (() => {
    try {
      const l = evalSafe(verifyLhs);
      const r = evalSafe(verifyRhs);
      const eps = 1e-8;
      let ok = false;
      if (verifyOp === '=') ok = Math.abs(l - r) < eps;
      else if (verifyOp === '≠') ok = Math.abs(l - r) >= eps;
      else if (verifyOp === '<') ok = l < r - eps;
      else if (verifyOp === '≤') ok = l <= r + eps;
      else if (verifyOp === '>') ok = l > r + eps;
      else ok = l >= r - eps;
      return { ok, text: `${fmt(l)} ${verifyOp} ${fmt(r)}`, err: false };
    } catch {
      return { ok: false, text: 'Syntax / Math ERROR', err: true };
    }
  })();

  return (
    <div className="p-4 sm:p-5 space-y-3 text-slate-100">
      {headerBack('fx-991CW সত্যতা যাচাই (Verify)', 'fx-991CW Verify Mode')}
      <div className="p-4 rounded-xl bg-[#12161f] border border-[#252d3c] space-y-3">
        <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
          <input type="text" value={verifyLhs} onChange={(e) => setVerifyLhs(e.target.value)} className={inputCls} />
          <select
            value={verifyOp}
            onChange={(e) => setVerifyOp(e.target.value as typeof verifyOp)}
            className="rounded-lg bg-[#0b0f17] border border-[#2a3345] px-2 py-1.5 text-sm font-bold text-[#65d6c4]"
          >
            {(['=', '≠', '<', '≤', '>', '≥'] as const).map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
          <input type="text" value={verifyRhs} onChange={(e) => setVerifyRhs(e.target.value)} className={inputCls} />
        </div>
        <div
          className="p-3 rounded-lg bg-[#0b0f17] font-mono-num text-center space-y-1 border"
          style={{ borderColor: verifyStatus.err ? '#f43f5e60' : verifyStatus.ok ? '#4ade8060' : '#fb718560' }}
        >
          <div className="text-base font-extrabold" style={{ color: verifyStatus.err ? '#fb7185' : verifyStatus.ok ? '#4ade80' : '#fb7185' }}>
            {verifyStatus.err ? verifyStatus.text : verifyStatus.ok ? 'TRUE' : 'FALSE'}
          </div>
          {!verifyStatus.err && <div className="text-[11px] text-slate-400">{verifyStatus.text}</div>}
        </div>
      </div>
    </div>
  );
};
