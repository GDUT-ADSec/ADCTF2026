import {
  decodeServerMessage,
  encodeSignedClientMessage,
  type IBalance,
  type IClientMessage,
  type IKline,
  type IMarketTicker,
  type IOrder,
} from '../proto/codec';
import type { coinexchange } from '../proto/exchange.generated.js';

export type WsConnectionState = 'disconnected' | 'connecting' | 'authenticating' | 'connected';

export interface TickEvent {
  symbol: string;
  price: number;
  currentKline: IKline;
  ticker: IMarketTicker;
  serverTime: number;
}

export interface OrderUpdateEvent {
  order: IOrder;
  balances: IBalance[];
  totalEquityUsdt: number;
}

export interface WsClientHandlers {
  onStateChange?: (state: WsConnectionState) => void;
  onAuthFailed?: (reason: string) => void;
  onMarketOverview?: (tickers: IMarketTicker[]) => void;
  onTick?: (tick: TickEvent) => void;
  onOrderUpdate?: (evt: OrderUpdateEvent) => void;
}

interface PendingRequest {
  resolve: (msg: coinexchange.ServerMessage) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class ExchangeWsClient {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private signingKey: string | null = null;
  private handlers: WsClientHandlers;
  private state: WsConnectionState = 'disconnected';
  private manuallyClosed = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private reqCounter = 0;
  private pending = new Map<string, PendingRequest>();

  constructor(handlers: WsClientHandlers) {
    this.handlers = handlers;
  }

  updateHandlers(handlers: WsClientHandlers): void {
    this.handlers = handlers;
  }

  private setState(next: WsConnectionState): void {
    if (this.state !== next) {
      this.state = next;
      this.handlers.onStateChange?.(next);
    }
  }

  getState(): WsConnectionState {
    return this.state;
  }

  connect(accessToken: string, signingKey: string): void {
    this.disconnect();
    this.token = accessToken;
    this.signingKey = signingKey;
    this.manuallyClosed = false;
    this.reconnectAttempts = 0;
    this.openSocket();
  }

  disconnect(): void {
    this.manuallyClosed = true;
    this.clearTimers();
    this.rejectAllPending(new Error('WebSocket disconnected'));
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close(1000, 'Client disconnect');
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.setState('disconnected');
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private rejectAllPending(err: Error): void {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private openSocket(): void {
    if (!this.token || !this.signingKey || this.manuallyClosed) return;
    this.clearTimers();
    this.setState('connecting');

    const ws = new WebSocket(this.getWsUrl());
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.setState('authenticating');
      this.sendRaw({
        requestId: `auth-${++this.reqCounter}`,
        auth: { accessToken: this.token ?? '' },
      });
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      if (!(event.data instanceof ArrayBuffer)) {
        return;
      }

      let msg: coinexchange.ServerMessage;
      try {
        msg = decodeServerMessage(event.data);
      } catch {
        return;
      }

      this.handleServerMessage(msg);
    };

    ws.onerror = () => {
      // onclose will handle reconnect
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.clearTimers();
      this.rejectAllPending(new Error('WebSocket connection closed'));
      this.setState('disconnected');

      if (!this.manuallyClosed && this.token) {
        const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = setTimeout(() => {
          this.openSocket();
        }, delay);
      }
    };
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
    this.heartbeatTimer = setInterval(() => {
      if (this.state === 'connected' && this.ws?.readyState === WebSocket.OPEN) {
        this.sendRaw({
          requestId: `hb-${++this.reqCounter}`,
          ping: { timestamp: Date.now() },
        });
      }
    }, 25_000);
  }

  private handleServerMessage(msg: coinexchange.ServerMessage): void {
    // Handle initial auth handshake response
    if (msg.payload === 'auth' && msg.auth) {
      if (msg.auth.authenticated) {
        this.reconnectAttempts = 0;
        this.setState('connected');
        this.startHeartbeat();
      } else {
        this.manuallyClosed = true;
        this.disconnect();
        this.handlers.onAuthFailed?.(msg.auth.message || '会话已过期，请重新登录');
      }
      return;
    }

    // Handle auth-stage signature/session rejection before connected
    if (this.state === 'authenticating' && msg.payload === 'error' && msg.error) {
      this.manuallyClosed = true;
      this.disconnect();
      this.handlers.onAuthFailed?.(msg.error.message || '鉴权签名校验失败，请重新登录');
      return;
    }

    // Resolve pending correlated request if present
    if (msg.requestId && this.pending.has(msg.requestId)) {
      const pendingReq = this.pending.get(msg.requestId)!;
      this.pending.delete(msg.requestId);
      clearTimeout(pendingReq.timer);

      if (msg.payload === 'error' && msg.error) {
        pendingReq.reject(new Error(msg.error.message || msg.error.code || '请求失败'));
      } else {
        pendingReq.resolve(msg);
      }
      return;
    }

    // Handle server-initiated pushes
    if (msg.payload === 'marketOverview' && msg.marketOverview) {
      this.handlers.onMarketOverview?.(msg.marketOverview.tickers ?? []);
      return;
    }

    if (msg.payload === 'tick' && msg.tick && msg.tick.currentKline && msg.tick.ticker) {
      this.handlers.onTick?.({
        symbol: msg.tick.symbol ?? '',
        price: msg.tick.price ?? 0,
        currentKline: msg.tick.currentKline,
        ticker: msg.tick.ticker,
        serverTime: Number(msg.tick.serverTime ?? Date.now()),
      });
      return;
    }

    if (msg.payload === 'orderUpdate' && msg.orderUpdate && msg.orderUpdate.order) {
      this.handlers.onOrderUpdate?.({
        order: msg.orderUpdate.order,
        balances: msg.orderUpdate.balances ?? [],
        totalEquityUsdt: msg.orderUpdate.totalEquityUsdt ?? 0,
      });
    }
  }

  private sendRaw(message: IClientMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket 尚未连接');
    }
    if (!this.signingKey) {
      throw new Error('缺少请求签名密钥，请重新登录');
    }
    const bytes = encodeSignedClientMessage(message, this.signingKey);
    this.ws.send(bytes);
  }

  private request(message: Omit<IClientMessage, 'requestId'>, timeoutMs = 10_000): Promise<coinexchange.ServerMessage> {
    if (this.state !== 'connected' || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('行情与交易连接尚未就绪，请稍候'));
    }

    const requestId = `req-${++this.reqCounter}`;
    return new Promise<coinexchange.ServerMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error('请求超时，请检查网络连接'));
      }, timeoutMs);

      this.pending.set(requestId, { resolve, reject, timer });

      try {
        this.sendRaw({ ...message, requestId });
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(err instanceof Error ? err : new Error('发送消息失败'));
      }
    });
  }

  async subscribeMarket(symbols: string[]): Promise<IMarketTicker[]> {
    const res = await this.request({ subscribeMarket: { symbols } });
    return res.marketOverview?.tickers ?? [];
  }

  async getKlines(
    symbol: string,
    limit = 300
  ): Promise<{ symbol: string; candles: IKline[]; ticker: IMarketTicker | null }> {
    const res = await this.request({ getKlines: { symbol, limit } });
    return {
      symbol: res.klines?.symbol ?? symbol,
      candles: res.klines?.candles ?? [],
      ticker: res.klines?.ticker ?? null,
    };
  }

  async placeOrder(params: {
    symbol: string;
    side: number;
    type: number;
    quantity: number;
    price?: number;
  }): Promise<{ order: IOrder; balances: IBalance[]; totalEquityUsdt: number }> {
    const res = await this.request({
      placeOrder: {
        symbol: params.symbol,
        side: params.side,
        type: params.type,
        quantity: params.quantity,
        price: params.price ?? 0,
      },
    });
    if (!res.placeOrder?.order) {
      throw new Error('下单响应格式异常');
    }
    return {
      order: res.placeOrder.order,
      balances: res.placeOrder.balances ?? [],
      totalEquityUsdt: res.placeOrder.totalEquityUsdt ?? 0,
    };
  }

  async cancelOrder(
    orderId: number
  ): Promise<{ order: IOrder; balances: IBalance[]; totalEquityUsdt: number }> {
    const res = await this.request({ cancelOrder: { orderId } });
    if (!res.cancelOrder?.order) {
      throw new Error('撤单响应格式异常');
    }
    return {
      order: res.cancelOrder.order,
      balances: res.cancelOrder.balances ?? [],
      totalEquityUsdt: res.cancelOrder.totalEquityUsdt ?? 0,
    };
  }

  async getOrders(params: {
    symbol?: string;
    side?: number;
    limit?: number;
    offset?: number;
  }): Promise<{ orders: IOrder[]; total: number }> {
    const res = await this.request({
      getOrders: {
        symbol: params.symbol ?? '',
        side: params.side ?? 0,
        limit: params.limit ?? 50,
        offset: params.offset ?? 0,
      },
    });
    return {
      orders: res.orders?.orders ?? [],
      total: res.orders?.total ?? 0,
    };
  }

  async getBalances(): Promise<{ balances: IBalance[]; totalEquityUsdt: number }> {
    const res = await this.request({ getBalances: {} });
    return {
      balances: res.balances?.balances ?? [],
      totalEquityUsdt: res.balances?.totalEquityUsdt ?? 0,
    };
  }
}
