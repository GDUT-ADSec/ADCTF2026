import React from 'react';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import type { IBalance, IMarketTicker } from '../proto/codec';
import { EXCHANGE_COLORS } from '../theme';
import { formatPercent, formatPrice, formatQuantity, type AssetCode, type TradingSymbol } from '../utils/format';
import { CoinIcon } from './CoinIcon';

export interface AccountViewProps {
  balances: IBalance[];
  tickers: Record<string, IMarketTicker>;
  onJumpToTrade: (symbol: TradingSymbol) => void;
}

const ASSET_META: Record<AssetCode, { name: string; color: string; pair?: TradingSymbol }> = {
  USDT: { name: 'Tether USD', color: '#26A17B' },
  BTC: { name: 'Bitcoin', color: '#F7931A', pair: 'BTC/USDT' },
  ETH: { name: 'Ethereum', color: '#627EEA', pair: 'ETH/USDT' },
};

const INITIAL_EQUITY = 100_000;

export const AccountView: React.FC<AccountViewProps> = ({
  balances,
  tickers,
  onJumpToTrade,
}) => {
  const btcPrice = tickers['BTC/USDT']?.lastPrice ?? balances.find((b) => b.asset === 'BTC')?.priceUsdt ?? 0;
  const ethPrice = tickers['ETH/USDT']?.lastPrice ?? balances.find((b) => b.asset === 'ETH')?.priceUsdt ?? 0;

  const assetRows = (['USDT', 'BTC', 'ETH'] as AssetCode[]).map((code) => {
    const row = balances.find((b) => b.asset === code);
    const available = Number(row?.available ?? 0);
    const locked = Number(row?.locked ?? 0);
    const totalAmount = available + locked;
    const livePriceUsdt = code === 'USDT' ? 1 : code === 'BTC' ? btcPrice : ethPrice;
    const valueUsdt = totalAmount * livePriceUsdt;

    return {
      asset: code,
      meta: ASSET_META[code],
      available,
      locked,
      totalAmount,
      livePriceUsdt,
      valueUsdt,
    };
  });

  const totalEquityUsdt = assetRows.reduce((acc, r) => acc + r.valueUsdt, 0);
  const totalPnl = totalEquityUsdt - INITIAL_EQUITY;
  const totalPnlPct = INITIAL_EQUITY > 0 ? (totalPnl / INITIAL_EQUITY) * 100 : 0;
  const pnlPositive = totalPnl >= 0;

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 1280, mx: 'auto', width: '100%' }}>
      {/* Total Valuation Hero Card */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, md: 3.5 },
          borderRadius: 2.5,
          background: `linear-gradient(135deg, ${EXCHANGE_COLORS.bgSurface} 0%, #171E29 100%)`,
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={3}
        >
          <Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
              <CoinIcon asset="USDT" size={22} />
              <Typography variant="body2" sx={{ color: EXCHANGE_COLORS.textSecondary, fontWeight: 500 }}>
                账户实时总估值 (折合 USDT)
              </Typography>
            </Stack>

            <Stack direction="row" alignItems="baseline" spacing={1.25} flexWrap="wrap">
              <Typography
                variant="h3"
                className="tabular-nums"
                sx={{ fontWeight: 700, letterSpacing: '-0.02em', fontSize: { xs: '1.9rem', sm: '2.45rem' } }}
              >
                {formatPrice(totalEquityUsdt, 2)}
              </Typography>
              <Typography variant="h6" sx={{ color: EXCHANGE_COLORS.textSecondary, fontWeight: 600 }}>
                USDT
              </Typography>
            </Stack>

            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mt: 1.25 }} flexWrap="wrap">
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.5}
                sx={{
                  px: 1.1,
                  py: 0.35,
                  borderRadius: 1,
                  backgroundColor: pnlPositive ? EXCHANGE_COLORS.upSoft : EXCHANGE_COLORS.downSoft,
                  color: pnlPositive ? EXCHANGE_COLORS.up : EXCHANGE_COLORS.down,
                }}
              >
                {pnlPositive ? <TrendingUpIcon sx={{ fontSize: 16 }} /> : <TrendingDownIcon sx={{ fontSize: 16 }} />}
                <Typography variant="caption" className="tabular-nums" sx={{ fontWeight: 700 }}>
                  {pnlPositive ? '+' : ''}
                  {formatPrice(totalPnl, 2)} USDT ({formatPercent(totalPnlPct)})
                </Typography>
              </Stack>
            </Stack>
          </Box>

          {/* Asset Allocation Visual Bar */}
          <Box sx={{ width: { xs: '100%', md: 360 } }}>
            <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary, display: 'block', mb: 1 }}>
              资产配置占比
            </Typography>
            <Box
              sx={{
                display: 'flex',
                height: 10,
                borderRadius: 99,
                overflow: 'hidden',
                backgroundColor: EXCHANGE_COLORS.bgElevated,
                mb: 1.25,
              }}
            >
              {assetRows.map((row) => {
                const share = totalEquityUsdt > 0 ? (row.valueUsdt / totalEquityUsdt) * 100 : 0;
                if (share <= 0.1) return null;
                return (
                  <Box
                    key={row.asset}
                    sx={{
                      width: `${share}%`,
                      backgroundColor: row.meta.color,
                      transition: 'width 0.3s ease',
                    }}
                  />
                );
              })}
            </Box>
            <Stack direction="row" justifyContent="space-between" spacing={1.5} flexWrap="wrap">
              {assetRows.map((row) => {
                const share = totalEquityUsdt > 0 ? (row.valueUsdt / totalEquityUsdt) * 100 : 0;
                return (
                  <Stack key={row.asset} direction="row" alignItems="center" spacing={0.6}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: row.meta.color,
                      }}
                    />
                    <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
                      {row.asset}
                    </Typography>
                    <Typography variant="caption" className="tabular-nums" sx={{ fontWeight: 600 }}>
                      {share.toFixed(1)}%
                    </Typography>
                  </Stack>
                );
              })}
            </Stack>
          </Box>
        </Stack>
      </Paper>

      {/* Asset Holdings Table */}
      <Paper elevation={0} sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${EXCHANGE_COLORS.border}` }}>
          <Typography id="assets-table-title" variant="subtitle1" sx={{ fontWeight: 700 }}>
            现货资产明细
          </Typography>
        </Box>

        <Box
          tabIndex={0}
          role="region"
          aria-labelledby="assets-table-title"
          className="responsive-table-wrapper exchange-scroller"
        >
          <table className="responsive-table">
            <thead>
              <tr>
                <th>币种</th>
                <th>可用余额</th>
                <th>挂单冻结</th>
                <th>最新折合单价 (USDT)</th>
                <th>折合价值 (USDT)</th>
                <th>占比</th>
                <th style={{ textAlign: 'right' }}>交易入口</th>
              </tr>
            </thead>
            <tbody>
              {assetRows.map((row) => {
                const share = totalEquityUsdt > 0 ? (row.valueUsdt / totalEquityUsdt) * 100 : 0;
                return (
                  <tr key={row.asset}>
                    <td data-label="币种">
                      <Stack direction="row" alignItems="center" spacing={1.25}>
                        <CoinIcon asset={row.asset} size={28} />
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                            {row.asset}
                          </Typography>
                          <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
                            {row.meta.name}
                          </Typography>
                        </Box>
                      </Stack>
                    </td>
                    <td data-label="可用余额" className="tabular-nums" style={{ fontWeight: 600 }}>
                      {row.asset === 'USDT' ? formatPrice(row.available, 2) : formatQuantity(row.available, 6)}
                    </td>
                    <td
                      data-label="挂单冻结"
                      className="tabular-nums"
                      style={{ color: row.locked > 0 ? EXCHANGE_COLORS.accent : EXCHANGE_COLORS.textSecondary }}
                    >
                      {row.asset === 'USDT' ? formatPrice(row.locked, 2) : formatQuantity(row.locked, 6)}
                    </td>
                    <td data-label="最新折合单价 (USDT)" className="tabular-nums">
                      ${formatPrice(row.livePriceUsdt, 2)}
                    </td>
                    <td data-label="折合价值 (USDT)" className="tabular-nums" style={{ fontWeight: 700 }}>
                      ${formatPrice(row.valueUsdt, 2)}
                    </td>
                    <td data-label="占比" className="tabular-nums" style={{ color: EXCHANGE_COLORS.textSecondary }}>
                      {share.toFixed(2)}%
                    </td>
                    <td data-label="交易入口" style={{ textAlign: 'right' }}>
                      {row.meta.pair ? (
                        <Button
                          size="small"
                          variant="outlined"
                          endIcon={<ArrowForwardIcon sx={{ fontSize: 15 }} />}
                          onClick={() => onJumpToTrade(row.meta.pair!)}
                          sx={{
                            borderColor: EXCHANGE_COLORS.border,
                            color: EXCHANGE_COLORS.accent,
                            fontSize: '0.78rem',
                            '&:hover': {
                              borderColor: EXCHANGE_COLORS.accent,
                              backgroundColor: EXCHANGE_COLORS.accentSoft,
                            },
                          }}
                        >
                          交易 {row.meta.pair}
                        </Button>
                      ) : (
                        <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => onJumpToTrade('BTC/USDT')}
                            sx={{
                              borderColor: EXCHANGE_COLORS.border,
                              color: EXCHANGE_COLORS.textPrimary,
                              fontSize: '0.76rem',
                              '&:hover': {
                                borderColor: EXCHANGE_COLORS.accent,
                                color: EXCHANGE_COLORS.accent,
                              },
                            }}
                          >
                            买 BTC
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => onJumpToTrade('ETH/USDT')}
                            sx={{
                              borderColor: EXCHANGE_COLORS.border,
                              color: EXCHANGE_COLORS.textPrimary,
                              fontSize: '0.76rem',
                              '&:hover': {
                                borderColor: EXCHANGE_COLORS.accent,
                                color: EXCHANGE_COLORS.accent,
                              },
                            }}
                          >
                            买 ETH
                          </Button>
                        </Stack>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Box>
      </Paper>
    </Stack>
  );
};
