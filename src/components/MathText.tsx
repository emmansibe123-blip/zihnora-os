import React from 'react';

interface MathTextProps {
  text?: string | null;
  className?: string;
}

const SYMBOL_MAP: Record<string, string> = {
  pi: 'π',
  theta: 'θ',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  triangle: 'Δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: '∑',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  Phi: 'Φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Omega: 'Ω',
  circ: '°',
  degree: '°',
  cdot: '·',
  times: '×',
  div: '÷',
  pm: '±',
  mp: '∓',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  propto: '∝',
  infty: '∞',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  implies: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  iff: '⇔',
  therefore: '∴',
  because: '∵',
  angle: '∠',
  perp: '⊥',
  parallel: '∥',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  subseteq: '⊆',
  cup: '∪',
  cap: '∩',
  emptyset: '∅',
  forall: '∀',
  exists: '∃',
  partial: '∂',
  nabla: '∇',
  sum: '∑',
  prod: '∏',
  int: '∫',
  ldots: '…',
  cdots: '⋯',
  vdots: '⋮',
};

const WORD_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'lg',
  'lim',
  'max',
  'min',
  'det',
  'arg',
  'exp',
  'mod',
]);

function skipSpaces(input: string, idx: number): number {
  let i = idx;
  while (i < input.length && (input[i] === ' ' || input[i] === '\t')) i++;
  return i;
}

function readBracedArg(input: string, idx: number): { content: string; nextIdx: number } | null {
  const start = skipSpaces(input, idx);
  if (start >= input.length) return null;
  if (input[start] === '{') {
    let depth = 0;
    let i = start;
    while (i < input.length) {
      if (input[i] === '\\' && (input[i + 1] === '{' || input[i + 1] === '}')) {
        i += 2;
        continue;
      }
      if (input[i] === '{') depth++;
      else if (input[i] === '}') {
        depth--;
        if (depth === 0) {
          return { content: input.slice(start + 1, i), nextIdx: i + 1 };
        }
      }
      i++;
    }
    return { content: input.slice(start + 1), nextIdx: input.length };
  }
  if (input[start] === '\\') {
    const cmdMatch = input.slice(start).match(/^\\[A-Za-z]+/);
    if (cmdMatch) {
      return { content: cmdMatch[0], nextIdx: start + cmdMatch[0].length };
    }
  }
  return { content: input[start], nextIdx: start + 1 };
}

function readBracketArg(input: string, idx: number): { content: string; nextIdx: number } | null {
  const start = skipSpaces(input, idx);
  if (start >= input.length || input[start] !== '[') return null;
  const end = input.indexOf(']', start + 1);
  if (end === -1) return null;
  return { content: input.slice(start + 1, end), nextIdx: end + 1 };
}

