import React from 'react';
import type { AssetCode } from '../utils/format';

export interface CoinIconProps {
  asset: AssetCode | string;
  size?: number;
  className?: string;
}

/**
 * Unified inline official-color SVG vector icons for BTC, ETH, and USDT.
 * Zero external image/CDN dependencies — renders 100% offline.
 */
export const CoinIcon: React.FC<CoinIconProps> = ({ asset, size = 24, className }) => {
  const code = asset.toUpperCase();

  if (code === 'BTC') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
        style={{ display: 'inline-block', flexShrink: 0 }}
      >
        <circle cx="16" cy="16" r="16" fill="#F7931A" />
        <path
          d="M22.58 14.09c.31-2.08-1.27-3.2-3.44-3.95l.7-2.82-1.71-.43-.68 2.75c-.45-.11-.91-.22-1.37-.32l.69-2.77-1.71-.43-.7 2.82c-.37-.09-.74-.17-1.1-.26v-.01l-2.36-.59-.46 1.83s1.27.29 1.24.31c.69.17.82.63.8.99l-.8 3.21c.05.01.11.03.18.06l-.18-.05-1.12 4.5c-.08.21-.3.53-.79.41.02.02-1.24-.31-1.24-.31l-.85 1.96 2.23.56c.42.1.82.21 1.22.31l-.71 2.85 1.71.43.7-2.82c.47.13.92.24 1.37.35l-.7 2.81 1.71.43.71-2.85c2.92.55 5.12.33 6.04-2.31.74-2.13-.04-3.36-1.58-4.16 1.12-.26 1.97-1 2.2-2.53zm-3.94 5.52c-.53 2.13-4.12.98-5.28.69l.94-3.78c1.16.29 4.89.86 4.34 3.09zm.53-5.55c-.48 1.93-3.47.95-4.44.71l.85-3.43c.97.24 4.1.69 3.59 2.72z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (code === 'ETH') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
        style={{ display: 'inline-block', flexShrink: 0 }}
      >
        <circle cx="16" cy="16" r="16" fill="#627EEA" />
        <path d="M16.498 4v8.87l7.497 3.35L16.498 4z" fill="#FFFFFF" fillOpacity="0.602" />
        <path d="M16.498 4L9 16.22l7.498-3.35V4z" fill="#FFFFFF" />
        <path d="M16.498 21.968v6.027L24 17.616l-7.502 4.352z" fill="#FFFFFF" fillOpacity="0.602" />
        <path d="M16.498 27.995v-6.028L9 17.616l7.498 10.379z" fill="#FFFFFF" />
        <path d="M16.498 20.573l7.497-4.353-7.497-3.348v7.701z" fill="#FFFFFF" fillOpacity="0.2" />
        <path d="M9 16.22l7.498 4.353v-7.701L9 16.22z" fill="#FFFFFF" fillOpacity="0.602" />
      </svg>
    );
  }

  if (code === 'USDT') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
        style={{ display: 'inline-block', flexShrink: 0 }}
      >
        <circle cx="16" cy="16" r="16" fill="#26A17B" />
        <path
          d="M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657zm0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      style={{ display: 'inline-block', flexShrink: 0 }}
    >
      <circle cx="16" cy="16" r="16" fill="#3B4252" />
      <text
        x="16"
        y="21"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="12"
        fontWeight="700"
        fontFamily="Inter, sans-serif"
      >
        {code.slice(0, 3)}
      </text>
    </svg>
  );
};
