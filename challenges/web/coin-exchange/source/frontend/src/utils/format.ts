export type TradingSymbol = 'BTC/USDT' | 'ETH/USDT';
export type AssetCode = 'USDT' | 'BTC' | 'ETH';

export const TRADING_PAIRS: TradingSymbol[] = ['BTC/USDT', 'ETH/USDT'];

export function getBaseAsset(symbol: TradingSymbol): 'BTC' | 'ETH' {
  return symbol === 'BTC/USDT' ? 'BTC' : 'ETH';
}

export function formatPrice(value: number | undefined | null, decimals = 2): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '--';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatQuantity(value: number | undefined | null, maxDecimals = 6): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '0';
  if (Math.abs(value) < 1e-8) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatCompactVolume(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '--';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)}K`;
  return value.toFixed(2);
}

export function formatPercent(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '--';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatSignedPrice(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '--';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatPrice(value, 2)}`;
}

export function formatTimestamp(ms: number | undefined | null): string {
  if (!ms || !Number.isFinite(ms)) return '--';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function floorToPrecision(value: number, decimals: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const factor = Math.pow(10, decimals);
  return Math.floor(value * factor + 1e-12) / factor;
}
