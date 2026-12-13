import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Snackbar, Stack } from '@mui/material';
import { AccountView } from './components/AccountView';
import { AuthView } from './components/AuthView';
import { HeaderBar, type ActivePage } from './components/HeaderBar';
import { KlineChart } from './components/KlineChart';
import { MarketBar } from './components/MarketBar';
import { OrderHistory, type OrderFilterState } from './components/OrderHistory';
import { OrderPanel } from './components/OrderPanel';
import {
  OrderSide,
  OrderStatus,
  type IBalance,
  type IKline,
  type IMarketTicker,
  type IOrder,
} from './proto/codec';
import type { AuthUser } from './services/api';
import { ExchangeWsClient, type WsConnectionState } from './services/wsClient';
import { EXCHANGE_COLORS } from './theme';
import { formatPrice, TRADING_PAIRS, type TradingSymbol } from './utils/format';

const STORAGE_TOKEN_KEY = 'coin_exchange_access_token';
const STORAGE_SIGNING_KEY = 'coin_exchange_signing_key';
const STORAGE_USER_KEY = 'coin_exchange_user';

interface SessionState {
  accessToken: string;
  signingKey: string;
  user: AuthUser;
}

function loadSavedSession(): SessionState | null {
  try {
    const token = localStorage.getItem(STORAGE_TOKEN_KEY);
    const signingKey = localStorage.getItem(STORAGE_SIGNING_KEY);
    const rawUser = localStorage.getItem(STORAGE_USER_KEY);
    if (!token || !signingKey || !rawUser) return null;
    const user = JSON.parse(rawUser) as AuthUser;
    if (!user || typeof user.id !== 'number' || typeof user.username !== 'string') {
      return null;
    }
    return { accessToken: token, signingKey, user };
  } catch {
    return null;
  }
}

