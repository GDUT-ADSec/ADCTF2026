import React from 'react';
import { Box, ButtonBase, Paper, Stack, Typography } from '@mui/material';
import type { IMarketTicker } from '../proto/codec';
import { EXCHANGE_COLORS } from '../theme';
import {
  formatCompactVolume,
  formatPercent,
  formatPrice,
  formatSignedPrice,
  getBaseAsset,
  TRADING_PAIRS,
  type TradingSymbol,
} from '../utils/format';
import { CoinIcon } from './CoinIcon';

export interface MarketBarProps {
  activeSymbol: TradingSymbol;
  onSelectSymbol: (symbol: TradingSymbol) => void;
  tickers: Record<string, IMarketTicker>;
}

export const MarketBar: React.FC<MarketBarProps> = ({
  activeSymbol,
  onSelectSymbol,
  tickers,
}) => {
  const activeTicker = tickers[activeSymbol];
  const activeBase = getBaseAsset(activeSymbol);
  const changePct = activeTicker?.changePercent_24h ?? 0;
  const isUp = changePct >= 0;
  const priceColor = isUp ? EXCHANGE_COLORS.up : EXCHANGE_COLORS.down;

  return (
    <Paper
      elevation={0}
      sx={{
        px: 2,
        py: 1.25,
        borderRadius: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 2,
      }}
    >
      {/* Trading Pair Switcher */}
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        {TRADING_PAIRS.map((sym) => {
          const base = getBaseAsset(sym);
          const tk = tickers[sym];
          const selected = sym === activeSymbol;
          const pairUp = (tk?.changePercent_24h ?? 0) >= 0;

          return (
            <ButtonBase
              key={sym}
              onClick={() => onSelectSymbol(sym)}
              aria-pressed={selected}
              sx={{
                px: 1.5,
                py: 0.85,
                borderRadius: 1.5,
                border: `1px solid ${selected ? EXCHANGE_COLORS.accent : EXCHANGE_COLORS.border}`,
                backgroundColor: selected ? EXCHANGE_COLORS.accentSoft : EXCHANGE_COLORS.bgElevated,
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
                '&:hover': {
                  borderColor: selected ? EXCHANGE_COLORS.accent : '#3C4758',
                },
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <CoinIcon asset={base} size={22} />
                <Box sx={{ textAlign: 'left' }}>
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        color: EXCHANGE_COLORS.textPrimary,
                        lineHeight: 1.2,
                      }}
                    >
                      {sym}
                    </Typography>
                    <Typography
                      variant="caption"
                      className="tabular-nums"
                      sx={{
                        fontWeight: 600,
                        fontSize: '0.72rem',
                        color: pairUp ? EXCHANGE_COLORS.up : EXCHANGE_COLORS.down,
                      }}
                    >
                      {formatPercent(tk?.changePercent_24h)}
                    </Typography>
                  </Stack>
                  <Typography
                    variant="caption"
                    className="tabular-nums"
                    sx={{ color: EXCHANGE_COLORS.textSecondary, display: 'block', lineHeight: 1.2 }}
                  >
                    ${formatPrice(tk?.lastPrice, 2)}
                  </Typography>
                </Box>
              </Stack>
            </ButtonBase>
          );
        })}
      </Stack>

      {/* Active Pair Live Price & 24h Market Stats */}
      <Stack
        direction="row"
        alignItems="center"
        spacing={{ xs: 2, lg: 3 }}
        sx={{ flexWrap: 'wrap', rowGap: 1 }}
      >
        <Box>
          <Typography
            variant="h6"
            className="tabular-nums"
            sx={{ fontWeight: 700, color: priceColor, lineHeight: 1.15 }}
          >
            {formatPrice(activeTicker?.lastPrice, 2)}
          </Typography>
          <Typography variant="caption" className="tabular-nums" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
            ≈ ${formatPrice(activeTicker?.lastPrice, 2)} USDT
          </Typography>
        </Box>

        <StatItem
          label="24h 涨跌"
          value={`${formatSignedPrice(activeTicker?.change_24h)} (${formatPercent(activeTicker?.changePercent_24h)})`}
          valueColor={priceColor}
        />
        <StatItem
          label="24h 最高"
          value={formatPrice(activeTicker?.high_24h, 2)}
        />
        <StatItem
          label="24h 最低"
          value={formatPrice(activeTicker?.low_24h, 2)}
        />
        <StatItem
          label={`24h 成交量 (${activeBase})`}
          value={formatCompactVolume(activeTicker?.volume_24h)}
        />
        <StatItem
          label="24h 成交额 (USDT)"
          value={formatCompactVolume(activeTicker?.quoteVolume_24h)}
        />
      </Stack>
    </Paper>
  );
};

interface StatItemProps {
  label: string;
  value: string;
  valueColor?: string;
}

const StatItem: React.FC<StatItemProps> = ({ label, value, valueColor }) => (
  <Box>
    <Typography
      variant="caption"
      sx={{ color: EXCHANGE_COLORS.textSecondary, display: 'block', lineHeight: 1.25, fontSize: '0.72rem' }}
    >
      {label}
    </Typography>
    <Typography
      variant="body2"
      className="tabular-nums"
      sx={{
        fontWeight: 600,
        fontSize: '0.82rem',
        color: valueColor ?? EXCHANGE_COLORS.textPrimary,
        lineHeight: 1.35,
      }}
    >
      {value}
    </Typography>
  </Box>
);
