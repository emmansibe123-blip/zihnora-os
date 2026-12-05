import React from 'react';
import { MotionConfig, motion } from 'motion/react';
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
  const outerPad = showHalo ? Math.max(12, Math.round(size * 0.28)) : 0;
  const radius = Math.max(10, Math.round(size * 0.28));
  const orbSize = Math.max(6, Math.round(size * 0.1));

  return (
    <MotionConfig reducedMotion={animated ? 'never' : 'always'}>
      <div
        className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
        style={{
          width: size + outerPad * 2,
          height: size + outerPad * 2,
        }}
      >
        {showHalo && (
          <>
            <motion.div
              aria-hidden="true"
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                background: 'radial-gradient(circle, var(--fm-accent-soft) 0%, transparent 72%)',
              }}
              animate={
                animated
                  ? { scale: [0.94, 1.08, 0.94], opacity: [0.45, 0.9, 0.45] }
                  : { scale: 1, opacity: 0.55 }
              }
              transition={
                animated
                  ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0 }
              }
            />

            <motion.div
              aria-hidden="true"
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                border: '1px dashed var(--fm-line)',
              }}
              animate={animated ? { rotate: 360 } : { rotate: 0 }}
              transition={
                animated
                  ? { duration: 9, repeat: Infinity, ease: 'linear' }
                  : { duration: 0 }
              }
            >
              <span
                className="absolute left-1/2 -translate-x-1/2 rounded-full"
                style={{
                  top: -orbSize / 2,
                  width: orbSize,
                  height: orbSize,
                  background: 'var(--fm-cyan)',
                  boxShadow: '0 0 12px var(--fm-cyan)',
                }}
              />
              <span
                className="absolute left-1/2 -translate-x-1/2 rounded-full"
                style={{
                  bottom: -orbSize / 2 + 1,
                  width: Math.max(5, orbSize - 2),
                  height: Math.max(5, orbSize - 2),
                  background: 'var(--fm-gold)',
                  boxShadow: '0 0 10px var(--fm-gold)',
                }}
              />
            </motion.div>

            <motion.div
              aria-hidden="true"
              className="absolute rounded-full pointer-events-none"
              style={{
                inset: Math.max(5, Math.round(outerPad * 0.28)),
                border: '1.5px solid transparent',
                borderTopColor: 'var(--fm-gold)',
                borderRightColor: 'var(--fm-cyan)',
                opacity: 0.78,
              }}
              animate={animated ? { rotate: -360 } : { rotate: 0 }}
              transition={
                animated
                  ? { duration: 6.5, repeat: Infinity, ease: 'linear' }
                  : { duration: 0 }
              }
            />
          </>
        )}

        <div
          className="relative overflow-hidden shrink-0"
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            border: '1px solid rgba(232, 201, 138, 0.58)',
            boxShadow: animated
              ? '0 10px 28px -8px var(--fm-accent), 0 0 20px rgba(232, 201, 138, 0.34)'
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
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1/2 -bottom-1/2 left-0 w-[52%]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.16) 30%, rgba(255, 255, 255, 0.65) 50%, rgba(255, 255, 255, 0.16) 70%, transparent 100%)',
                mixBlendMode: 'screen',
              }}
              initial={{ x: '-180%', rotate: 24 }}
              animate={{ x: '340%', rotate: 24 }}
              transition={{
                duration: 1.3,
                repeat: Infinity,
                repeatDelay: 1.7,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          )}
        </div>
      </div>
    </MotionConfig>
  );
};
