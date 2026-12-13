#!/usr/bin/env -S node
/**
 * Coin Exchange WebSocket Protobuf 手动发包调试工具
 *
 * 支持运行环境：
 *   - Node.js 22.6+ / 24+:  node tools/ws-debug.ts [--url http://127.0.0.1:3000]
 *   - Bun:                  bun tools/ws-debug.ts [--url http://127.0.0.1:3000]
 *
 * 示例：
 *   node tools/ws-debug.ts
 *   node tools/ws-debug.ts --url http://127.0.0.1:3000 --register --user dbg1 --pass Pass1234!
 *   node tools/ws-debug.ts --user dbg1 --pass Pass1234! --exec "balances; klines BTC/USDT 3; ping"
 */

import crypto from 'node:crypto';
import readlineSync from 'node:readline';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { coinexchange } from '../backend/src/proto/exchange.generated.js';

const {
  ClientMessage,
  ServerMessage,
  OrderSide,
  OrderType,
  OrderStatus,
} = coinexchange;

interface DebugState {
  baseHttp: string;
  baseWs: string;
  accessToken: string;
  signingKey: string;
  username: string;
  ws: WebSocket | null;
  signEnabled: boolean;
  showTicks: boolean;
  hexDump: boolean;
  reqSeq: number;
  lastSent: {
    frameBytes: Uint8Array;
    payloadBytes: Uint8Array;
    timestamp: number;
    nonce: string;
    signature: string;
    tag: string;
    message: coinexchange.IClientMessage;
  } | null;
}

interface CliArgs {
  url: string;
  user?: string;
  pass?: string;
  register: boolean;
  exec?: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    url: process.env.EXCHANGE_URL ?? 'http://127.0.0.1:3000',
    register: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) {
      args.url = argv[++i];
    } else if (a === '--user' && argv[i + 1]) {
      args.user = argv[++i];
    } else if (a === '--pass' && argv[i + 1]) {
      args.pass = argv[++i];
    } else if (a === '--register') {
      args.register = true;
    } else if (a === '--exec' && argv[i + 1]) {
      args.exec = argv[++i];
    } else if (a === '-h' || a === '--help') {
      printCliHelp();
      process.exit(0);
    }
  }
  return args;
}

function printCliHelp(): void {
  console.log(`
Coin Exchange WebSocket Protobuf 手动发包调试工具

用法:
  node tools/ws-debug.ts [选项]
  bun  tools/ws-debug.ts [选项]

选项:
  --url <http://host:port>   目标服务地址 (默认: http://127.0.0.1:3000)
  --user <username>          启动时自动登录的用户名
  --pass <password>          启动时自动登录的密码
  --register                 配合 --user/--pass 使用，先注册再登录并连接鉴权
  --exec "<cmd1; cmd2>"      非交互批处理执行指定命令后退出
  -h, --help                 显示此帮助
`);
}

function printReplHelp(): void {
  console.log(`
====================== 可用调试命令 ======================
[账号与连接]
  register <user> <pass>             REST 注册新账号 (送 100,000 USDT)
  login <user> <pass>                REST 登录并保存 accessToken + signingKey
  token <accessToken> <signingKey>   手动设置已有会话凭证
  connect                            建立 WebSocket 连接 (/ws)
  disconnect                         断开 WebSocket 连接
  status                             查看当前连接/凭证/开关状态

[标准业务发包 (默认自动 HMAC-SHA256 签名)]
  auth [accessToken]                 发送 AuthRequest 完成 WS 鉴权
  sub [BTC/USDT ETH/USDT]            订阅行情 (默认同时订阅双交易对)
  klines <symbol> [limit]            拉取 K 线 (默认 limit=5)
  balances                           查询账户余额与总估值
  orders [symbol|all] [buy|sell|all] [limit]  多条件查询历史订单
  order <symbol> <buy|sell> <market|limit> <qty> [price]  下单
  cancel <orderId>                   撤销限价挂单
  ping                               发送心跳包

[底层手动构造 / 验签与安全测试]
  raw <ClientMessage JSON>           按自定义 JSON 编码 ClientMessage 并按开关签名发送
                                     例: raw {"getBalances":{}}
                                     例: raw {"placeOrder":{"symbol":"BTC/USDT","side":1,"type":1,"quantity":0.01}}
  raw-unsigned <ClientMessage JSON>  发送不带 signature 字段的未签名 ClientMessage
  raw-hex <hexBytes>                 发送任意十六进制原始二进制帧
  raw-text <text>                    发送纯文本帧 (测试服务端拦截)
  tamper <mode> <ClientMessage JSON> 发送故意篡改/过期的签名包
                                     mode: sig | ts | nonce | payload | expired
  replay                             原样重放上一帧二进制包 (测试 REPLAY_DETECTED)
  last                               查看上一帧完整字段与追加签名后的 Hex

[显示开关]
  sign <on|off>                      开启/关闭自动追加 signature 字段 (默认 on)
  ticks <on|off>                     开启/关闭 1s 实时 TickPush 刷屏打印 (默认 off)
  dump <on|off>                      开启/关闭收发二进制帧 Hex 打印 (默认 off)
  help                               显示帮助
  quit / exit                        退出工具
==========================================================
`);
}

