import type { ServerWebSocket } from 'bun';
import { verifyAccessToken, verifyWsRequestSignature } from './auth';
import {
  config,
  isSupportedSymbol,
  SUPPORTED_SYMBOLS,
  type TradingSymbol,
} from './config';
import type { CandleData, MarketEngine } from './market';
import {
  decodeClientMessage,
  encodeServerMessage,
  stripSignatureField,
  type IMarketTicker,
  type IServerMessage,
} from './proto';
import {
  cancelOrder,
  getUserBalances,
  getUserOrders,
  matchOpenLimitOrders,
  placeOrder,
  TradingError,
} from './trading';

export interface WsData {
  id: string;
  authenticated: boolean;
  userId: number | null;
  username: string | null;
  jti: string | null;
  signingKey: string | null;
  connectedAt: number;
  lastActiveAt: number;
  subscribedSymbols: Set<TradingSymbol>;
}

const MAX_NONCE_CACHE_SIZE = 50_000;
let socketSeq = 0;

export function createInitialWsData(): WsData {
  const now = Date.now();
  return {
    id: `ws-${++socketSeq}`,
    authenticated: false,
    userId: null,
    username: null,
    jti: null,
    signingKey: null,
    connectedAt: now,
    lastActiveAt: now,
    subscribedSymbols: new Set<TradingSymbol>(),
  };
}

