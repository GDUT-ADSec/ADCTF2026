import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  Paper,
  Slider,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { OrderSide, OrderType, type IBalance } from '../proto/codec';
import { EXCHANGE_COLORS } from '../theme';
import {
  floorToPrecision,
  formatPrice,
  formatQuantity,
  getBaseAsset,
  type TradingSymbol,
} from '../utils/format';
import { CoinIcon } from './CoinIcon';

export interface OrderPanelProps {
  symbol: TradingSymbol;
  lastPrice: number;
  balances: IBalance[];
  connected: boolean;
  onPlaceOrder: (params: {
    symbol: TradingSymbol;
    side: number;
    type: number;
    quantity: number;
    price?: number;
  }) => Promise<void>;
}

const QUICK_PERCENTS = [25, 50, 75, 100];
const MIN_QTY = 0.0001;
const MAX_QTY = 1_000_000;
const MIN_PRICE = 0.01;
const MAX_PRICE = 10_000_000;
const MIN_TOTAL_USDT = 0.01;

export const OrderPanel: React.FC<OrderPanelProps> = ({
  symbol,
  lastPrice,
  balances,
  connected,
  onPlaceOrder,
}) => {
  const baseAsset = getBaseAsset(symbol);
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [limitPriceInput, setLimitPriceInput] = useState('');
  const [quantityInput, setQuantityInput] = useState('');
  const [percent, setPercent] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset quantity & prefill limit price when trading pair changes
  useEffect(() => {
    setQuantityInput('');
    setPercent(0);
    setSubmitError(null);
    if (lastPrice > 0) {
      setLimitPriceInput(lastPrice.toFixed(2));
    }
  }, [symbol]);

  // Prefill limit price when switching into LIMIT mode if empty
  useEffect(() => {
    if (orderType === 'LIMIT' && !limitPriceInput && lastPrice > 0) {
      setLimitPriceInput(lastPrice.toFixed(2));
    }
  }, [orderType, lastPrice, limitPriceInput]);

  const availableUsdt = useMemo(() => {
    const row = balances.find((b) => b.asset === 'USDT');
    return Number(row?.available ?? 0);
  }, [balances]);

  const availableBase = useMemo(() => {
    const row = balances.find((b) => b.asset === baseAsset);
    return Number(row?.available ?? 0);
  }, [balances, baseAsset]);

  const parsedLimitPrice = Number(limitPriceInput);
  const effectivePrice = orderType === 'MARKET' ? lastPrice : parsedLimitPrice;
  const parsedQty = Number(quantityInput);

  const estimatedTotalUsdt =
    Number.isFinite(parsedQty) && parsedQty > 0 && Number.isFinite(effectivePrice) && effectivePrice > 0
      ? parsedQty * effectivePrice
      : 0;

  // Real-time funds overflow & bounds validation
  const validation = useMemo(() => {
    if (!quantityInput.trim()) {
      return { valid: false, warning: null as string | null, isOverflow: false };
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      return { valid: false, warning: '请输入有效的下单数量', isOverflow: false };
    }
    if (parsedQty < MIN_QTY) {
      return { valid: false, warning: `最小下单数量为 ${MIN_QTY} ${baseAsset}`, isOverflow: false };
    }
    if (parsedQty > MAX_QTY) {
      return { valid: false, warning: `下单数量超过单笔上限 (${MAX_QTY} ${baseAsset})`, isOverflow: true };
    }

    if (orderType === 'LIMIT') {
      if (!limitPriceInput.trim() || !Number.isFinite(parsedLimitPrice) || parsedLimitPrice < MIN_PRICE) {
        return { valid: false, warning: `请输入有效限价（≥ ${MIN_PRICE} USDT）`, isOverflow: false };
      }
      if (parsedLimitPrice > MAX_PRICE) {
        return { valid: false, warning: `委托价格超过上限 (${MAX_PRICE} USDT)`, isOverflow: true };
      }
    } else if (!Number.isFinite(lastPrice) || lastPrice <= 0) {
      return { valid: false, warning: '正在等待最新市场行情...', isOverflow: false };
    }

    if (!Number.isFinite(estimatedTotalUsdt) || estimatedTotalUsdt < MIN_TOTAL_USDT) {
      return { valid: false, warning: `最小下单金额为 ${MIN_TOTAL_USDT} USDT`, isOverflow: false };
    }

    if (side === 'BUY' && estimatedTotalUsdt > availableUsdt + 1e-8) {
      return {
        valid: false,
        warning: `预计成交额 (${formatPrice(estimatedTotalUsdt, 2)} USDT) 超出可用余额 (${formatPrice(availableUsdt, 2)} USDT)，已阻止资金溢出`,
        isOverflow: true,
      };
    }

    if (side === 'SELL' && parsedQty > availableBase + 1e-8) {
      return {
        valid: false,
        warning: `卖出数量 (${formatQuantity(parsedQty, 6)} ${baseAsset}) 超出可用余额 (${formatQuantity(availableBase, 6)} ${baseAsset})，已阻止资金溢出`,
        isOverflow: true,
      };
    }

    return { valid: true, warning: null as string | null, isOverflow: false };
  }, [
    quantityInput,
    parsedQty,
    baseAsset,
    orderType,
    limitPriceInput,
    parsedLimitPrice,
    lastPrice,
    estimatedTotalUsdt,
    side,
    availableUsdt,
    availableBase,
  ]);

  const applyPercent = (pct: number) => {
    setPercent(pct);
    setSubmitError(null);
    if (pct <= 0) {
      setQuantityInput('');
      return;
    }

    if (side === 'BUY') {
      const priceRef = orderType === 'MARKET' ? lastPrice : parsedLimitPrice;
      if (!Number.isFinite(priceRef) || priceRef <= 0 || availableUsdt <= 0) {
        setQuantityInput('0');
        return;
      }
      // Leave tiny 0.2% slippage buffer on 100% Market Buy so 1s live tick won't overdraft
      const ratio = orderType === 'MARKET' && pct === 100 ? 0.998 : pct / 100;
      const qty = floorToPrecision((availableUsdt * ratio) / priceRef, 6);
      setQuantityInput(qty > 0 ? String(qty) : '0');
    } else {
      if (availableBase <= 0) {
        setQuantityInput('0');
        return;
      }
      const qty = floorToPrecision((availableBase * pct) / 100, 6);
      setQuantityInput(qty > 0 ? String(qty) : '0');
    }
  };

  const handleSideChange = (nextSide: 'BUY' | 'SELL') => {
    setSide(nextSide);
    setQuantityInput('');
    setPercent(0);
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.valid || submitting || !connected) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      await onPlaceOrder({
        symbol,
        side: side === 'BUY' ? OrderSide.ORDER_SIDE_BUY : OrderSide.ORDER_SIDE_SELL,
        type: orderType === 'MARKET' ? OrderType.ORDER_TYPE_MARKET : OrderType.ORDER_TYPE_LIMIT,
        quantity: parsedQty,
        price: orderType === 'LIMIT' ? parsedLimitPrice : undefined,
      });
      setQuantityInput('');
      setPercent(0);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '下单失败');
    } finally {
      setSubmitting(false);
    }
  };

  const isBuy = side === 'BUY';
  const activeColor = isBuy ? EXCHANGE_COLORS.up : EXCHANGE_COLORS.down;
  const activeHover = isBuy ? EXCHANGE_COLORS.upHover : EXCHANGE_COLORS.downHover;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 2,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Buy / Sell Segmented Toggle */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 0.75,
          p: 0.5,
          borderRadius: 1.5,
          backgroundColor: EXCHANGE_COLORS.bgElevated,
          mb: 1.5,
        }}
      >
        <Button
          size="small"
          onClick={() => handleSideChange('BUY')}
          aria-pressed={isBuy}
          sx={{
            py: 0.85,
            borderRadius: 1.25,
            fontWeight: 700,
            backgroundColor: isBuy ? EXCHANGE_COLORS.up : 'transparent',
            color: isBuy ? '#061A12' : EXCHANGE_COLORS.textSecondary,
            '&:hover': {
              backgroundColor: isBuy ? EXCHANGE_COLORS.upHover : 'rgba(255,255,255,0.04)',
              color: isBuy ? '#061A12' : EXCHANGE_COLORS.textPrimary,
            },
          }}
        >
          买入 {baseAsset}
        </Button>
        <Button
          size="small"
          onClick={() => handleSideChange('SELL')}
          aria-pressed={!isBuy}
          sx={{
            py: 0.85,
            borderRadius: 1.25,
            fontWeight: 700,
            backgroundColor: !isBuy ? EXCHANGE_COLORS.down : 'transparent',
            color: !isBuy ? '#FFFFFF' : EXCHANGE_COLORS.textSecondary,
            '&:hover': {
              backgroundColor: !isBuy ? EXCHANGE_COLORS.downHover : 'rgba(255,255,255,0.04)',
              color: !isBuy ? '#FFFFFF' : EXCHANGE_COLORS.textPrimary,
            },
          }}
        >
          卖出 {baseAsset}
        </Button>
      </Box>

      {/* Order Type Tabs */}
      <Tabs
        value={orderType}
        onChange={(_, v: 'MARKET' | 'LIMIT') => {
          setOrderType(v);
          setSubmitError(null);
          setPercent(0);
        }}
        sx={{
          minHeight: 34,
          mb: 1.75,
          borderBottom: `1px solid ${EXCHANGE_COLORS.border}`,
          '& .MuiTab-root': {
            minHeight: 34,
            py: 0.5,
            px: 1.5,
            fontSize: '0.82rem',
            fontWeight: 600,
            color: EXCHANGE_COLORS.textSecondary,
          },
          '& .Mui-selected': {
            color: EXCHANGE_COLORS.accent,
          },
          '& .MuiTabs-indicator': {
            backgroundColor: EXCHANGE_COLORS.accent,
          },
        }}
      >
        <Tab label="市价委托" value="MARKET" />
        <Tab label="限价委托" value="LIMIT" />
      </Tabs>

      {/* Available Balance Row */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 1.75 }}
      >
        <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
          可用余额
        </Typography>
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <CoinIcon asset={isBuy ? 'USDT' : baseAsset} size={16} />
          <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
            {isBuy
              ? `${formatPrice(availableUsdt, 2)} USDT`
              : `${formatQuantity(availableBase, 6)} ${baseAsset}`}
          </Typography>
        </Stack>
      </Stack>

      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, flex: 1 }}>
        {/* Price Field */}
        <Box>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
            <Typography
              component="label"
              htmlFor="order-price-input"
              variant="caption"
              sx={{ color: EXCHANGE_COLORS.textSecondary }}
            >
              委托价格
            </Typography>
            {orderType === 'LIMIT' && lastPrice > 0 && (
              <Button
                size="small"
                onClick={() => setLimitPriceInput(lastPrice.toFixed(2))}
                sx={{
                  minWidth: 'auto',
                  p: 0,
                  fontSize: '0.72rem',
                  color: EXCHANGE_COLORS.accent,
                  '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
                }}
              >
                填入最新价 ({formatPrice(lastPrice, 2)})
              </Button>
            )}
          </Stack>

          {orderType === 'MARKET' ? (
            <TextField
              id="order-price-input"
              fullWidth
              size="small"
              disabled
              value={`最优市价 ≈ ${formatPrice(lastPrice, 2)}`}
              InputProps={{
                className: 'tabular-nums',
                endAdornment: (
                  <InputAdornment position="end">
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <CoinIcon asset="USDT" size={16} />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: EXCHANGE_COLORS.textSecondary }}>
                        USDT
                      </Typography>
                    </Stack>
                  </InputAdornment>
                ),
              }}
            />
          ) : (
            <TextField
              id="order-price-input"
              name="price"
              fullWidth
              size="small"
              type="number"
              placeholder="输入限价价格"
              value={limitPriceInput}
              onChange={(e) => {
                setLimitPriceInput(e.target.value);
                setPercent(0);
                setSubmitError(null);
              }}
              inputProps={{
                step: 'any',
                min: MIN_PRICE,
                max: MAX_PRICE,
                inputMode: 'decimal',
              }}
              InputProps={{
                className: 'tabular-nums',
                endAdornment: (
                  <InputAdornment position="end">
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <CoinIcon asset="USDT" size={16} />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: EXCHANGE_COLORS.textSecondary }}>
                        USDT
                      </Typography>
                    </Stack>
                  </InputAdornment>
                ),
              }}
            />
          )}
        </Box>

        {/* Quantity Field */}
        <Box>
          <Typography
            component="label"
            htmlFor="order-qty-input"
            variant="caption"
            sx={{ color: EXCHANGE_COLORS.textSecondary, display: 'block', mb: 0.5 }}
          >
            委托数量
          </Typography>
          <TextField
            id="order-qty-input"
            name="quantity"
            fullWidth
            size="small"
            type="number"
            placeholder={`最小 ${MIN_QTY}`}
            value={quantityInput}
            onChange={(e) => {
              setQuantityInput(e.target.value);
              setPercent(0);
              setSubmitError(null);
            }}
            inputProps={{
              step: 'any',
              min: MIN_QTY,
              max: MAX_QTY,
              inputMode: 'decimal',
            }}
            InputProps={{
              className: 'tabular-nums',
              endAdornment: (
                <InputAdornment position="end">
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <CoinIcon asset={baseAsset} size={16} />
                    <Typography variant="caption" sx={{ fontWeight: 600, color: EXCHANGE_COLORS.textSecondary }}>
                      {baseAsset}
                    </Typography>
                  </Stack>
                </InputAdornment>
              ),
            }}
          />
        </Box>

        {/* Position Ratio Slider & Quick Buttons */}
        <Box sx={{ px: 0.5 }}>
          <Slider
            size="small"
            value={percent}
            min={0}
            max={100}
            step={5}
            onChange={(_, val) => applyPercent(Array.isArray(val) ? val[0] : val)}
            aria-label="仓位比例"
            sx={{
              color: activeColor,
              py: 1,
              '& .MuiSlider-rail': {
                backgroundColor: EXCHANGE_COLORS.border,
              },
            }}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.75, mt: 0.25 }}>
            {QUICK_PERCENTS.map((p) => {
              const active = percent === p;
              return (
                <Button
                  key={p}
                  type="button"
                  size="small"
                  onClick={() => applyPercent(p)}
                  sx={{
                    py: 0.35,
                    minWidth: 0,
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    borderRadius: 1,
                    border: `1px solid ${active ? activeColor : EXCHANGE_COLORS.border}`,
                    backgroundColor: active
                      ? isBuy
                        ? EXCHANGE_COLORS.upSoft
                        : EXCHANGE_COLORS.downSoft
                      : EXCHANGE_COLORS.bgElevated,
                    color: active ? activeColor : EXCHANGE_COLORS.textSecondary,
                    '&:hover': {
                      borderColor: activeColor,
                      color: EXCHANGE_COLORS.textPrimary,
                    },
                  }}
                >
                  {p}%
                </Button>
              );
            })}
          </Box>
        </Box>

        {/* Estimated Order Total */}
        <Box
          sx={{
            px: 1.5,
            py: 1.1,
            borderRadius: 1.5,
            backgroundColor: EXCHANGE_COLORS.bgElevated,
            border: `1px solid ${validation.isOverflow ? EXCHANGE_COLORS.down : EXCHANGE_COLORS.border}`,
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
              {orderType === 'MARKET' ? '预计成交额' : '委托总额'}
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0.6}>
              <CoinIcon asset="USDT" size={15} />
              <Typography
                variant="body2"
                className="tabular-nums"
                sx={{
                  fontWeight: 700,
                  color: validation.isOverflow ? EXCHANGE_COLORS.down : EXCHANGE_COLORS.textPrimary,
                }}
              >
                {formatPrice(estimatedTotalUsdt, 2)} USDT
              </Typography>
            </Stack>
          </Stack>
        </Box>

        {/* Overflow / Validation / Server Error Messages */}
        {(validation.warning || submitError) && (
          <Alert
            severity="error"
            variant="outlined"
            sx={{
              py: 0.25,
              px: 1.25,
              fontSize: '0.76rem',
              borderColor: 'rgba(246, 70, 93, 0.5)',
              backgroundColor: EXCHANGE_COLORS.downSoft,
              color: EXCHANGE_COLORS.textPrimary,
              '& .MuiAlert-icon': { fontSize: 18, py: 0.75 },
            }}
          >
            {submitError ?? validation.warning}
          </Alert>
        )}

        {/* Submit Button */}
        <Box sx={{ mt: 'auto', pt: 0.5 }}>
          <Button
            type="submit"
            fullWidth
            size="large"
            variant="contained"
            disabled={!validation.valid || submitting || !connected}
            sx={{
              py: 1.15,
              fontWeight: 700,
              fontSize: '0.94rem',
              backgroundColor: activeColor,
              color: isBuy ? '#061A12' : '#FFFFFF',
              '&:hover': {
                backgroundColor: activeHover,
              },
              '&.Mui-disabled': {
                backgroundColor: '#252C38',
                color: '#636D7A',
              },
            }}
          >
            {submitting ? (
              <CircularProgress size={20} sx={{ color: isBuy ? '#061A12' : '#FFFFFF' }} />
            ) : (
              `${isBuy ? '买入' : '卖出'} ${baseAsset} (${orderType === 'MARKET' ? '市价' : '限价'})`
            )}
          </Button>
          {orderType === 'LIMIT' && (
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                textAlign: 'center',
                mt: 0.75,
                color: EXCHANGE_COLORS.textSecondary,
                fontSize: '0.7rem',
              }}
            >
              价格触及委托价时自动撮合成交，未成交前可随时撤单解冻资金
            </Typography>
          )}
        </Box>
      </Box>
    </Paper>
  );
};
