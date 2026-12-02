import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { ApiError, loginAccount, registerAccount, type AuthUser } from '../services/api';
import { EXCHANGE_COLORS } from '../theme';
import { CoinIcon } from './CoinIcon';

export interface AuthViewProps {
  initialMessage?: string | null;
  onAuthenticated: (accessToken: string, signingKey: string, user: AuthUser) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ initialMessage, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialMessage ?? null);

  const handleModeChange = (_: React.SyntheticEvent, next: 'login' | 'register') => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedUser = username.trim();
    if (trimmedUser.length < 3 || trimmedUser.length > 32) {
      setError('用户名长度需在 3 到 32 个字符之间');
      return;
    }
    if (password.length < 6 || password.length > 128) {
      setError('密码长度需在 6 到 128 个字符之间');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await registerAccount(trimmedUser, password);
      }
      const loginRes = await loginAccount(trimmedUser, password);
      onAuthenticated(loginRes.accessToken, loginRes.signingKey, loginRes.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : '操作失败，请稍后重试');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
        py: 4,
        background: `radial-gradient(ellipse 80% 50% at 50% -10%, rgba(240, 185, 11, 0.12), transparent 60%),
                     radial-gradient(ellipse 60% 40% at 90% 90%, rgba(14, 203, 129, 0.08), transparent 55%),
                     ${EXCHANGE_COLORS.bgPage}`,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 440,
          p: { xs: 3, sm: 4 },
          borderRadius: 3,
          backgroundColor: EXCHANGE_COLORS.bgSurface,
          border: `1px solid ${EXCHANGE_COLORS.border}`,
        }}
      >
        <Stack spacing={3}>
          {/* Brand Header */}
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <rect width="32" height="32" rx="8" fill="#1B2029" />
                <path
                  d="M16 5L25 10.5V21.5L16 27L7 21.5V10.5L16 5Z"
                  stroke="#F0B90B"
                  strokeWidth="2.2"
                />
                <path d="M16 10L21 16L16 22L11 16L16 10Z" fill="#0ECB81" />
              </svg>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.01em' }}>
                  Coin Exchange
                </Typography>
                <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
                  现货模拟交易系统 · 全离线高速撮合
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={-0.75}>
              <CoinIcon asset="BTC" size={24} />
              <CoinIcon asset="ETH" size={24} />
              <CoinIcon asset="USDT" size={24} />
            </Stack>
          </Stack>

          {/* Mode Tabs */}
          <Tabs
            value={mode}
            onChange={handleModeChange}
            variant="fullWidth"
            sx={{
              borderBottom: `1px solid ${EXCHANGE_COLORS.border}`,
              '& .MuiTab-root': {
                fontWeight: 600,
                fontSize: '0.95rem',
                color: EXCHANGE_COLORS.textSecondary,
              },
              '& .Mui-selected': {
                color: EXCHANGE_COLORS.accent,
              },
              '& .MuiTabs-indicator': {
                backgroundColor: EXCHANGE_COLORS.accent,
                height: 2.5,
              },
            }}
          >
            <Tab label="账户登录" value="login" />
            <Tab label="免费注册" value="register" />
          </Tabs>

          {error && (
            <Alert
              severity="error"
              variant="outlined"
              sx={{
                borderColor: 'rgba(246, 70, 93, 0.45)',
                backgroundColor: EXCHANGE_COLORS.downSoft,
                color: EXCHANGE_COLORS.textPrimary,
              }}
            >
              {error}
            </Alert>
          )}

          {/* Semantic form per autofill-sign-in-form & autofill-sign-up-form */}
          <Box
            component="form"
            key={mode}
            onSubmit={handleSubmit}
            noValidate={false}
          >
            <Stack spacing={2.25}>
              <Box>
                <Typography
                  component="label"
                  htmlFor={`${mode}-username`}
                  variant="body2"
                  sx={{ display: 'block', mb: 0.75, fontWeight: 500, color: EXCHANGE_COLORS.textSecondary }}
                >
                  用户名
                </Typography>
                <TextField
                  id={`${mode}-username`}
                  name="username"
                  type="text"
                  fullWidth
                  required
                  size="small"
                  placeholder="请输入 3-32 位用户名"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={submitting}
                  autoComplete="username"
                  inputProps={{
                    spellCheck: false,
                    autoCapitalize: 'none',
                    autoCorrect: 'off',
                    enterKeyHint: 'next',
                    minLength: 3,
                    maxLength: 32,
                  }}
                />
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor={`${mode}-password`}
                  variant="body2"
                  sx={{ display: 'block', mb: 0.75, fontWeight: 500, color: EXCHANGE_COLORS.textSecondary }}
                >
                  密码
                </Typography>
                <TextField
                  id={`${mode}-password`}
                  name={mode === 'login' ? 'current-password' : 'new-password'}
                  type={showPassword ? 'text' : 'password'}
                  fullWidth
                  required
                  size="small"
                  placeholder="请输入至少 6 位密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  inputProps={{
                    enterKeyHint: 'done',
                    minLength: 6,
                    maxLength: 128,
                  }}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label={showPassword ? '隐藏密码' : '显示密码'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          edge="end"
                          size="small"
                          sx={{ color: EXCHANGE_COLORS.textSecondary }}
                        >
                          {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
              </Box>

              {mode === 'register' && (
                <Box
                  sx={{
                    px: 1.5,
                    py: 1.25,
                    borderRadius: 1.5,
                    backgroundColor: EXCHANGE_COLORS.accentSoft,
                    border: '1px solid rgba(240, 185, 11, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.25,
                  }}
                >
                  <CoinIcon asset="USDT" size={22} />
                  <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textPrimary, lineHeight: 1.45 }}>
                    新账户注册即赠 <strong className="tabular-nums">100,000.00 USDT</strong> 模拟交易资金，支持 BTC/USDT 与 ETH/USDT 24 小时实时行情撮合。
                  </Typography>
                </Box>
              )}

              <Button
                type="submit"
                variant="contained"
                color="primary"
                size="large"
                fullWidth
                disabled={submitting}
                sx={{
                  py: 1.2,
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  color: '#0B0E11',
                  backgroundColor: EXCHANGE_COLORS.accent,
                  '&:hover': {
                    backgroundColor: '#F5C428',
                  },
                }}
              >
                {submitting ? (
                  <CircularProgress size={22} sx={{ color: '#0B0E11' }} />
                ) : mode === 'login' ? (
                  '登录交易大厅'
                ) : (
                  '注册并进入交易大厅'
                )}
              </Button>
            </Stack>
          </Box>

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ pt: 1.5, borderTop: `1px solid ${EXCHANGE_COLORS.border}` }}
          >
            <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
              REST 鉴权 · Protobuf WebSocket 实时行情
            </Typography>
            <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.up, fontWeight: 600 }}>
              OFFLINE READY
            </Typography>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
};