function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

/**
 * Shell-style argument tokenizer supporting spaces inside "..." or '...' quotes.
 * Inside "...", single quotes are literal and \" / \\ are unescaped.
 * Inside '...', double quotes are literal and \' / \\ are unescaped.
 */
function tokenizeArgs(raw: string): string[] {
  const args: string[] = [];
  let current = '';
  let hasToken = false;
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];

    if (quote !== null) {
      if (ch === '\\' && i + 1 < raw.length) {
        const next = raw[i + 1];
        if (next === quote || next === '\\') {
          current += next;
          i += 1;
          continue;
        }
      }
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
      continue;
    }

    if (/\s/.test(ch)) {
      if (hasToken) {
        args.push(current);
        current = '';
        hasToken = false;
      }
      continue;
    }

    if (ch === '\\' && i + 1 < raw.length && /\s|"|'/.test(raw[i + 1])) {
      current += raw[i + 1];
      hasToken = true;
      i += 1;
      continue;
    }

    current += ch;
    hasToken = true;
  }

  if (quote !== null) {
    throw new Error(`参数解析失败：存在未闭合的引号 (${quote})`);
  }

  if (hasToken) {
    args.push(current);
  }

  return args;
}

/**
 * Splits `--exec` batch commands by `;`, ignoring semicolons inside quotes.
 */
function splitCommands(raw: string): string[] {
  const cmds: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote !== null) {
      current += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        current += raw[i + 1];
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }

    if (ch === ';') {
      const trimmed = current.trim();
      if (trimmed) cmds.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) cmds.push(tail);
  return cmds;
}

function parseJsonPayload(rawRest: string): coinexchange.IClientMessage {
  const trimmed = rawRest.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed) as coinexchange.IClientMessage;
  }
  const tokens = tokenizeArgs(trimmed);
  if (tokens.length !== 1) {
    throw new Error('JSON 参数格式错误：请直接传 {...} 或用单/双引号包裹整个 JSON');
  }
  return JSON.parse(tokens[0]) as coinexchange.IClientMessage;
}

function parseHex(hexStr: string): Uint8Array {
  const clean = hexStr.replace(/\s+/g, '');
  if (!/^[0-9a-fA-F]*$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error('无效的十六进制字符串（长度必须为偶数且仅含 0-9a-f）');
  }
  return new Uint8Array(Buffer.from(clean, 'hex'));
}

function computeSignature(signingKey: string, unsignedBytes: Uint8Array): string {
  return crypto
    .createHmac('sha256', Buffer.from(signingKey, 'utf8'))
    .update(unsignedBytes)
    .digest('hex');
}

function enumName(enumObj: Record<number, string>, value: number | null | undefined): string {
  if (value === null || value === undefined) return String(value);
  return enumObj[value] ?? String(value);
}

function toNum(v: unknown): number | undefined {
  if (v === null || v === undefined) return undefined;
  return Number(v);
}