export class WsHub {
  private sockets = new Set<ServerWebSocket<WsData>>();
  private userSockets = new Map<number, Set<ServerWebSocket<WsData>>>();
  private seenNonces = new Map<string, number>();
  private sweepHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly market: MarketEngine) { }

  start(): void {
    this.market.onTick(async (symbol, liveCandle, ticker, serverTimeMs) => {
      // 1. Match any resting limit orders against the live tick price
      const matched = await matchOpenLimitOrders(symbol, liveCandle.close, this.market);
      for (const evt of matched) {
        this.pushToUser(evt.userId, {
          orderUpdate: {
            order: evt.order,
            balances: evt.balances,
            totalEquityUsdt: evt.totalEquityUsdt,
          },
        });
      }

      // 2. Broadcast live protobuf TickPush to subscribed authenticated clients
      this.broadcastTick(symbol, liveCandle, ticker, serverTimeMs);
    });

    this.sweepHandle = setInterval(() => {
      this.sweepIdleConnections();
      this.pruneExpiredNonces();
    }, config.wsSweepIntervalMs);
  }

  stop(): void {
    if (this.sweepHandle) {
      clearInterval(this.sweepHandle);
      this.sweepHandle = null;
    }
    for (const ws of this.sockets) {
      try {
        ws.close(1001, 'Server shutting down');
      } catch {
        // Ignore close errors during shutdown
      }
    }
    this.sockets.clear();
    this.userSockets.clear();
    this.seenNonces.clear();
  }

  onOpen(ws: ServerWebSocket<WsData>): void {
    this.sockets.add(ws);
  }

  onClose(ws: ServerWebSocket<WsData>): void {
    this.sockets.delete(ws);
    if (ws.data.userId !== null) {
      const set = this.userSockets.get(ws.data.userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          this.userSockets.delete(ws.data.userId);
        }
      }
    }
  }

  private pruneExpiredNonces(): void {
    const now = Date.now();
    for (const [key, expiresAt] of this.seenNonces) {
      if (expiresAt <= now) {
        this.seenNonces.delete(key);
      }
    }
  }

  private checkAndRecordNonce(scope: string, nonce: string): boolean {
    const now = Date.now();
    const composite = `${scope}:${nonce}`;
    const existingExpiry = this.seenNonces.get(composite);
    if (existingExpiry !== undefined && existingExpiry > now) {
      return false;
    }

    if (this.seenNonces.size >= MAX_NONCE_CACHE_SIZE) {
      this.pruneExpiredNonces();
      if (this.seenNonces.size >= MAX_NONCE_CACHE_SIZE) {
        // Evict oldest entry if cache is saturated
        const oldestKey = this.seenNonces.keys().next().value;
        if (oldestKey !== undefined) {
          this.seenNonces.delete(oldestKey);
        }
      }
    }

    this.seenNonces.set(composite, now + config.wsSignWindowMs);
    return true;
  }

  private sendProto(ws: ServerWebSocket<WsData>, message: IServerMessage): void {
    try {
      const bytes = encodeServerMessage(message);
      ws.send(bytes);
    } catch {
      // Connection may already be closing
    }
  }

  private pushToUser(
    userId: number,
    message: IServerMessage,
    excludeSocket?: ServerWebSocket<WsData>
  ): void {
    const set = this.userSockets.get(userId);
    if (!set || set.size === 0) return;
    const bytes = encodeServerMessage(message);
    for (const sock of set) {
      if (excludeSocket && sock === excludeSocket) continue;
      try {
        sock.send(bytes);
      } catch {
        // Ignore closed socket
      }
    }
  }

  private broadcastTick(
    symbol: TradingSymbol,
    liveCandle: CandleData,
    ticker: IMarketTicker,
    serverTimeMs: number
  ): void {
    if (this.sockets.size === 0) return;

    const bytes = encodeServerMessage({
      tick: {
        symbol,
        price: liveCandle.close,
        currentKline: {
          time: liveCandle.time,
          open: liveCandle.open,
          high: liveCandle.high,
          low: liveCandle.low,
          close: liveCandle.close,
          volume: liveCandle.volume,
        },
        ticker,
        serverTime: serverTimeMs,
      },
    });

    for (const ws of this.sockets) {
      if (!ws.data.authenticated) continue;
      if (!ws.data.subscribedSymbols.has(symbol)) continue;
      try {
        ws.send(bytes);
      } catch {
        // Ignore transient write failures
      }
    }
  }

  private sweepIdleConnections(): void {
    const now = Date.now();
    for (const ws of this.sockets) {
      if (!ws.data.authenticated) {
        if (now - ws.data.connectedAt >= config.wsAuthTimeoutMs) {
          console.info(ws.remoteAddress, ": 认证超时")
          this.sendProto(ws, {
            error: {
              code: 'AUTH_TIMEOUT',
              message: 'WebSocket authentication timed out',
            },
          });
          ws.close(4001, 'Authentication timeout');
        }
      } else if (now - ws.data.lastActiveAt >= config.wsIdleTimeoutMs) {
        console.info(ws.remoteAddress, ": 空闲超时")
        this.sendProto(ws, {
          error: {
            code: 'IDLE_TIMEOUT',
            message: 'WebSocket connection closed due to inactivity',
          },
        });
        ws.close(4002, 'Idle connection timeout');
      }
    }
  }

  async onMessage(ws: ServerWebSocket<WsData>, raw: string | Buffer | Uint8Array): Promise<void> {
    if (typeof raw === 'string') {
      console.info(ws.remoteAddress, ": 无效帧")
      this.sendProto(ws, {
        error: {
          code: 'INVALID_FRAME',
          message: 'WebSocket only accepts signed Protobuf binary frames',
        },
      });
      return;
    }

    const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    let msg: ReturnType<typeof decodeClientMessage>;
    let stripped: ReturnType<typeof stripSignatureField>;
    try {
      stripped = stripSignatureField(bytes);
      msg = decodeClientMessage(bytes);
    } catch {
      console.info(ws.remoteAddress, ": 无法解码")
      this.sendProto(ws, {
        error: {
          code: 'DECODE_ERROR',
          message: 'Failed to decode Protobuf ClientMessage',
        },
      });
      return;
    }

    const requestId = msg.requestId ?? '';
    const timestamp = Number(msg.timestamp ?? 0);
    const nonce = msg.nonce ?? '';
    const signature = msg.signature ?? '';

    // 1. Validate trailing signature, timestamp, and nonce fields on EVERY ClientMessage
    if (
      stripped.signatureFieldCount !== 1 ||
      stripped.unsignedBytes.length === 0 ||
      !Number.isSafeInteger(timestamp) ||
      timestamp <= 0 ||
      nonce.length < 8 ||
      nonce.length > 128 ||
      !/^[0-9a-f]{64}$/i.test(signature)
    ) {
      console.info(ws.remoteAddress, ": 无签名")
      this.sendProto(ws, {
        requestId,
        error: {
          code: 'INVALID_SIGNATURE',
          message: '数据包缺少合法的签名字段（timestamp / nonce / signature）',
        },
      });
      return;
    }

    // 2. Validate timestamp freshness against replay window
    const now = Date.now();
    if (Math.abs(now - timestamp) > config.wsSignWindowMs) {
      console.info(ws.remoteAddress, ": 空闲超时")
      this.sendProto(ws, {
        requestId,
        error: {
          code: 'SIGNATURE_EXPIRED',
          message: '请求签名时间戳已过期或时钟偏差过大',
        },
      });
      return;
    }

    // 3. Unauthenticated gate: ONLY signed AuthRequest is permitted before session binding
    if (!ws.data.authenticated) {
      if (msg.payload !== 'auth' || !msg.auth) {
        console.info(ws.remoteAddress, ": 未授权")
        this.sendProto(ws, {
          requestId,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Unauthenticated WebSocket connection: please authenticate first',
          },
        });
        return;
      }

      const token = msg.auth.accessToken ?? '';
      const session = await verifyAccessToken(token);
      if (!session) {
        console.info(ws.remoteAddress, ": 令牌无效")
        this.sendProto(ws, {
          requestId,
          auth: {
            authenticated: false,
            userId: 0,
            username: '',
            message: '访问令牌无效或已过期，请重新登录',
          },
        });
        return;
      }

      // Verify HMAC-SHA256 signature appended to this AuthRequest packet
      if (!verifyWsRequestSignature(session.signingKey, stripped.unsignedBytes, signature)) {
        console.info(ws.remoteAddress, ": 签名校验失败")
        this.sendProto(ws, {
          requestId,
          error: {
            code: 'INVALID_SIGNATURE',
            message: '鉴权请求签名校验失败',
          },
        });
        return;
      }

      if (!this.checkAndRecordNonce(session.jti, nonce)) {
        console.info(ws.remoteAddress, ": 重复nonce")
        this.sendProto(ws, {
          requestId,
          error: {
            code: 'REPLAY_DETECTED',
            message: '检测到重复 Nonce，鉴权请求已拒绝',
          },
        });
        return;
      }

      ws.data.authenticated = true;
      ws.data.userId = session.id;
      ws.data.username = session.username;
      ws.data.jti = session.jti;
      ws.data.signingKey = session.signingKey;
      ws.data.lastActiveAt = Date.now();

      let set = this.userSockets.get(session.id);
      if (!set) {
        set = new Set();
        this.userSockets.set(session.id, set);
      }
      set.add(ws);
      console.info(ws.remoteAddress, ws.data, ": 已认证")
      this.sendProto(ws, {
        requestId,
        auth: {
          authenticated: true,
          userId: session.id,
          username: session.username,
          message: 'Authenticated',
        },
      });
      return;
    }

    // 4. Authenticated connection: verify HMAC-SHA256 & replay nonce BEFORE executing ANY command
    const signingKey = ws.data.signingKey!;
    const jti = ws.data.jti!;
    if (!verifyWsRequestSignature(signingKey, stripped.unsignedBytes, signature)) {
      console.info("签名验证失败")
      this.sendProto(ws, {
        requestId,
        error: {
          code: 'INVALID_SIGNATURE',
          message: '请求签名验签失败，指令已被拒绝',
        },
      });
      return;
    }

    if (!this.checkAndRecordNonce(jti, nonce)) {
      console.info("检测到请求重放")
      this.sendProto(ws, {
        requestId,
        error: {
          code: 'REPLAY_DETECTED',
          message: '检测到重复请求（重放保护），指令已被拒绝',
        },
      });
      return;
    }

    ws.data.lastActiveAt = Date.now();
    const userId = ws.data.userId!;

    try {
      switch (msg.payload) {
        case 'auth': {
          console.info(ws.remoteAddress, ": 重复认证")
          this.sendProto(ws, {
            requestId,
            auth: {
              authenticated: true,
              userId,
              username: ws.data.username ?? '',
              message: 'Already authenticated',
            },
          });
          break;
        }

        case 'ping': {
          console.info(ws.remoteAddress, ": Ping")
          this.sendProto(ws, {
            requestId,
            pong: {
              timestamp: Number(msg.ping?.timestamp ?? 0),
              serverTime: Date.now(),
            },
          });
          break;
        }

        case 'subscribeMarket': {
          const requested = msg.subscribeMarket?.symbols ?? [];
          ws.data.subscribedSymbols.clear();
          const list = requested.length > 0 ? requested : [...SUPPORTED_SYMBOLS];
          for (const sym of list) {
            if (isSupportedSymbol(sym)) {
              ws.data.subscribedSymbols.add(sym);
            }
          }
          if (ws.data.subscribedSymbols.size === 0) {
            for (const sym of SUPPORTED_SYMBOLS) {
              ws.data.subscribedSymbols.add(sym);
            }
          }
          this.sendProto(ws, {
            requestId,
            marketOverview: {
              tickers: this.market.getAllTickers(),
              serverTime: Date.now(),
            },
          });
          break;
        }

        case 'getKlines': {
          const req = msg.getKlines;
          const symbol = req?.symbol ?? '';
          // if (!isSupportedSymbol(symbol)) {
          //   this.sendProto(ws, {
          //     requestId,
          //     error: { code: 'INVALID_SYMBOL', message: `Unsupported symbol: ${symbol}` },
          //   });
          //   return;
          // }
          console.info("[", ws.remoteAddress, "] Payload Execute: ", symbol);
          const result = await this.market.getWrappedKlines(symbol, req?.limit ?? 300);
          this.sendProto(ws, {
            requestId,
            klines: {
              symbol,
              candles: result.candles,
              ticker: result.ticker,
            },
          });
          break;
        }

        case 'placeOrder': {
          const req = msg.placeOrder;
          if (!req) {
            this.sendProto(ws, {
              requestId,
              error: { code: 'INVALID_REQUEST', message: 'Missing place_order payload' },
            });
            return;
          }
          const result = await placeOrder(
            userId,
            {
              symbol: req.symbol ?? '',
              side: req.side ?? 0,
              type: req.type ?? 0,
              quantity: req.quantity ?? 0,
              price: req.price ?? 0,
            },
            this.market
          );

          this.sendProto(ws, {
            requestId,
            placeOrder: {
              order: result.order,
              balances: result.balances,
              totalEquityUsdt: result.totalEquityUsdt,
            },
          });

          // Sync any other open sessions for this user
          this.pushToUser(
            userId,
            {
              orderUpdate: {
                order: result.order,
                balances: result.balances,
                totalEquityUsdt: result.totalEquityUsdt,
              },
            },
            ws
          );
          break;
        }

        case 'cancelOrder': {
          const orderId = Number(msg.cancelOrder?.orderId ?? 0);
          const result = await cancelOrder(userId, orderId, this.market);
          this.sendProto(ws, {
            requestId,
            cancelOrder: {
              order: result.order,
              balances: result.balances,
              totalEquityUsdt: result.totalEquityUsdt,
            },
          });
          this.pushToUser(
            userId,
            {
              orderUpdate: {
                order: result.order,
                balances: result.balances,
                totalEquityUsdt: result.totalEquityUsdt,
              },
            },
            ws
          );
          break;
        }

        case 'getOrders': {
          const req = msg.getOrders;
          const result = await getUserOrders(userId, {
            symbol: req?.symbol ?? '',
            side: req?.side ?? 0,
            limit: req?.limit ?? 50,
            offset: req?.offset ?? 0,
          });
          this.sendProto(ws, {
            requestId,
            orders: {
              orders: result.orders,
              total: result.total,
            },
          });
          break;
        }

        case 'getBalances': {
          const result = await getUserBalances(userId, this.market);
          this.sendProto(ws, {
            requestId,
            balances: {
              balances: result.balances,
              totalEquityUsdt: result.totalEquityUsdt,
            },
          });
          break;
        }

        default: {
          console.info(ws.remoteAddress, ": 未知方法")
          this.sendProto(ws, {
            requestId,
            error: {
              code: 'UNKNOWN_COMMAND',
              message: 'Unknown or empty WebSocket command payload',
            },
          });
        }
      }
    } catch (err: unknown) {
      if (err instanceof TradingError) {
        console.info(ws.remoteAddress, ": Err: ", err.code, " ", err.message)
        this.sendProto(ws, {
          requestId,
          error: {
            code: err.code,
            message: err.message,
          },
        });
        return;
      }
      console.error('[WS] Error handling message:', err);
      console.info(ws.remoteAddress, ": 内部错误")
      this.sendProto(ws, {
        requestId,
        error: {
          code: 'INTERNAL_ERROR',
          message: '服务器处理请求失败，请稍后重试',
        },
      });
    }
  }
}