function renderMathExpr(expr: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let textBuf = '';
  let i = 0;
  let k = 0;

  const flushText = () => {
    if (textBuf) {
      nodes.push(<React.Fragment key={`${keyPrefix}-t-${k++}`}>{textBuf}</React.Fragment>);
      textBuf = '';
    }
  };

  while (i < expr.length) {
    const ch = expr[i];

    // Escaped chars & LaTeX commands
    if (ch === '\\') {
      const next = expr[i + 1];
      if (!next) {
        i++;
        continue;
      }
      if (next === '{' || next === '}' || next === '|' || next === '%' || next === '&' || next === '$') {
        textBuf += next;
        i += 2;
        continue;
      }
      if (next === ',' || next === ';' || next === ':' || next === ' ') {
        textBuf += ' ';
        i += 2;
        continue;
      }
      if (next === '!') {
        i += 2;
        continue;
      }
      if (next === '\\') {
        flushText();
        nodes.push(<br key={`${keyPrefix}-br-${k++}`} />);
        i += 2;
        continue;
      }

      const cmdMatch = expr.slice(i + 1).match(/^[A-Za-z]+/);
      if (!cmdMatch) {
        i++;
        continue;
      }
      const cmd = cmdMatch[0];
      i += 1 + cmd.length;

      if (cmd === 'left' || cmd === 'right' || cmd === 'big' || cmd === 'Big' || cmd === 'bigg' || cmd === 'Bigg') {
        const after = skipSpaces(expr, i);
        if (expr[after] === '.') {
          i = after + 1;
        }
        continue;
      }

      if (cmd === 'quad' || cmd === 'qquad') {
        textBuf += '  ';
        continue;
      }

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const num = readBracedArg(expr, i);
        const den = num ? readBracedArg(expr, num.nextIdx) : null;
        if (num && den) {
          flushText();
          nodes.push(
            <span
              key={`${keyPrefix}-f-${k++}`}
              className="inline-flex flex-col items-center align-middle mx-1 leading-[1.15] text-[0.88em]"
            >
              <span className="px-1 border-b border-current pb-[1px]">
                {renderMathExpr(num.content, `${keyPrefix}-fn-${k}`)}
              </span>
              <span className="px-1 pt-[1px]">
                {renderMathExpr(den.content, `${keyPrefix}-fd-${k}`)}
              </span>
            </span>
          );
          i = den.nextIdx;
          continue;
        }
      }

      if (cmd === 'sqrt') {
        const rootIdx = readBracketArg(expr, i);
        const body = readBracedArg(expr, rootIdx ? rootIdx.nextIdx : i);
        if (body) {
          flushText();
          nodes.push(
            <span key={`${keyPrefix}-sq-${k++}`} className="inline-flex items-baseline mx-0.5">
              {rootIdx && <sup className="text-[0.68em] mr-0.5">{renderMathExpr(rootIdx.content, `${keyPrefix}-sqr-${k}`)}</sup>}
              <span>√</span>
              <span className="border-t border-current px-0.5 leading-tight">
                {renderMathExpr(body.content, `${keyPrefix}-sqb-${k}`)}
              </span>
            </span>
          );
          i = body.nextIdx;
          continue;
        }
      }

      if (cmd === 'text' || cmd === 'mathrm' || cmd === 'mathbf' || cmd === 'textbf' || cmd === 'textit' || cmd === 'operatorname') {
        const arg = readBracedArg(expr, i);
        if (arg) {
          flushText();
          nodes.push(
            <span key={`${keyPrefix}-tx-${k++}`} className={cmd === 'mathbf' || cmd === 'textbf' ? 'font-bold' : ''}>
              {renderMathExpr(arg.content, `${keyPrefix}-txc-${k}`)}
            </span>
          );
          i = arg.nextIdx;
          continue;
        }
      }

      if (cmd === 'vec' || cmd === 'overrightarrow') {
        const arg = readBracedArg(expr, i);
        if (arg) {
          textBuf += `${arg.content}⃗`;
          i = arg.nextIdx;
          continue;
        }
      }

      if (cmd === 'bar' || cmd === 'overline') {
        const arg = readBracedArg(expr, i);
        if (arg) {
          flushText();
          nodes.push(
            <span key={`${keyPrefix}-bar-${k++}`} className="border-t border-current px-[1px]">
              {renderMathExpr(arg.content, `${keyPrefix}-barc-${k}`)}
            </span>
          );
          i = arg.nextIdx;
          continue;
        }
      }

      if (cmd === 'hat') {
        const arg = readBracedArg(expr, i);
        if (arg) {
          textBuf += `${arg.content}̂`;
          i = arg.nextIdx;
          continue;
        }
      }

      if (SYMBOL_MAP[cmd]) {
        textBuf += SYMBOL_MAP[cmd];
        continue;
      }

      if (WORD_FUNCS.has(cmd)) {
        if (textBuf && /[A-Za-z0-9]$/.test(textBuf)) {
          textBuf += ' ';
        }
        textBuf += cmd;
        if (expr[i] && /[A-Za-z0-9]/.test(expr[i])) {
          textBuf += ' ';
        }
        continue;
      }

      // Unknown single-letter noise like `\f` -> skip slash, keep readable letter
      textBuf += cmd;
      continue;
    }

    // Degree shorthand: ^{\circ} or ^\circ
    if (ch === '^') {
      const sup = readBracedArg(expr, i + 1);
      if (sup) {
        const trimmed = sup.content.trim();
        if (trimmed === '\\circ' || trimmed === 'circ' || trimmed === '°') {
          textBuf += '°';
          i = sup.nextIdx;
          continue;
        }
        flushText();
        nodes.push(
          <sup key={`${keyPrefix}-sup-${k++}`} className="text-[0.74em] leading-none">
            {renderMathExpr(sup.content, `${keyPrefix}-supc-${k}`)}
          </sup>
        );
        i = sup.nextIdx;
        continue;
      }
    }

    if (ch === '_') {
      const sub = readBracedArg(expr, i + 1);
      if (sub) {
        flushText();
        nodes.push(
          <sub key={`${keyPrefix}-sub-${k++}`} className="text-[0.74em] leading-none">
            {renderMathExpr(sub.content, `${keyPrefix}-subc-${k}`)}
          </sub>
        );
        i = sub.nextIdx;
        continue;
      }
    }

    // Stray grouping braces inside math
    if (ch === '{' || ch === '}') {
      i++;
      continue;
    }

    textBuf += ch;
    i++;
  }

  flushText();
  return nodes;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const raw = String(text ?? '');
  if (!raw) return null;

  // Quick bypass for plain text with zero math markers or LaTeX backslashes
  if (!/[\\$^_{}]/.test(raw)) {
    return <span className={className}>{raw}</span>;
  }

  // Split by explicit LaTeX delimiters: $$...$$, \[...\], \(...\), $...$
  const tokenRegex = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+?\$)/g;
  const parts = raw.split(tokenRegex);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (!part) return null;
        const isBlock =
          (part.startsWith('$$') && part.endsWith('$$')) ||
          (part.startsWith('\\[') && part.endsWith('\\]'));
        const isInline =
          (part.startsWith('\\(') && part.endsWith('\\)')) ||
          (part.startsWith('$') && part.endsWith('$') && part.length >= 2);

        if (isBlock || isInline) {
          const inner = part.slice(part.startsWith('$') && !part.startsWith('$$') ? 1 : 2, part.startsWith('$') && !part.startsWith('$$') ? -1 : -2);
          return (
            <span
              key={`m-${idx}`}
              className={isBlock ? 'block my-1 font-medium tracking-[0.01em]' : 'inline font-medium tracking-[0.01em]'}
            >
              {renderMathExpr(inner, `m-${idx}`)}
            </span>
          );
        }

        // Handle bare LaTeX commands outside delimiters (e.g., \frac{a}{b}, ^{\circ}, \sin, etc.)
        if (/\\[A-Za-z]+|\^\{|_\s*\{|\^\\circ/.test(part)) {
          return <React.Fragment key={`b-${idx}`}>{renderMathExpr(part, `b-${idx}`)}</React.Fragment>;
        }

        return <React.Fragment key={`p-${idx}`}>{part}</React.Fragment>;
      })}
    </span>
  );
};