function formatServerMessage(msg: coinexchange.ServerMessage): Record<string, unknown> {
  const out: Record<string, unknown> = {
    requestId: msg.requestId || undefined,
    payload: msg.payload,
  };

  switch (msg.payload) {
    case 'error':
      out.error = { code: msg.error?.code, message: msg.error?.message };
      break;
    case 'auth':
      out.auth = {
        authenticated: msg.auth?.authenticated,
        userId: toNum(msg.auth?.userId),
        username: msg.auth?.username,
        message: msg.auth?.message,
      };
      break;
    case 'marketOverview':
      out.tickers = (msg.marketOverview?.tickers ?? []).map((t) => ({
        symbol: t.symbol,
        lastPrice: t.lastPrice,
        changePercent_24h: t.changePercent_24h,
        high_24h: t.high_24h,
        low_24h: t.low_24h,
      }));
      break;
    case 'tick':
      out.tick = {
        symbol: msg.tick?.symbol,
        price: msg.tick?.price,
        kline: msg.tick?.currentKline
          ? {
              time: toNum(msg.tick.currentKline.time),
              o: msg.tick.currentKline.open,
              h: msg.tick.currentKline.high,
              l: msg.tick.currentKline.low,
              c: msg.tick.currentKline.close,
              v: msg.tick.currentKline.volume,
            }
          : null,
      };
      break;
    case 'klines':
      out.klines = {
        symbol: msg.klines?.symbol,
        count: msg.klines?.candles?.length ?? 0,
        last3: (msg.klines?.candles ?? []).slice(-3).map((c) => ({
          time: toNum(c.time),
          o: c.open,
          h: c.high,
          l: c.low,
          c: c.close,
          v: c.volume,
        })),
      };
      break;
    case 'balances':
      out.totalEquityUsdt = msg.balances?.totalEquityUsdt;
      out.balances = (msg.balances?.balances ?? []).map((b) => ({
        asset: b.asset,
        available: b.available,
        locked: b.locked,
        priceUsdt: b.priceUsdt,
        valueUsdt: b.valueUsdt,
      }));
      break;
    case 'placeOrder':
    case 'cancelOrder':
    case 'orderUpdate': {
      const data =
        msg.payload === 'placeOrder'
          ? msg.placeOrder
          : msg.payload === 'cancelOrder'
            ? msg.cancelOrder
            : msg.orderUpdate;
      const o = data?.order;
      out.order = o
        ? {
            id: toNum(o.id),
            symbol: o.symbol,
            side: enumName(OrderSide as unknown as Record<number, string>, o.side),
            type: enumName(OrderType as unknown as Record<number, string>, o.type),
            status: enumName(OrderStatus as unknown as Record<number, string>, o.status),
            price: o.price,
            executedPrice: o.executedPrice,
            quantity: o.quantity,
            totalUsdt: o.totalUsdt,
          }
        : null;
      out.totalEquityUsdt = data?.totalEquityUsdt;
      break;
    }
    case 'orders':
      out.total = msg.orders?.total ?? 0;
      out.orders = (msg.orders?.orders ?? []).map((o) => ({
        id: toNum(o.id),
        symbol: o.symbol,
        side: enumName(OrderSide as unknown as Record<number, string>, o.side),
        type: enumName(OrderType as unknown as Record<number, string>, o.type),
        status: enumName(OrderStatus as unknown as Record<number, string>, o.status),
        price: o.price,
        executedPrice: o.executedPrice,
        quantity: o.quantity,
        totalUsdt: o.totalUsdt,
      }));
      break;
    case 'pong':
      out.pong = {
        timestamp: toNum(msg.pong?.timestamp),
        serverTime: toNum(msg.pong?.serverTime),
      };
      break;
    default:
      out.raw = msg;
  }

  return out;
}

class WsDebugger {
  state: DebugState;
  private rl: readline.Interface | null = null;
  private promptActive = false;
  private pendingWaiters: Array<{
    reqId: string;
    resolve: (msg: coinexchange.ServerMessage) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];

  constructor(baseHttp: string) {
    const normalized = baseHttp.replace(/\/+$/, '');
    this.state = {
      baseHttp: normalized,
      baseWs: normalized.replace(/^http/, 'ws') + '/ws',
      accessToken: '',
      signingKey: '',
      username: '',
      ws: null,
      signEnabled: true,
      showTicks: false,
      hexDump: false,
      reqSeq: 0,
      lastSent: null,
    };
  }

