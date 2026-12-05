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
  const outerPad = showHalo ? Math.max(10, Math.round(size * 0.22)) : 0;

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
            }}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full pointer-events-none ${animated ? 'fm-logo-orbit' : ''}`}
            style={{
              border: '1px dashed var(--fm-line)',
            }}
          >
            <span
              className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
              style={{
                background: 'var(--fm-accent)',
                boxShadow: '0 0 10px var(--fm-accent)',
              }}
            />
          </div>
          <div
            aria-hidden="true"
            className={`absolute inset-2 rounded-full pointer-events-none ${animated ? 'fm-logo-orbit-reverse' : ''}`}
            style={{
              border: '1px solid transparent',
              borderTopColor: 'var(--fm-gold)',
              borderRightColor: 'var(--fm-cyan)',
              opacity: 0.55,
            }}
          />
        </>
      )}

      <div
        className="relative overflow-hidden shrink-0 transition-transform duration-300"
        style={{
          width: size,
          height: size,
          borderRadius: Math.max(10, Math.round(size * 0.28)),
          border: '1px solid rgba(232, 201, 138, 0.5)',
          boxShadow: animated
            ? '0 10px 28px -8px var(--fm-accent), 0 0 18px rgba(232, 201, 138, 0.28)'
            : '0 0 16px rgba(232, 201, 138, 0.28)',
        }}
      >
        <img
          src={ZIHNORA_LOGO_DATA_URI}
          alt="ZIHNORA Emblem"
          className="w-full h-full object-cover"
          draggable={false}
        />
        {animated && (
          <div
            aria-hidden="true"
            className="fm-logo-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent)',
            }}
          />
        )}
      </div>
    </div>
  );
};
