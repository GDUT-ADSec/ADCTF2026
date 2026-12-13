import React from 'react';
import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import CandlestickChartOutlinedIcon from '@mui/icons-material/CandlestickChartOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import type { WsConnectionState } from '../services/wsClient';
import { EXCHANGE_COLORS } from '../theme';
import { formatPrice } from '../utils/format';
import { CoinIcon } from './CoinIcon';

export type ActivePage = 'trade' | 'account';

export interface HeaderBarProps {
  username: string;
  activePage: ActivePage;
  onChangePage: (page: ActivePage) => void;
  totalEquityUsdt: number;
  wsState: WsConnectionState;
  onLogout: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  username,
  activePage,
  onChangePage,
  totalEquityUsdt,
  wsState,
  onLogout,
}) => {
  const statusMeta =
    wsState === 'connected'
      ? { label: '行情实时连接', color: EXCHANGE_COLORS.up, bg: EXCHANGE_COLORS.upSoft }
      : wsState === 'connecting' || wsState === 'authenticating'
        ? { label: '连接握手...', color: EXCHANGE_COLORS.accent, bg: EXCHANGE_COLORS.accentSoft }
        : { label: '连接已断开', color: EXCHANGE_COLORS.down, bg: EXCHANGE_COLORS.downSoft };

  return (
    <Box
      component="header"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        backgroundColor: EXCHANGE_COLORS.bgSurface,
        borderBottom: `1px solid ${EXCHANGE_COLORS.border}`,
        px: { xs: 1.5, md: 2.5 },
        py: 1,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={2}
        sx={{ flexWrap: 'wrap', rowGap: 1 }}
      >
        {/* Left: Brand & Nav */}
        <Stack direction="row" alignItems="center" spacing={{ xs: 1.5, md: 3 }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#1B2029" />
              <path
                d="M16 5L25 10.5V21.5L16 27L7 21.5V10.5L16 5Z"
                stroke="#F0B90B"
                strokeWidth="2.2"
              />
              <path d="M16 10L21 16L16 22L11 16L16 10Z" fill="#0ECB81" />
            </svg>
            <Typography
              variant="subtitle1"
              sx={{
                fontWeight: 700,
                letterSpacing: '-0.01em',
                color: EXCHANGE_COLORS.textPrimary,
                display: { xs: 'none', sm: 'block' },
              }}
            >
              Coin Exchange
            </Typography>
          </Stack>

          <Stack component="nav" aria-label="主导航" direction="row" spacing={0.75}>
            <Button
              size="small"
              startIcon={<CandlestickChartOutlinedIcon fontSize="small" />}
              onClick={() => onChangePage('trade')}
              aria-current={activePage === 'trade' ? 'page' : undefined}
              sx={{
                px: 1.75,
                py: 0.7,
                borderRadius: 1.5,
                color: activePage === 'trade' ? EXCHANGE_COLORS.accent : EXCHANGE_COLORS.textSecondary,
                backgroundColor: activePage === 'trade' ? EXCHANGE_COLORS.accentSoft : 'transparent',
                '&:hover': {
                  backgroundColor:
                    activePage === 'trade' ? EXCHANGE_COLORS.accentSoft : EXCHANGE_COLORS.bgHover,
                  color: activePage === 'trade' ? EXCHANGE_COLORS.accent : EXCHANGE_COLORS.textPrimary,
                },
              }}
            >
              交易大厅
            </Button>
            <Button
              size="small"
              startIcon={<AccountBalanceWalletOutlinedIcon fontSize="small" />}
              onClick={() => onChangePage('account')}
              aria-current={activePage === 'account' ? 'page' : undefined}
              sx={{
                px: 1.75,
                py: 0.7,
                borderRadius: 1.5,
                color: activePage === 'account' ? EXCHANGE_COLORS.accent : EXCHANGE_COLORS.textSecondary,
                backgroundColor: activePage === 'account' ? EXCHANGE_COLORS.accentSoft : 'transparent',
                '&:hover': {
                  backgroundColor:
                    activePage === 'account' ? EXCHANGE_COLORS.accentSoft : EXCHANGE_COLORS.bgHover,
                  color: activePage === 'account' ? EXCHANGE_COLORS.accent : EXCHANGE_COLORS.textPrimary,
                },
              }}
            >
              账户中心
            </Button>
          </Stack>
        </Stack>

        {/* Right: WS Status, Quick Equity, User & Logout */}
        <Stack direction="row" alignItems="center" spacing={1.25}>
          <Chip
            size="small"
            label={statusMeta.label}
            icon={
              <Box
                component="span"
                sx={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  backgroundColor: statusMeta.color,
                  ml: 1,
                }}
              />
            }
            sx={{
              backgroundColor: statusMeta.bg,
              color: statusMeta.color,
              fontSize: '0.74rem',
              height: 26,
              display: { xs: 'none', md: 'inline-flex' },
            }}
          />

          <Button
            size="small"
            onClick={() => onChangePage('account')}
            sx={{
              px: 1.25,
              py: 0.5,
              borderRadius: 1.5,
              backgroundColor: EXCHANGE_COLORS.bgElevated,
              border: `1px solid ${EXCHANGE_COLORS.border}`,
              color: EXCHANGE_COLORS.textPrimary,
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              '&:hover': {
                borderColor: EXCHANGE_COLORS.accent,
                backgroundColor: EXCHANGE_COLORS.bgHover,
              },
            }}
          >
            <CoinIcon asset="USDT" size={16} />
            <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary, display: { xs: 'none', sm: 'inline' } }}>
              总估值
            </Typography>
            <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>
              {formatPrice(totalEquityUsdt, 2)}
            </Typography>
          </Button>

          <Box
            sx={{
              px: 1.25,
              py: 0.5,
              borderRadius: 1.5,
              backgroundColor: EXCHANGE_COLORS.bgElevated,
              border: `1px solid ${EXCHANGE_COLORS.border}`,
              display: { xs: 'none', sm: 'flex' },
              alignItems: 'center',
              gap: 0.75,
            }}
          >
            <Box
              sx={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                backgroundColor: EXCHANGE_COLORS.accentSoft,
                color: EXCHANGE_COLORS.accent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              {username.slice(0, 1).toUpperCase()}
            </Box>
            <Typography variant="body2" sx={{ fontSize: '0.82rem', fontWeight: 600 }}>
              {username}
            </Typography>
          </Box>

          <Button
            size="small"
            variant="outlined"
            onClick={onLogout}
            startIcon={<LogoutOutlinedIcon sx={{ fontSize: 16 }} />}
            sx={{
              borderColor: EXCHANGE_COLORS.border,
              color: EXCHANGE_COLORS.textSecondary,
              fontSize: '0.8rem',
              px: 1.25,
              '&:hover': {
                borderColor: EXCHANGE_COLORS.down,
                color: EXCHANGE_COLORS.down,
                backgroundColor: EXCHANGE_COLORS.downSoft,
              },
            }}
          >
            退出
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
};