  attachReadline(rl: readline.Interface | null): void {
    this.rl = rl;
  }

  setPromptActive(active: boolean): void {
    this.promptActive = active;
  }

  getPrompt(): string {
    return this.state.ws
      ? `ws[${this.state.username || 'anon'}|sign:${this.state.signEnabled ? 'on' : 'off'}]> `
      : 'ws[disconnected]> ';
  }

  private log(...args: unknown[]): void {
    if (this.rl && this.promptActive && output.isTTY) {
      readlineSync.clearLine(output, 0);
      readlineSync.cursorTo(output, 0);
      console.log(...args);
      this.rl.setPrompt(this.getPrompt());
      this.rl.prompt(true);
      return;
    }
    console.log(...args);
  }

  private nextReqId(): string {
    return `dbg-${++this.state.reqSeq}`;
  }

  async register(username: string, password: string): Promise<void> {
    const res = await fetch(`${this.state.baseHttp}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const body = await res.json().catch(() => ({}));
    this.log(`[REST register] HTTP ${res.status}\n${JSON.stringify(body, null, 2)}`);
  }

  async login(username: string, password: string): Promise<void> {
    const res = await fetch(`${this.state.baseHttp}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      accessToken?: string;
      signingKey?: string;
      user?: { id: number; username: string };
      error?: string;
    };
    if (!res.ok) {
      this.log(`[REST login] HTTP ${res.status}\n${JSON.stringify(body, null, 2)}`);
      return;
    }
    this.state.accessToken = body.accessToken ?? '';
    this.state.signingKey = body.signingKey ?? '';
    this.state.username = body.user?.username ?? username;
    console.log(`[REST login] OK user=${this.state.username}`);
    console.log(`  accessToken: ${this.state.accessToken}`);
    console.log(`  signingKey : ${this.state.signingKey}`);
  }

  async connect(): Promise<void> {
    if (this.state.ws && this.state.ws.readyState === WebSocket.OPEN) {
      console.log('[WS] 已经处于连接状态');
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(this.state.baseWs);
      ws.binaryType = 'arraybuffer';

      const timer = setTimeout(() => {
        ws.close();
        reject(new Error(`连接 ${this.state.baseWs} 超时`));
      }, 8000);

      ws.onopen = () => {
        clearTimeout(timer);
        this.state.ws = ws;
        console.log(`[WS] 已连接 ${this.state.baseWs}`);
        resolve();
      };

      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error(`无法连接 ${this.state.baseWs}`));
      };

      ws.onmessage = (ev) => {
        const bytes =
          ev.data instanceof ArrayBuffer
            ? new Uint8Array(ev.data)
            : typeof ev.data === 'string'
              ? new TextEncoder().encode(ev.data)
              : new Uint8Array(ev.data);

        let decoded: coinexchange.ServerMessage;
        try {
          decoded = ServerMessage.decode(bytes);
        } catch (err) {
          this.log('[WS <- RAW]', toHex(bytes), err);
          return;
        }

        const shouldPrint = decoded.payload !== 'tick' || this.state.showTicks;
        if (shouldPrint) {
          if (this.state.hexDump) {
            this.log(`[WS <- HEX (${bytes.length}B)] ${toHex(bytes)}`);
          }
          this.log(
            `[WS <- ${decoded.payload}]\n${JSON.stringify(formatServerMessage(decoded), null, 2)}`
          );
        }

        // Resolve matching waiter AFTER printing so the next prompt always renders below the reply
        if (decoded.payload !== 'tick') {
          for (let i = 0; i < this.pendingWaiters.length; i++) {
            const w = this.pendingWaiters[i];
            const matchById = Boolean(w.reqId) && decoded.requestId === w.reqId;
            const matchWildcard = !w.reqId;
            const matchUnboundError = decoded.payload === 'error' && !decoded.requestId;
            if (matchById || matchWildcard || matchUnboundError) {
              clearTimeout(w.timer);
              this.pendingWaiters.splice(i, 1);
              w.resolve(decoded);
              break;
            }
          }
        }
      };

