import React from 'react';
import { ZIHNORA_LOGO_DATA_URI } from '../data/zihnoraLogoData';

interface ZihnoraLogoProps {
  size?: number;
  className?: string;
  animated?: boolean;
  showHalo?: boolean;
}

export const ZihnoraLogo: React.FC<ZihnoraLogoProps> = ({
  size = 36,
  className = '',
  animated = false,
  showHalo = false,
}) => {
  const outerPad = showHalo ? Math.max(9, Math.round(size * 0.28)) : 0;
  const radius = Math.max(10, Math.round(size * 0.28));
  const orbSize = Math.max(5, Math.round(size * 0.1));
  const arcInset = Math.max(3, Math.round(outerPad * 0.24));

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{
        width: size + outerPad * 2,
        height: size + outerPad * 2,
      }}
    >
      {showHalo && (
        <>
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full pointer-events-none ${animated ? 'fm-logo-breath' : ''}`}
            style={{
              background: 'radial-gradient(circle, var(--fm-accent-soft) 0%, transparent 72%)',
              willChange: animated ? 'transform, opacity' : undefined,
            }}
          />

          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full pointer-events-none ${animated ? 'fm-logo-orbit' : ''}`}
            style={{
              border: '1px dashed var(--fm-line)',
              transformOrigin: 'center center',
              willChange: animated ? 'transform' : undefined,
            }}
          >
            <span
              className="absolute left-1/2 -translate-x-1/2 rounded-full"
              style={{
                top: -orbSize / 2,
                width: orbSize,
                height: orbSize,
                background: 'var(--fm-cyan)',
                boxShadow: '0 0 10px var(--fm-cyan)',
              }}
            />
            <span
              className="absolute left-1/2 -translate-x-1/2 rounded-full"
              style={{
                bottom: -orbSize / 2 + 1,
                width: Math.max(4, orbSize - 2),
                height: Math.max(4, orbSize - 2),
                background: 'var(--fm-gold)',
                boxShadow: '0 0 8px var(--fm-gold)',
              }}
            />
          </div>

          <div
            aria-hidden="true"
            className={`absolute pointer-events-none ${animated ? 'fm-logo-orbit-reverse' : ''}`}
            style={{
              inset: arcInset,
              transformOrigin: 'center center',
              willChange: animated ? 'transform' : undefined,
            }}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible block">
              <circle
                cx="50"
                cy="50"
                r="48"
                fill="none"
                stroke="#e8c98a"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeDasharray="72 230"
                strokeDashoffset="0"
              />
              <circle
                cx="50"
                cy="50"
                r="48"
                fill="none"
                stroke="#82e4ed"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeDasharray="72 230"
                strokeDashoffset="-151"
              />
            </svg>
          </div>
        </>
      )}

      <div
        className="relative overflow-hidden shrink-0"
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          border: '1px solid rgba(232, 201, 138, 0.65)',
          boxShadow: animated
            ? '0 10px 28px -8px var(--fm-accent), 0 0 20px rgba(232, 201, 138, 0.34)'
            : '0 0 16px rgba(232, 201, 138, 0.28)',
          isolation: 'isolate',
          transform: 'translateZ(0)',
          WebkitMaskImage: '-webkit-radial-gradient(white, black)',
        }}
      >
        <img
          src={ZIHNORA_LOGO_DATA_URI}
          alt="ZIHNORA Emblem"
          className="w-full h-full object-cover block"
          draggable={false}
        />
        {animated && (
          <span
            aria-hidden="true"
            className="fm-logo-sheen pointer-events-none absolute -top-1/2 -bottom-1/2 left-0 w-[62%] z-[2]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.14) 22%, rgba(255, 255, 255, 0.78) 50%, rgba(255, 255, 255, 0.14) 78%, transparent 100%)',
              transformOrigin: 'center center',
              willChange: 'transform, opacity',
            }}
          />
        )}
      </div>
    </div>
  );
};