export const App: React.FC = () => {
  const [session, setSession] = useState<SessionState | null>(() => loadSavedSession());
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<ActivePage>('trade');
  const [activeSymbol, setActiveSymbol] = useState<TradingSymbol>('BTC/USDT');

  const [wsState, setWsState] = useState<WsConnectionState>('disconnected');
  const [tickers, setTickers] = useState<Record<string, IMarketTicker>>({});
  const [candles, setCandles] = useState<IKline[]>([]);
  const [latestCandle, setLatestCandle] = useState<IKline | null>(null);
  const [klinesLoading, setKlinesLoading] = useState(false);

  const [balances, setBalances] = useState<IBalance[]>([]);
  const [orders, setOrders] = useState<IOrder[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [cancelingId, setCancelingId] = useState<number | null>(null);
  const [orderFilter, setOrderFilter] = useState<OrderFilterState>({
    symbol: '',
    side: OrderSide.ORDER_SIDE_UNSPECIFIED,
  });

  const [toast, setToast] = useState<{ open: boolean; severity: 'success' | 'info' | 'error'; message: string }>({
    open: false,
    severity: 'success',
    message: '',
  });

  const activeSymbolRef = useRef<TradingSymbol>(activeSymbol);
  activeSymbolRef.current = activeSymbol;

  const orderFilterRef = useRef<OrderFilterState>(orderFilter);
  orderFilterRef.current = orderFilter;

  const wsClientRef = useRef<ExchangeWsClient | null>(null);

  const showToast = useCallback((severity: 'success' | 'info' | 'error', message: string) => {
    setToast({ open: true, severity, message });
  }, []);

  const clearSession = useCallback((notice?: string) => {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_SIGNING_KEY);
    localStorage.removeItem(STORAGE_USER_KEY);
    wsClientRef.current?.disconnect();
    setSession(null);
    setWsState('disconnected');
    setBalances([]);
    setOrders([]);
    setOrdersTotal(0);
    setCandles([]);
    setLatestCandle(null);
    setAuthNotice(notice ?? null);
  }, []);

  const fetchOrders = useCallback(async (filter: OrderFilterState) => {
    const client = wsClientRef.current;
    if (!client || client.getState() !== 'connected') return;
    setOrdersLoading(true);
    try {
      const res = await client.getOrders({
        symbol: filter.symbol,
        side: filter.side,
        limit: 100,
        offset: 0,
      });
      setOrders(res.orders);
      setOrdersTotal(res.total);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '加载订单失败');
    } finally {
      setOrdersLoading(false);
    }
  }, [showToast]);

  const fetchKlines = useCallback(async (sym: TradingSymbol) => {
    const client = wsClientRef.current;
    if (!client || client.getState() !== 'connected') return;
    setKlinesLoading(true);
    try {
      const res = await client.getKlines(sym, 360);
      if (activeSymbolRef.current !== sym) return;
      setCandles(res.candles);
      setLatestCandle(res.candles.length > 0 ? res.candles[res.candles.length - 1] : null);
      if (res.ticker && res.ticker.symbol) {
        setTickers((prev) => ({ ...prev, [res.ticker!.symbol!]: res.ticker! }));
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '加载 K 线失败');
    } finally {
      setKlinesLoading(false);
    }
  }, [showToast]);

  // Establish and manage WebSocket connection tied to active session
  useEffect(() => {
    if (!session) return;

    const client = new ExchangeWsClient({
      onStateChange: (nextState) => {
        setWsState(nextState);
      },
      onAuthFailed: (reason) => {
        clearSession(reason);
      },
      onMarketOverview: (list) => {
        setTickers((prev) => {
          const next = { ...prev };
          for (const tk of list) {
            if (tk.symbol) next[tk.symbol] = tk;
          }
          return next;
        });
      },
      onTick: (tick) => {
        if (tick.ticker?.symbol) {
          setTickers((prev) => ({ ...prev, [tick.ticker.symbol!]: tick.ticker }));
        }
        if (tick.symbol === activeSymbolRef.current) {
          setLatestCandle(tick.currentKline);
        }
      },
      onOrderUpdate: (evt) => {
        setBalances(evt.balances);
        if (evt.order.status === OrderStatus.ORDER_STATUS_FILLED) {
          const sideLabel = evt.order.side === OrderSide.ORDER_SIDE_BUY ? '买入' : '卖出';
          showToast(
            'success',
            `限价单已成交：${sideLabel} ${evt.order.quantity} ${evt.order.symbol} @ ${formatPrice(evt.order.executedPrice, 2)} USDT`
          );
        }
        fetchOrders(orderFilterRef.current);
      },
    });

    wsClientRef.current = client;
    client.connect(session.accessToken, session.signingKey);

    return () => {
      client.disconnect();
      wsClientRef.current = null;
    };
  }, [session, clearSession, showToast, fetchOrders]);

  // Bootstrap market subscription, balances, K-lines, and orders whenever WS authenticates
  useEffect(() => {
    if (wsState !== 'connected') return;
    const client = wsClientRef.current;
    if (!client) return;

    let cancelled = false;
    (async () => {
      try {
        const overview = await client.subscribeMarket([...TRADING_PAIRS]);
        if (cancelled) return;
        setTickers((prev) => {
          const next = { ...prev };
          for (const tk of overview) {
            if (tk.symbol) next[tk.symbol] = tk;
          }
          return next;
        });

        const balRes = await client.getBalances();
        if (cancelled) return;
        setBalances(balRes.balances);

        await Promise.all([
          fetchKlines(activeSymbolRef.current),
          fetchOrders(orderFilterRef.current),
        ]);
      } catch (err) {
        if (!cancelled) {
          showToast('error', err instanceof Error ? err.message : '初始化交易数据失败');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [wsState, fetchKlines, fetchOrders, showToast]);

  // Refetch K-lines when switching symbol
  useEffect(() => {
    if (wsState !== 'connected') return;
    fetchKlines(activeSymbol);
  }, [activeSymbol, wsState, fetchKlines]);

  // Refetch orders when filter changes
  useEffect(() => {
    if (wsState !== 'connected') return;
    fetchOrders(orderFilter);
  }, [orderFilter, wsState, fetchOrders]);

  // Real-time total USDT equity recomputed on every 1s price tick
  const liveTotalEquityUsdt = useMemo(() => {
    const btcPrice = tickers['BTC/USDT']?.lastPrice ?? balances.find((b) => b.asset === 'BTC')?.priceUsdt ?? 0;
    const ethPrice = tickers['ETH/USDT']?.lastPrice ?? balances.find((b) => b.asset === 'ETH')?.priceUsdt ?? 0;

    return balances.reduce((sum, b) => {
      const total = Number(b.available ?? 0) + Number(b.locked ?? 0);
      if (b.asset === 'USDT') return sum + total;
      if (b.asset === 'BTC') return sum + total * btcPrice;
      if (b.asset === 'ETH') return sum + total * ethPrice;
      return sum;
    }, 0);
  }, [balances, tickers]);

  const handleAuthenticated = (accessToken: string, signingKey: string, user: AuthUser) => {
    localStorage.setItem(STORAGE_TOKEN_KEY, accessToken);
    localStorage.setItem(STORAGE_SIGNING_KEY, signingKey);
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    setAuthNotice(null);
    setSession({ accessToken, signingKey, user });
  };

  const handlePlaceOrder = async (params: {
    symbol: TradingSymbol;
    side: number;
    type: number;
    quantity: number;
    price?: number;
  }) => {
    const client = wsClientRef.current;
    if (!client) throw new Error('交易连接未就绪');
    const res = await client.placeOrder(params);
    setBalances(res.balances);
    const sideText = res.order.side === OrderSide.ORDER_SIDE_BUY ? '买入' : '卖出';
    const statusText =
      res.order.status === OrderStatus.ORDER_STATUS_FILLED
        ? `已成交 @ ${formatPrice(res.order.executedPrice, 2)} USDT`
        : `限价挂单已提交 @ ${formatPrice(res.order.price, 2)} USDT`;
    showToast('success', `${sideText} ${res.order.symbol} ${statusText}`);
    await fetchOrders(orderFilter);
  };

  const handleCancelOrder = async (orderId: number) => {
    const client = wsClientRef.current;
    if (!client) return;
    setCancelingId(orderId);
    try {
      const res = await client.cancelOrder(orderId);
      setBalances(res.balances);
      showToast('info', `委托单 #${orderId} 已撤销，冻结资产已退回可用余额`);
      await fetchOrders(orderFilter);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '撤单失败');
    } finally {
      setCancelingId(null);
    }
  };

  const handleJumpToTrade = (sym: TradingSymbol) => {
    setActiveSymbol(sym);
    setActivePage('trade');
  };

  if (!session) {
    return <AuthView initialMessage={authNotice} onAuthenticated={handleAuthenticated} />;
  }

  const activeLastPrice = tickers[activeSymbol]?.lastPrice ?? 0;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: EXCHANGE_COLORS.bgPage,
      }}
    >
      <HeaderBar
        username={session.user.username}
        activePage={activePage}
        onChangePage={setActivePage}
        totalEquityUsdt={liveTotalEquityUsdt}
        wsState={wsState}
        onLogout={() => clearSession()}
      />

      <Box
        component="main"
        sx={{
          flex: 1,
          p: { xs: 1.5, md: 2 },
          maxWidth: 1680,
          width: '100%',
          mx: 'auto',
        }}
      >
        {activePage === 'trade' ? (
          <Stack spacing={1.75}>
            {/* Top Pair Switcher & 24h Market Stats */}
            <MarketBar
              activeSymbol={activeSymbol}
              onSelectSymbol={setActiveSymbol}
              tickers={tickers}
            />

            {/* Middle K-Line Chart + Right Buy/Sell Order Panel */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 360px' },
                gap: 1.75,
                alignItems: 'stretch',
              }}
            >
              <KlineChart
                symbol={activeSymbol}
                candles={candles}
                latestCandle={latestCandle}
                loading={klinesLoading}
              />
              <OrderPanel
                symbol={activeSymbol}
                lastPrice={activeLastPrice}
                balances={balances}
                connected={wsState === 'connected'}
                onPlaceOrder={handlePlaceOrder}
              />
            </Box>

            {/* Bottom Filterable Order History */}
            <OrderHistory
              orders={orders}
              total={ordersTotal}
              loading={ordersLoading}
              filter={orderFilter}
              onFilterChange={setOrderFilter}
              onRefresh={() => fetchOrders(orderFilter)}
              onCancelOrder={handleCancelOrder}
              cancelingId={cancelingId}
            />
          </Stack>
        ) : (
          <AccountView
            balances={balances}
            tickers={tickers}
            onJumpToTrade={handleJumpToTrade}
          />
        )}
      </Box>

      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ fontWeight: 600 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};