      ws.onclose = (ev) => {
        if (this.state.ws === ws) {
          this.state.ws = null;
        }
        this.log(`[WS] 连接已关闭 (code=${ev.code}, reason=${ev.reason || 'none'})`);
        for (const w of this.pendingWaiters) {
          clearTimeout(w.timer);
          w.reject(new Error(`WS closed (${ev.code}: ${ev.reason})`));
        }
        this.pendingWaiters = [];
      };
    });
  }

  async disconnect(silentIfClosed = false): Promise<void> {
    const ws = this.state.ws;
    if (!ws) {
      if (!silentIfClosed) {
        this.log('[WS] 当前未连接');
      }
      return;
    }
    this.state.ws = null;
    if (ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 500);
      ws.addEventListener(
        'close',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
      ws.close(1000, 'Manual disconnect');
    });
  }

  private ensureConnected(): WebSocket {
    if (!this.state.ws || this.state.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WS 未连接，请先执行 connect');
    }
    return this.state.ws;
  }

  private waitResponse(reqId: string, timeoutMs = 4000): Promise<coinexchange.ServerMessage | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const idx = this.pendingWaiters.findIndex((w) => w.reqId === reqId && w.timer === timer);
        if (idx >= 0) this.pendingWaiters.splice(idx, 1);
        resolve(null);
      }, timeoutMs);
      this.pendingWaiters.push({
        reqId,
        resolve: (m) => resolve(m),
        reject: () => resolve(null),
        timer,
      });
    });
  }

  async sendClientMessage(
    msgObj: coinexchange.IClientMessage,
    opts?: {
      forceUnsigned?: boolean;
      tamperMode?: 'sig' | 'ts' | 'nonce' | 'payload' | 'expired';
      waitReply?: boolean;
    }
  ): Promise<void> {
    const ws = this.ensureConnected();
    const reqId = msgObj.requestId ?? this.nextReqId();
    const { signature: _ignored, ...restMsg } = msgObj;

    const shouldSign = opts?.forceUnsigned ? false : this.state.signEnabled;

    let frameBytes: Uint8Array;
    let unsignedBytes: Uint8Array;
    let wireMsg: coinexchange.IClientMessage;
    let timestamp = 0;
    let nonce = '';
    let signature = '';
    let tag = 'SIGNED';

    let expectedReqId = reqId;

    if (!shouldSign) {
      wireMsg = { requestId: reqId, ...restMsg };
      unsignedBytes = ClientMessage.encode(ClientMessage.create(wireMsg)).finish();
      frameBytes = unsignedBytes;
      tag = 'UNSIGNED';
    } else {
      if (!this.state.signingKey) {
        throw new Error('未设置 signingKey，请先 login 或 token <accessToken> <signingKey>，或执行 sign off 测试未签名包');
      }
      timestamp = opts?.tamperMode === 'expired' ? Date.now() - 120_000 : Date.now();
      nonce = crypto.randomBytes(16).toString('hex');

      const unsignedMsg: coinexchange.IClientMessage = {
        requestId: reqId,
        ...restMsg,
        timestamp,
        nonce,
      };
      unsignedBytes = ClientMessage.encode(ClientMessage.create(unsignedMsg)).finish();
      signature = computeSignature(this.state.signingKey, unsignedBytes);

      wireMsg = {
        ...unsignedMsg,
        signature,
      };

      if (opts?.tamperMode === 'sig') {
        const flip = signature[0] === 'a' ? 'b' : 'a';
        wireMsg.signature = flip + signature.slice(1);
        tag = 'TAMPER:sig';
      } else if (opts?.tamperMode === 'ts') {
        wireMsg.timestamp = timestamp + 1;
        tag = 'TAMPER:ts';
      } else if (opts?.tamperMode === 'nonce') {
        wireMsg.nonce = 'deadbeef' + nonce.slice(8);
        tag = 'TAMPER:nonce';
      } else if (opts?.tamperMode === 'payload') {
        expectedReqId = `${reqId}-x`;
        wireMsg.requestId = expectedReqId;
        tag = 'TAMPER:payload';
      } else if (opts?.tamperMode === 'expired') {
        tag = 'TAMPER:expired';
      }

      frameBytes = ClientMessage.encode(ClientMessage.create(wireMsg)).finish();
    }

    this.state.lastSent = {
      frameBytes,
      payloadBytes: unsignedBytes,
      timestamp,
      nonce,
      signature: wireMsg.signature ?? '',
      tag,
      message: wireMsg,
    };

    const waiter = opts?.waitReply ? this.waitResponse(expectedReqId, 3000) : null;
    ws.send(frameBytes);

    this.log(`[WS -> SENT] ${frameBytes.length}B (${tag})\n${JSON.stringify(wireMsg, null, 2)}`);
    if (this.state.hexDump) {
      this.log(`[WS -> HEX (${frameBytes.length}B)] ${toHex(frameBytes)}`);
    }

    if (waiter) {
      await waiter;
    }
  }

  async replayLast(waitReply = false): Promise<void> {
    const ws = this.ensureConnected();
    if (!this.state.lastSent) {
      this.log('[REPLAY] 还没有发送过任何数据包');
      return;
    }
    const waiter = waitReply ? this.waitResponse('', 2500) : null;
    ws.send(this.state.lastSent.frameBytes);
    this.log(
      `[WS -> REPLAY] 重放上一帧 (${this.state.lastSent.frameBytes.length}B, ${this.state.lastSent.tag})\n${JSON.stringify(this.state.lastSent.message, null, 2)}`
    );
    if (waiter) {
      await waiter;
    }
  }

  async executeCommand(line: string, waitReply = false): Promise<boolean> {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return true;

    const firstSpace = trimmed.search(/\s/);
    const cmd = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
    const rest = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

    // Parse positional arguments with "" / '' quoted-space support for non-raw-JSON commands
    const skipTokenize = cmd === 'raw' || cmd === 'raw-unsigned' || cmd === 'tamper' || cmd === 'raw-text';
    const parts = !skipTokenize && rest ? tokenizeArgs(rest) : [];

    switch (cmd) {
      case 'help':
      case '?':
        printReplHelp();
        return true;

      case 'quit':
      case 'exit':
      case 'q':
        await this.disconnect(true);
        return false;

      case 'status':
        console.log(
          JSON.stringify(
            {
              baseHttp: this.state.baseHttp,
              baseWs: this.state.baseWs,
              wsState: this.state.ws ? this.state.ws.readyState : 'CLOSED',
              username: this.state.username || '(未登录)',
              hasAccessToken: Boolean(this.state.accessToken),
              hasSigningKey: Boolean(this.state.signingKey),
              signEnabled: this.state.signEnabled,
              showTicks: this.state.showTicks,
              hexDump: this.state.hexDump,
            },
            null,
            2
          )
        );
        return true;

      case 'register':
        if (parts.length < 2) {
          console.log('用法: register <username> <password>');
          return true;
        }
        await this.register(parts[0], parts[1]);
        return true;

      case 'login':
        if (parts.length < 2) {
          console.log('用法: login <username> <password>');
          return true;
        }
        await this.login(parts[0], parts[1]);
        return true;

      case 'token':
        if (parts.length < 2) {
          console.log('用法: token <accessToken> <signingKey>');
          return true;
        }
        this.state.accessToken = parts[0];
        this.state.signingKey = parts[1];
        console.log('[STATE] 已更新 accessToken 与 signingKey');
        return true;

      case 'connect':
        await this.connect();
        return true;

      case 'disconnect':
        await this.disconnect();
        return true;

      case 'auth': {
        const tok = parts[0] ?? this.state.accessToken;
        if (!tok) {
          console.log('缺少 accessToken，请先 login 或传参: auth <token>');
          return true;
        }
        await this.sendClientMessage({ auth: { accessToken: tok } }, { waitReply });
        return true;
      }

      case 'sub': {
        const symbols = parts.length > 0 ? parts : ['BTC/USDT', 'ETH/USDT'];
        await this.sendClientMessage({ subscribeMarket: { symbols } }, { waitReply });
        return true;
      }

      case 'klines': {
        const symbol = parts[0] ?? 'BTC/USDT';
        const limit = Number(parts[1] ?? 5);
        await this.sendClientMessage({ getKlines: { symbol, limit } }, { waitReply });
        return true;
      }

      case 'balances':
        await this.sendClientMessage({ getBalances: {} }, { waitReply });
        return true;

      case 'orders': {
        const symArg = parts[0] && parts[0].toLowerCase() !== 'all' ? parts[0] : '';
        const sideArg = (parts[1] ?? 'all').toLowerCase();
        const side =
          sideArg === 'buy'
            ? OrderSide.ORDER_SIDE_BUY
            : sideArg === 'sell'
              ? OrderSide.ORDER_SIDE_SELL
              : OrderSide.ORDER_SIDE_UNSPECIFIED;
        const limit = Number(parts[2] ?? 20);
        await this.sendClientMessage({ getOrders: { symbol: symArg, side, limit, offset: 0 } }, { waitReply });
        return true;
      }

      case 'order': {
        if (parts.length < 4) {
          console.log('用法: order <BTC/USDT|ETH/USDT> <buy|sell> <market|limit> <quantity> [price]');
          return true;
        }
        const [symbol, sideStr, typeStr, qtyStr, priceStr] = parts;
        const side =
          sideStr.toLowerCase() === 'buy'
            ? OrderSide.ORDER_SIDE_BUY
            : sideStr.toLowerCase() === 'sell'
              ? OrderSide.ORDER_SIDE_SELL
              : OrderSide.ORDER_SIDE_UNSPECIFIED;
        const type =
          typeStr.toLowerCase() === 'market'
            ? OrderType.ORDER_TYPE_MARKET
            : typeStr.toLowerCase() === 'limit'
              ? OrderType.ORDER_TYPE_LIMIT
              : OrderType.ORDER_TYPE_UNSPECIFIED;
        const quantity = Number(qtyStr);
        const price = priceStr !== undefined ? Number(priceStr) : 0;
        await this.sendClientMessage(
          { placeOrder: { symbol, side, type, quantity, price } },
          { waitReply }
        );
        return true;
      }

      case 'cancel': {
        if (parts.length < 1) {
          console.log('用法: cancel <orderId>');
          return true;
        }
        await this.sendClientMessage({ cancelOrder: { orderId: Number(parts[0]) } }, { waitReply });
        return true;
      }

      case 'ping':
        await this.sendClientMessage({ ping: { timestamp: Date.now() } }, { waitReply });
        return true;

      case 'raw': {
        if (!rest) {
          this.log('用法: raw <ClientMessage JSON>，例如: raw {"getBalances":{}}');
          return true;
        }
        const obj = parseJsonPayload(rest);
        await this.sendClientMessage(obj, { waitReply });
        return true;
      }

      case 'raw-unsigned': {
        if (!rest) {
          this.log('用法: raw-unsigned <ClientMessage JSON>');
          return true;
        }
        const obj = parseJsonPayload(rest);
        await this.sendClientMessage(obj, { forceUnsigned: true, waitReply });
        return true;
      }

      case 'tamper': {
        const sepIdx = rest.search(/\s/);
        const mode = (sepIdx === -1 ? rest : rest.slice(0, sepIdx)) as
          | 'sig'
          | 'ts'
          | 'nonce'
          | 'payload'
          | 'expired';
        if (!['sig', 'ts', 'nonce', 'payload', 'expired'].includes(mode) || sepIdx === -1) {
          this.log('用法: tamper <sig|ts|nonce|payload|expired> <ClientMessage JSON>');
          return true;
        }
        const obj = parseJsonPayload(rest.slice(sepIdx + 1));
        await this.sendClientMessage(obj, { tamperMode: mode, waitReply });
        return true;
      }

      case 'raw-hex': {
        const hexInput = parts.join('');
        if (!hexInput) {
          this.log('用法: raw-hex <十六进制字节>');
          return true;
        }
        const ws = this.ensureConnected();
        const bytes = parseHex(hexInput);
        const waiter = waitReply ? this.waitResponse('', 2000) : null;
        ws.send(bytes);
        this.log(`[WS -> RAW-HEX] ${bytes.length}B ${toHex(bytes)}`);
        if (waiter) await waiter;
        return true;
      }

      case 'raw-text': {
        const ws = this.ensureConnected();
        let textPayload = rest;
        if (rest.startsWith('"') || rest.startsWith("'")) {
          const parsed = tokenizeArgs(rest);
          if (parsed.length === 1) {
            textPayload = parsed[0];
          }
        }
        const waiter = waitReply ? this.waitResponse('', 2000) : null;
        ws.send(textPayload);
        this.log(`[WS -> RAW-TEXT] ${textPayload}`);
        if (waiter) await waiter;
        return true;
      }

      case 'replay':
        await this.replayLast(waitReply);
        return true;

      case 'last':
        if (!this.state.lastSent) {
          this.log('尚未发送过数据包');
        } else {
          this.log(
            JSON.stringify(
              {
                tag: this.state.lastSent.tag,
                message: this.state.lastSent.message,
                unsignedHex: toHex(this.state.lastSent.payloadBytes),
                frameHex: toHex(this.state.lastSent.frameBytes),
              },
              null,
              2
            )
          );
        }
        return true;

      case 'sign':
        if (parts[0] === 'on' || parts[0] === 'off') {
          this.state.signEnabled = parts[0] === 'on';
          console.log(`[CONFIG] 自动签名 = ${this.state.signEnabled ? 'ON' : 'OFF'}`);
        } else {
          console.log('用法: sign <on|off>');
        }
        return true;

      case 'ticks':
        if (parts[0] === 'on' || parts[0] === 'off') {
          this.state.showTicks = parts[0] === 'on';
          console.log(`[CONFIG] 实时 Tick 打印 = ${this.state.showTicks ? 'ON' : 'OFF'}`);
        } else {
          console.log('用法: ticks <on|off>');
        }
        return true;

      case 'dump':
        if (parts[0] === 'on' || parts[0] === 'off') {
          this.state.hexDump = parts[0] === 'on';
          console.log(`[CONFIG] 二进制 Hex Dump = ${this.state.hexDump ? 'ON' : 'OFF'}`);
        } else {
          console.log('用法: dump <on|off>');
        }
        return true;

      default:
        console.log(`未知命令: ${cmd}（输入 help 查看全部命令）`);
        return true;
    }
  }
}

