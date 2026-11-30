import React from 'react';
import { ZIHNORA_LOGO_DATA_URI } from '../data/zihnoraLogoData';

interface ZihnoraLogoProps {
  size?: number;
  className?: string;
}

export const ZihnoraLogo: React.FC<ZihnoraLogoProps> = ({ size = 36, className = '' }) => {
  return (
    <div
      className={`relative overflow-hidden rounded-xl shrink-0 shadow-md ${className}`}
      style={{
        width: size,
        height: size,
        border: '1px solid rgba(232, 201, 138, 0.45)',
        boxShadow: '0 0 16px rgba(232, 201, 138, 0.3)',
      }}
    >
      <img
        src={ZIHNORA_LOGO_DATA_URI}
        alt="ZIHNORA Emblem"
        className="w-full h-full object-cover"
      />
    </div>
  );
};
