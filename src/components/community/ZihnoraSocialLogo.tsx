import React, { useState } from 'react';

interface ZihnoraSocialLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  isBn?: boolean;
}

export const ZihnoraSocialLogo: React.FC<ZihnoraSocialLogoProps> = ({
  size = 'md',
  showTagline = false,
  isBn = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const boxSize =
    size === 'sm' ? 'w-8 h-8 rounded-xl' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-9 h-9 rounded-xl';
  const titleSize =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
        ? 'text-xl sm:text-2xl'
        : 'text-lg sm:text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      <div
        className={`${boxSize} relative shrink-0 overflow-hidden flex items-center justify-center border shadow-sm`}
        style={{
          background: 'linear-gradient(145deg, var(--fm-surface-2), var(--fm-surface))',
          borderColor: 'color-mix(in srgb, var(--fm-accent) 42%, var(--fm-line))',
        }}
      >
        {!imgFailed ? (
          <img
            src="/assets/zihnora-logo.png"
            alt="ZIHNORA Logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <svg viewBox="0 0 36 36" className="w-5 h-5" fill="none" aria-hidden="true">
            <path
              d="M8 10h20L10 26h18"
              stroke="var(--fm-accent)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="27" cy="9.5" r="2.2" fill="var(--fm-gold)" />
          </svg>
        )}
      </div>

      <div className="min-w-0 leading-tight">
        <div className={`font-social-display font-extrabold tracking-tight flex items-baseline gap-1.5 whitespace-nowrap ${titleSize}`}>
          <span style={{ color: 'var(--fm-text)' }}>ZIHNORA</span>
          <span
            className="font-social-serif italic font-bold"
            style={{ color: 'var(--fm-accent)' }}
          >
            Social
          </span>
        </div>
        {showTagline && (
          <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'শিক্ষা, চিন্তা ও কমিউনিটি ফিড' : 'Scholar Feed, Stories & Live Study'}
          </div>
        )}
      </div>
    </div>
  );
};
