import React from 'react';
import {
  Box,
  Button,
  Chip,
  FormControl,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { OrderSide, OrderStatus, OrderType, type IOrder } from '../proto/codec';
import { EXCHANGE_COLORS } from '../theme';
import {
  formatPrice,
  formatQuantity,
  formatTimestamp,
  getBaseAsset,
  TRADING_PAIRS,
  type TradingSymbol,
} from '../utils/format';
import { CoinIcon } from './CoinIcon';

export interface OrderFilterState {
  symbol: '' | TradingSymbol;
  side: number; // 0 = all, 1 = buy, 2 = sell
}

export interface OrderHistoryProps {
  orders: IOrder[];
  total: number;
  loading: boolean;
  filter: OrderFilterState;
  onFilterChange: (next: OrderFilterState) => void;
  onRefresh: () => void;
  onCancelOrder: (orderId: number) => Promise<void>;
  cancelingId: number | null;
}

export const OrderHistory: React.FC<OrderHistoryProps> = ({
  orders,
  total,
  loading,
  filter,
  onFilterChange,
  onRefresh,
  onCancelOrder,
  cancelingId,
}) => {
  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: 2,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header & Multi-Condition Filter Bar */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        rowGap={1}
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: `1px solid ${EXCHANGE_COLORS.border}`,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography id="orders-table-title" variant="subtitle2" sx={{ fontWeight: 700 }}>
            历史订单与当前委托
          </Typography>
          <Chip
            size="small"
            label={`${total} 笔`}
            sx={{
              height: 22,
              fontSize: '0.72rem',
              backgroundColor: EXCHANGE_COLORS.bgElevated,
              color: EXCHANGE_COLORS.textSecondary,
            }}
          />
        </Stack>

        <Stack direction="row" alignItems="center" spacing={1.25} flexWrap="wrap">
          {/* Trading Pair Filter */}
          <FormControl size="small" sx={{ minWidth: 138 }}>
            <Select
              aria-label="按交易对筛选"
              value={filter.symbol}
              displayEmpty
              onChange={(e) =>
                onFilterChange({
                  ...filter,
                  symbol: e.target.value as '' | TradingSymbol,
                })
              }
              sx={{
                fontSize: '0.8rem',
                height: 32,
                backgroundColor: EXCHANGE_COLORS.bgElevated,
              }}
            >
              <MenuItem value="">全部交易对</MenuItem>
              {TRADING_PAIRS.map((sym) => (
                <MenuItem key={sym} value={sym}>
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <CoinIcon asset={getBaseAsset(sym)} size={16} />
                    <span>{sym}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Buy / Sell Side Filter */}
          <FormControl size="small" sx={{ minWidth: 112 }}>
            <Select
              aria-label="按买卖方向筛选"
              value={filter.side}
              onChange={(e) =>
                onFilterChange({
                  ...filter,
                  side: Number(e.target.value),
                })
              }
              sx={{
                fontSize: '0.8rem',
                height: 32,
                backgroundColor: EXCHANGE_COLORS.bgElevated,
              }}
            >
              <MenuItem value={OrderSide.ORDER_SIDE_UNSPECIFIED}>全部方向</MenuItem>
              <MenuItem value={OrderSide.ORDER_SIDE_BUY}>
                <Typography component="span" sx={{ color: EXCHANGE_COLORS.up, fontWeight: 600, fontSize: '0.82rem' }}>
                  仅买入
                </Typography>
              </MenuItem>
              <MenuItem value={OrderSide.ORDER_SIDE_SELL}>
                <Typography component="span" sx={{ color: EXCHANGE_COLORS.down, fontWeight: 600, fontSize: '0.82rem' }}>
                  仅卖出
                </Typography>
              </MenuItem>
            </Select>
          </FormControl>

          <Tooltip title="刷新订单列表">
            <IconButton
              size="small"
              onClick={onRefresh}
              disabled={loading}
              aria-label="刷新订单列表"
              sx={{
                border: `1px solid ${EXCHANGE_COLORS.border}`,
                borderRadius: 1.5,
                color: EXCHANGE_COLORS.textSecondary,
                '&:hover': { color: EXCHANGE_COLORS.accent, borderColor: EXCHANGE_COLORS.accent },
              }}
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {/* Accessible Responsive Scrollable Table */}
      <Box
        tabIndex={0}
        role="region"
        aria-labelledby="orders-table-title"
        className="responsive-table-wrapper exchange-scroller"
        sx={{ maxHeight: 340 }}
      >
        <table className="responsive-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>交易对</th>
              <th>类型</th>
              <th>方向</th>
              <th>委托价 (USDT)</th>
              <th>成交均价 (USDT)</th>
              <th>数量</th>
              <th>总额 (USDT)</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '32px 16px', color: EXCHANGE_COLORS.textSecondary }}>
                  {loading ? '正在加载订单记录...' : '暂无符合筛选条件的订单记录'}
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const isBuy = order.side === OrderSide.ORDER_SIDE_BUY;
                const isMarket = order.type === OrderType.ORDER_TYPE_MARKET;
                const isOpen = order.status === OrderStatus.ORDER_STATUS_OPEN;
                const isFilled = order.status === OrderStatus.ORDER_STATUS_FILLED;
                const sym = (order.symbol ?? 'BTC/USDT') as TradingSymbol;
                const base = getBaseAsset(sym);
                const orderId = Number(order.id ?? 0);

                return (
                  <tr key={orderId}>
                    <td data-label="时间" className="tabular-nums" style={{ color: EXCHANGE_COLORS.textSecondary }}>
                      {formatTimestamp(Number(order.createdAt ?? 0))}
                    </td>
                    <td data-label="交易对">
                      <Stack direction="row" alignItems="center" spacing={0.75}>
                        <CoinIcon asset={base} size={18} />
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                          {sym}
                        </Typography>
                      </Stack>
                    </td>
                    <td data-label="类型">{isMarket ? '市价' : '限价'}</td>
                    <td data-label="方向">
                      <Chip
                        size="small"
                        label={isBuy ? '买入' : '卖出'}
                        sx={{
                          height: 22,
                          fontSize: '0.72rem',
                          color: isBuy ? EXCHANGE_COLORS.up : EXCHANGE_COLORS.down,
                          backgroundColor: isBuy ? EXCHANGE_COLORS.upSoft : EXCHANGE_COLORS.downSoft,
                        }}
                      />
                    </td>
                    <td data-label="委托价 (USDT)" className="tabular-nums">
                      {isMarket ? '市价' : formatPrice(order.price, 2)}
                    </td>
                    <td data-label="成交均价 (USDT)" className="tabular-nums">
                      {isFilled ? formatPrice(order.executedPrice, 2) : '--'}
                    </td>
                    <td data-label="数量" className="tabular-nums">
                      {formatQuantity(order.quantity, 6)} {base}
                    </td>
                    <td data-label="总额 (USDT)" className="tabular-nums" style={{ fontWeight: 600 }}>
                      {formatPrice(order.totalUsdt, 2)}
                    </td>
                    <td data-label="状态">
                      <Chip
                        size="small"
                        label={isFilled ? '已成交' : isOpen ? '挂单中' : '已撤单'}
                        sx={{
                          height: 22,
                          fontSize: '0.72rem',
                          color: isFilled
                            ? EXCHANGE_COLORS.up
                            : isOpen
                              ? EXCHANGE_COLORS.accent
                              : EXCHANGE_COLORS.textSecondary,
                          backgroundColor: isFilled
                            ? EXCHANGE_COLORS.upSoft
                            : isOpen
                              ? EXCHANGE_COLORS.accentSoft
                              : EXCHANGE_COLORS.bgElevated,
                        }}
                      />
                    </td>
                    <td data-label="操作">
                      {isOpen ? (
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={cancelingId === orderId}
                          onClick={() => onCancelOrder(orderId)}
                          sx={{
                            minWidth: 56,
                            py: 0.2,
                            px: 1,
                            fontSize: '0.74rem',
                            borderColor: 'rgba(246, 70, 93, 0.5)',
                            color: EXCHANGE_COLORS.down,
                            '&:hover': {
                              borderColor: EXCHANGE_COLORS.down,
                              backgroundColor: EXCHANGE_COLORS.downSoft,
                            },
                          }}
                        >
                          {cancelingId === orderId ? '撤单中' : '撤单'}
                        </Button>
                      ) : (
                        <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
                          —
                        </Typography>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Box>
    </Paper>
  );
};