async function main(): Promise<void> {
  const cli = parseArgs(process.argv.slice(2));
  const dbg = new WsDebugger(cli.url);

  console.log(`Coin Exchange WS Protobuf 手动发包调试工具 -> ${cli.url}`);

  if (cli.user && cli.pass) {
    if (cli.register) {
      await dbg.register(cli.user, cli.pass);
    }
    await dbg.login(cli.user, cli.pass);
    if (dbg.state.accessToken) {
      await dbg.connect();
      await dbg.executeCommand('auth', true);
    }
  }

  // Batch --exec mode
  if (cli.exec) {
    const cmds = splitCommands(cli.exec);
    for (const c of cmds) {
      try {
        const cont = await dbg.executeCommand(c, true);
        if (!cont) break;
      } catch (err) {
        console.error('[ERR]', err instanceof Error ? err.message : err);
      }
    }
    await dbg.disconnect(true);
    return;
  }

  // Interactive REPL mode (or piped stdin)
  const isTty = Boolean(input.isTTY);
  if (isTty) {
    console.log('输入 help 查看命令列表，支持标准命令、raw JSON、tamper 篡改包与 replay 重放。\n');
  }
  const rl = readline.createInterface({ input, output, terminal: isTty });
  dbg.attachReadline(rl);

  rl.on('SIGINT', () => {
    dbg.setPromptActive(false);
    dbg.disconnect().finally(() => {
      rl.close();
      process.exit(0);
    });
  });

  try {
    if (!isTty) {
      for await (const line of rl) {
        try {
          const keepRunning = await dbg.executeCommand(line, true);
          if (!keepRunning) break;
        } catch (err) {
          console.error('[ERR]', err instanceof Error ? err.message : err);
        }
      }
    } else {
      while (true) {
        let line: string;
        try {
          dbg.setPromptActive(true);
          line = await rl.question(dbg.getPrompt());
        } catch {
          break;
        } finally {
          dbg.setPromptActive(false);
        }
        try {
          const keepRunning = await dbg.executeCommand(line, true);
          if (!keepRunning) break;
        } catch (err) {
          console.error('[ERR]', err instanceof Error ? err.message : err);
        }
      }
    }
  } finally {
    dbg.setPromptActive(false);
    dbg.attachReadline(null);
    await dbg.disconnect(true);
    rl.close();
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
