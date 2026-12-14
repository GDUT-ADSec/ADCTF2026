#!/usr/bin/env node
/**
 * CoinExchange WebSocket + Protobuf + HMAC-SHA256 手动发包调试脚本
 * 运行要求: Node.js >= 22 (零外部依赖，使用内置 fetch / WebSocket / node:crypto)
 *
 * 用法示例:
 *   1) 账号密码登录并进入交互模式:
 *      node debug_client.mjs --url http://127.0.0.1:3000 --user alice --pass 123456
 *
 *   2) 已有 accessToken + signingKey 直接连 WS:
 *      node debug_client.mjs --ws ws://127.0.0.1:3000/ws --token <TOKEN> --signing-key <KEY>
 *
 *   3) 离线自测 (校验 Protobuf 编解码 + 签名算法):
 *      node debug_client.mjs --self-test
 */

import crypto from "node:crypto";
import readline from "node:readline";

// ==================== Enums ====================

export const OrderSide = {
  ORDER_SIDE_UNSPECIFIED: 0,
  ORDER_SIDE_BUY: 1,
  ORDER_SIDE_SELL: 2,
};

export const OrderType = {
  ORDER_TYPE_UNSPECIFIED: 0,
  ORDER_TYPE_MARKET: 1,
  ORDER_TYPE_LIMIT: 2,
};

export const OrderStatus = {
  ORDER_STATUS_UNSPECIFIED: 0,
  ORDER_STATUS_OPEN: 1,
  ORDER_STATUS_FILLED: 2,
  ORDER_STATUS_CANCELED: 3,
};

const REVERSE_SIDE = { 0: "UNSPECIFIED", 1: "BUY", 2: "SELL" };
const REVERSE_TYPE = { 0: "UNSPECIFIED", 1: "MARKET", 2: "LIMIT" };
const REVERSE_STATUS = { 0: "UNSPECIFIED", 1: "OPEN", 2: "FILLED", 3: "CANCELED" };

// ==================== Minimal Protobuf Wire Writer/Reader ====================
// 严格对齐 index-CmYFPMpJ.js 中 protobufjs 的编解码行为（包含 own-property 零值编码）

class PbWriter {
  constructor() {
    this.chunks = [];
  }
  uint32(val) {
    let v = val >>> 0;
    const out = [];
    while (v > 0x7f) {
      out.push((v & 0x7f) | 0x80);
      v >>>= 7;
    }
    out.push(v);
    this.chunks.push(Buffer.from(out));
    return this;
  }
  int32(val) {
    if (val < 0) return this.int64(BigInt(val));
    return this.uint32(val);
  }
  int64(val) {
    let v = typeof val === "bigint" ? val : BigInt(Math.trunc(val));
    if (v < 0n) v = BigInt.asUintN(64, v);
    const out = [];
    while (v > 0x7fn) {
      out.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    out.push(Number(v));
    this.chunks.push(Buffer.from(out));
    return this;
  }
  bool(val) {
    this.chunks.push(Buffer.from([val ? 1 : 0]));
    return this;
  }
  double(val) {
    const buf = Buffer.allocUnsafe(8);
    buf.writeDoubleLE(Number(val), 0);
    this.chunks.push(buf);
    return this;
  }
  bytes(buf) {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
    this.uint32(b.length);
    this.chunks.push(b);
    return this;
  }
  string(str) {
    return this.bytes(Buffer.from(String(str), "utf8"));
  }
  finish() {
    return Buffer.concat(this.chunks);
  }
}

class PbReader {
  constructor(buf) {
    this.buf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
    this.pos = 0;
    this.len = this.buf.length;
  }
  uint32() {
    let res = 0;
    let shift = 0;
    while (this.pos < this.len) {
      const b = this.buf[this.pos++];
      res |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) return res >>> 0;
      shift += 7;
    }
    throw new RangeError("Unexpected EOF reading uint32");
  }
  int32() {
    return this.uint32() | 0;
  }
  int64() {
    let res = 0n;
    let shift = 0n;
    while (this.pos < this.len) {
      const b = BigInt(this.buf[this.pos++]);
      res |= (b & 0x7fn) << shift;
      if ((b & 0x80n) === 0n) {
        const signed = BigInt.asIntN(64, res);
        const asNum = Number(signed);
        return Number.isSafeInteger(asNum) ? asNum : signed.toString();
      }
      shift += 7n;
    }
    throw new RangeError("Unexpected EOF reading int64");
  }
  bool() {
    return this.uint32() !== 0;
  }
  double() {
    const val = this.buf.readDoubleLE(this.pos);
    this.pos += 8;
    return val;
  }
  bytes() {
    const l = this.uint32();
    const slice = this.buf.subarray(this.pos, this.pos + l);
    this.pos += l;
    return slice;
  }
  string() {
    return this.bytes().toString("utf8");
  }
  skipType(wireType) {
    switch (wireType) {
      case 0:
        while (this.pos < this.len && (this.buf[this.pos++] & 0x80) !== 0) {}
        break;
      case 1:
        this.pos += 8;
        break;
      case 2:
        this.pos += this.uint32();
        break;
      case 5:
        this.pos += 4;
        break;
      default:
        throw new Error(`Unsupported wire type: ${wireType}`);
    }
  }
}

const has = (obj, key) => obj != null && Object.prototype.hasOwnProperty.call(obj, key) && obj[key] != null;

// ==================== ClientMessage Encoders ====================

function encodeAuthRequest(m) {
  const w = new PbWriter();
  if (has(m, "accessToken")) w.uint32(10).string(m.accessToken);
  return w.finish();
}

function encodeSubscribeMarketRequest(m) {
  const w = new PbWriter();
  if (Array.isArray(m?.symbols)) {
    for (const s of m.symbols) w.uint32(10).string(s);
  }
  return w.finish();
}

function encodeGetKlinesRequest(m) {
  const w = new PbWriter();
  if (has(m, "symbol")) w.uint32(10).string(m.symbol);
  if (has(m, "limit")) w.uint32(16).int32(m.limit);
  return w.finish();
}

function encodePlaceOrderRequest(m) {
  const w = new PbWriter();
  if (has(m, "symbol")) w.uint32(10).string(m.symbol);
  if (has(m, "side")) w.uint32(16).int32(m.side);
  if (has(m, "type")) w.uint32(24).int32(m.type);
  if (has(m, "quantity")) w.uint32(33).double(m.quantity);
  if (has(m, "price")) w.uint32(41).double(m.price);
  return w.finish();
}

function encodeCancelOrderRequest(m) {
  const w = new PbWriter();
  if (has(m, "orderId")) w.uint32(8).int64(m.orderId);
  return w.finish();
}

function encodeGetOrdersRequest(m) {
  const w = new PbWriter();
  if (has(m, "symbol")) w.uint32(10).string(m.symbol);
  if (has(m, "side")) w.uint32(16).int32(m.side);
  if (has(m, "limit")) w.uint32(24).int32(m.limit);
  if (has(m, "offset")) w.uint32(32).int32(m.offset);
  return w.finish();
}

function encodeGetBalancesRequest() {
  return Buffer.alloc(0);
}

function encodePingRequest(m) {
  const w = new PbWriter();
  if (has(m, "timestamp")) w.uint32(8).int64(m.timestamp);
  return w.finish();
}

export function encodeClientMessage(m) {
  const w = new PbWriter();
  if (has(m, "requestId")) w.uint32(10).string(m.requestId);
  if (has(m, "auth")) w.uint32(82).bytes(encodeAuthRequest(m.auth));
  if (has(m, "subscribeMarket")) w.uint32(90).bytes(encodeSubscribeMarketRequest(m.subscribeMarket));
  if (has(m, "getKlines")) w.uint32(98).bytes(encodeGetKlinesRequest(m.getKlines));
  if (has(m, "placeOrder")) w.uint32(106).bytes(encodePlaceOrderRequest(m.placeOrder));
  if (has(m, "cancelOrder")) w.uint32(114).bytes(encodeCancelOrderRequest(m.cancelOrder));
  if (has(m, "getOrders")) w.uint32(122).bytes(encodeGetOrdersRequest(m.getOrders));
  if (has(m, "getBalances")) w.uint32(130).bytes(encodeGetBalancesRequest(m.getBalances));
  if (has(m, "ping")) w.uint32(138).bytes(encodePingRequest(m.ping));
  if (has(m, "timestamp")) w.uint32(160).int64(m.timestamp);
  if (has(m, "nonce")) w.uint32(170).string(m.nonce);
  if (has(m, "signature")) w.uint32(178).string(m.signature);
  return w.finish();
}

// ==================== ServerMessage Decoders ====================

function decodeKline(buf) {
  const r = new PbReader(buf);
  const out = { time: 0, open: 0, high: 0, low: 0, close: 0, volume: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.time = r.int64(); break;
      case 2: out.open = r.double(); break;
      case 3: out.high = r.double(); break;
      case 4: out.low = r.double(); break;
      case 5: out.close = r.double(); break;
      case 6: out.volume = r.double(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeMarketTicker(buf) {
  const r = new PbReader(buf);
  const out = {
    symbol: "", lastPrice: 0, open_24h: 0, change_24h: 0,
    changePercent_24h: 0, high_24h: 0, low_24h: 0, volume_24h: 0, quoteVolume_24h: 0,
  };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.symbol = r.string(); break;
      case 2: out.lastPrice = r.double(); break;
      case 3: out.open_24h = r.double(); break;
      case 4: out.change_24h = r.double(); break;
      case 5: out.changePercent_24h = r.double(); break;
      case 6: out.high_24h = r.double(); break;
      case 7: out.low_24h = r.double(); break;
      case 8: out.volume_24h = r.double(); break;
      case 9: out.quoteVolume_24h = r.double(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeBalance(buf) {
  const r = new PbReader(buf);
  const out = { asset: "", available: 0, locked: 0, priceUsdt: 0, valueUsdt: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.asset = r.string(); break;
      case 2: out.available = r.double(); break;
      case 3: out.locked = r.double(); break;
      case 4: out.priceUsdt = r.double(); break;
      case 5: out.valueUsdt = r.double(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeOrder(buf) {
  const r = new PbReader(buf);
  const out = {
    id: 0, symbol: "", side: 0, type: 0, status: 0,
    price: 0, executedPrice: 0, quantity: 0, totalUsdt: 0, createdAt: 0, filledAt: 0,
  };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.id = r.int64(); break;
      case 2: out.symbol = r.string(); break;
      case 3: out.side = r.int32(); break;
      case 4: out.type = r.int32(); break;
      case 5: out.status = r.int32(); break;
      case 6: out.price = r.double(); break;
      case 7: out.executedPrice = r.double(); break;
      case 8: out.quantity = r.double(); break;
      case 9: out.totalUsdt = r.double(); break;
      case 10: out.createdAt = r.int64(); break;
      case 11: out.filledAt = r.int64(); break;
      default: r.skipType(tag & 7);
    }
  }
  out.sideName = REVERSE_SIDE[out.side] ?? String(out.side);
  out.typeName = REVERSE_TYPE[out.type] ?? String(out.type);
  out.statusName = REVERSE_STATUS[out.status] ?? String(out.status);
  return out;
}

function decodeErrorResponse(buf) {
  const r = new PbReader(buf);
  const out = { code: "", message: "" };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.code = r.string(); break;
      case 2: out.message = r.string(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeAuthResponse(buf) {
  const r = new PbReader(buf);
  const out = { authenticated: false, userId: 0, username: "", message: "" };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.authenticated = r.bool(); break;
      case 2: out.userId = r.int64(); break;
      case 3: out.username = r.string(); break;
      case 4: out.message = r.string(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeMarketOverviewPush(buf) {
  const r = new PbReader(buf);
  const out = { tickers: [], serverTime: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.tickers.push(decodeMarketTicker(r.bytes())); break;
      case 2: out.serverTime = r.int64(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeTickPush(buf) {
  const r = new PbReader(buf);
  const out = { symbol: "", price: 0, currentKline: null, ticker: null, serverTime: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.symbol = r.string(); break;
      case 2: out.price = r.double(); break;
      case 3: out.currentKline = decodeKline(r.bytes()); break;
      case 4: out.ticker = decodeMarketTicker(r.bytes()); break;
      case 5: out.serverTime = r.int64(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeKlinesResponse(buf) {
  const r = new PbReader(buf);
  const out = { symbol: "", candles: [], ticker: null };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.symbol = r.string(); break;
      case 2: out.candles.push(decodeKline(r.bytes())); break;
      case 3: out.ticker = decodeMarketTicker(r.bytes()); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeOrderAndBalances(buf) {
  const r = new PbReader(buf);
  const out = { order: null, balances: [], totalEquityUsdt: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.order = decodeOrder(r.bytes()); break;
      case 2: out.balances.push(decodeBalance(r.bytes())); break;
      case 3: out.totalEquityUsdt = r.double(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeOrdersResponse(buf) {
  const r = new PbReader(buf);
  const out = { orders: [], total: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.orders.push(decodeOrder(r.bytes())); break;
      case 2: out.total = r.int32(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodeBalancesResponse(buf) {
  const r = new PbReader(buf);
  const out = { balances: [], totalEquityUsdt: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.balances.push(decodeBalance(r.bytes())); break;
      case 2: out.totalEquityUsdt = r.double(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

function decodePongResponse(buf) {
  const r = new PbReader(buf);
  const out = { timestamp: 0, serverTime: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.timestamp = r.int64(); break;
      case 2: out.serverTime = r.int64(); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

export function decodeServerMessage(buf) {
  const r = new PbReader(buf);
  const out = { requestId: "", payload: null };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: out.requestId = r.string(); break;
      case 10: out.payload = "error"; out.error = decodeErrorResponse(r.bytes()); break;
      case 11: out.payload = "auth"; out.auth = decodeAuthResponse(r.bytes()); break;
      case 12: out.payload = "marketOverview"; out.marketOverview = decodeMarketOverviewPush(r.bytes()); break;
      case 13: out.payload = "tick"; out.tick = decodeTickPush(r.bytes()); break;
      case 14: out.payload = "klines"; out.klines = decodeKlinesResponse(r.bytes()); break;
      case 15: out.payload = "placeOrder"; out.placeOrder = decodeOrderAndBalances(r.bytes()); break;
      case 16: out.payload = "cancelOrder"; out.cancelOrder = decodeOrderAndBalances(r.bytes()); break;
      case 17: out.payload = "orders"; out.orders = decodeOrdersResponse(r.bytes()); break;
      case 18: out.payload = "balances"; out.balances = decodeBalancesResponse(r.bytes()); break;
      case 19: out.payload = "orderUpdate"; out.orderUpdate = decodeOrderAndBalances(r.bytes()); break;
      case 20: out.payload = "pong"; out.pong = decodePongResponse(r.bytes()); break;
      default: r.skipType(tag & 7);
    }
  }
  return out;
}

// ==================== Signing Algorithm (还原自 x4 / v4 / y4) ====================

export function generateNonce() {
  return crypto.randomBytes(16).toString("hex");
}

export function hmacSha256Hex(signingKey, dataBytes) {
  return crypto
    .createHmac("sha256", Buffer.from(signingKey, "utf8"))
    .update(dataBytes)
    .digest("hex");
}

/**
 * 对应原 JS 中的 x4(msg, signingKey)
 */
export function signClientMessage(msg, signingKey, { timestamp = Date.now(), nonce = generateNonce() } = {}) {
  const { signature: _ignored, ...rest } = msg;
  const unsignedObj = { ...rest, timestamp, nonce };
  const unsignedBytes = encodeClientMessage(unsignedObj);
  const signature = hmacSha256Hex(signingKey, unsignedBytes);
  const signedBytes = encodeClientMessage({ ...unsignedObj, signature });
  return {
    unsignedBytes,
    signature,
    signedBytes,
    meta: { timestamp, nonce, signature },
  };
}

// ==================== HTTP Login / Register ====================

async function httpAuth(baseUrl, endpoint, username, password) {
  const url = `${baseUrl.replace(/\/$/, "")}${endpoint}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${endpoint}: ${data.error || JSON.stringify(data)}`);
  }
  return data;
}

// ==================== CLI Arg Parser ====================

function stripQuotes(val) {
  if (typeof val !== "string" || val.length < 2) return val;
  const first = val[0];
  const last = val[val.length - 1];
  if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
    return val.slice(1, -1);
  }
  return val;
}

function tokenizeLine(line) {
  const tokens = [];
  let current = "";
  let quote = null;
  let hasToken = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && i + 1 < line.length && (line[i + 1] === quote || line[i + 1] === "\\")) {
        current += line[++i];
      } else if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
    } else if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
    } else {
      current += ch;
      hasToken = true;
    }
  }
  if (hasToken) tokens.push(current);
  return tokens;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const eqIdx = a.indexOf("=");
      if (eqIdx !== -1) {
        const k = a.slice(2, eqIdx);
        args[k] = stripQuotes(a.slice(eqIdx + 1));
        continue;
      }
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        args[k] = true;
      } else {
        args[k] = stripQuotes(next);
        i++;
      }
    }
  }
  return args;
}

function toWsUrl(httpUrl) {
  const u = new URL(httpUrl);
  const proto = u.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${u.host}/ws`;
}

// ==================== Self-Test ====================

function runSelfTest() {
  const key = "test_signing_key_123456";
  const fixedTs = 1700000000000;
  const fixedNonce = "00112233445566778899aabbccddeeff";

  const req = {
    requestId: "req-1",
    placeOrder: {
      symbol: "BTC/USDT",
      side: OrderSide.ORDER_SIDE_BUY,
      type: OrderType.ORDER_TYPE_LIMIT,
      quantity: 0.25,
      price: 65000.5,
    },
  };

  const { unsignedBytes, signature, signedBytes } = signClientMessage(req, key, {
    timestamp: fixedTs,
    nonce: fixedNonce,
  });

  // Verify signedBytes starts with unsignedBytes + field 22 (tag 178 = 0xb2 0x01, len 64 = 0x40, hex ascii)
  const expectedSuffix = Buffer.concat([
    Buffer.from([0xb2, 0x01, 0x40]),
    Buffer.from(signature, "utf8"),
  ]);
  const expectedSigned = Buffer.concat([unsignedBytes, expectedSuffix]);
  if (!signedBytes.equals(expectedSigned)) {
    throw new Error("Signed bytes mismatch!");
  }

  console.log("[SELF-TEST OK]");
  console.log("  unsigned hex:", unsignedBytes.toString("hex"));
  console.log("  signature   :", signature);
  console.log("  signed hex  :", signedBytes.toString("hex"));
}

// ==================== Interactive WS Debug Client ====================

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args["self-test"]) {
    runSelfTest();
    return;
  }

  if (args.help || (!args.url && !args.ws)) {
    console.log(`
CoinExchange Debug 手动发包脚本 (Node 22+)

参数:
  --url <http(s)://host:port>   后端地址（自动调用 /api/login 并推导 ws(s)://host:port/ws）
  --user <username>             登录用户名
  --pass <password>             登录密码
  --register                    先调用 /api/register 再登录
  --ws <ws(s)://host:port/ws>   直接指定 WebSocket 地址
  --token <accessToken>         直接提供 accessToken（跳过 HTTP 登录）
  --signing-key <signingKey>    直接提供 signingKey（跳过 HTTP 登录）
  --verbose                     打印每次发包/收包的原始 Hex 与签名细节
  --quiet-ticks                 默认静默忽略高频 tick 推送（默认开启）
  --show-ticks                  打印高频 tick 推送
  --self-test                   离线校验 Protobuf 编码与 HMAC-SHA256 签名
`);
    return;
  }

  let accessToken = args.token;
  let signingKey = args["signing-key"];
  let wsUrl = args.ws || toWsUrl(args.url);
  let verbose = Boolean(args.verbose);
  let showTicks = Boolean(args["show-ticks"]);

  if (!accessToken || !signingKey) {
    if (!args.url || !args.user || !args.pass) {
      console.error("错误: 请提供 (--url + --user + --pass) 或 (--ws + --token + --signing-key)");
      process.exit(1);
    }
    if (args.register) {
      console.log(`[HTTP] POST /api/register (${args.user})...`);
      try {
        await httpAuth(args.url, "/api/register", args.user, args.pass);
        console.log("[HTTP] 注册成功!");
      } catch (err) {
        console.warn(`[HTTP] 注册失败（忽略并继续登录）: ${err.message}`);
      }
    }
    console.log(`[HTTP] POST /api/login (${args.user})...`);
    const loginRes = await httpAuth(args.url, "/api/login", args.user, args.pass);
    accessToken = loginRes.accessToken;
    signingKey = loginRes.signingKey;
    console.log(`[HTTP] 登录成功! user=${JSON.stringify(loginRes.user)}`);
    console.log(`       accessToken=${accessToken}`);
    console.log(`       signingKey =${signingKey}`);
  }

  console.log(`[WS] 连接中: ${wsUrl}`);
  const ws = new WebSocket(wsUrl);
  ws.binaryType = "arraybuffer";

  let reqCounter = 0;
  let hbTimer = null;

  function sendPacket(payloadObj, customReqId) {
    if (ws.readyState !== WebSocket.OPEN) {
      console.error("[WS] 连接未就绪");
      return;
    }
    const requestId = customReqId ?? `req-${++reqCounter}`;
    const msg = { requestId, ...payloadObj };
    const { unsignedBytes, signature, signedBytes, meta } = signClientMessage(msg, signingKey);
    if (verbose) {
      console.log(`\n[SEND] requestId=${requestId} ts=${meta.timestamp} nonce=${meta.nonce}`);
      console.log(`  unsigned (${unsignedBytes.length}B): ${unsignedBytes.toString("hex")}`);
      console.log(`  sig      (HMAC) : ${signature}`);
      console.log(`  signed   (${signedBytes.length}B): ${signedBytes.toString("hex")}`);
    } else {
      console.log(`[SEND] ${requestId} ${JSON.stringify(payloadObj)}`);
    }
    ws.send(signedBytes);
  }

  ws.addEventListener("open", () => {
    console.log("[WS] 已连接，发送 AuthRequest...");
    sendPacket({ auth: { accessToken } }, `auth-${++reqCounter}`);
  });

  ws.addEventListener("message", (event) => {
    const raw = Buffer.from(event.data);
    let decoded;
    try {
      decoded = decodeServerMessage(raw);
    } catch (err) {
      console.error("[RECV] 解码失败:", err.message, "hex=", raw.toString("hex"));
      return;
    }

    if (decoded.payload === "tick" && !showTicks) return;

    if (verbose) {
      console.log(`\n[RECV RAW] (${raw.length}B): ${raw.toString("hex")}`);
    }
    console.log(`[RECV] payload=${decoded.payload} reqId=${decoded.requestId || "-"}`);
    console.log(JSON.stringify(decoded[decoded.payload], null, 2));

    if (decoded.payload === "auth" && decoded.auth?.authenticated) {
      console.log("[WS] 鉴权成功! 启动 25s 心跳，输入 help 查看手动发包指令。");
      hbTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          sendPacket({ ping: { timestamp: Date.now() } }, `hb-${++reqCounter}`);
        }
      }, 25000);
      startRepl();
    }
  });

  ws.addEventListener("close", (e) => {
    if (hbTimer) clearInterval(hbTimer);
    console.log(`[WS] 连接已关闭 code=${e.code} reason=${e.reason}`);
    process.exit(0);
  });

  ws.addEventListener("error", (e) => {
    console.error("[WS] 错误:", e.message || e);
  });

  let replStarted = false;
  function startRepl() {
    if (replStarted) return;
    replStarted = true;

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: "debug> ",
    });

    const printHelp = () => {
      console.log(`
可用手动发包指令:
  balances                              查询余额 (GetBalancesRequest)
  subscribe <SYM1> [SYM2 ...]           订阅行情 (如: subscribe BTC/USDT ETH/USDT)
  klines <SYMBOL> [limit=100]           获取 K 线 (如: klines BTC/USDT 50)
  orders [symbol] [side] [limit] [off]  查询订单 (side: 0=全部 1=买 2=卖)
  buy <SYMBOL> <qty> [limitPrice]       下单买入 (不传 price 为市价单，传 price 为限价单)
  sell <SYMBOL> <qty> [limitPrice]      下单卖出 (不传 price 为市价单，传 price 为限价单)
  cancel <orderId>                      撤单 (CancelOrderRequest)
  ping                                  手动发心跳包 (PingRequest)
  raw <JSON>                            发送任意 ClientMessage payload JSON
                                        例: raw {"getBalances":{}}
  verbose                               切换 Hex/签名 详细日志
  ticks                                 切换是否显示高频 tick 推送
  quit / exit                           断开并退出
`);
    };

    printHelp();
    rl.prompt();

    rl.on("line", (line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        rl.prompt();
        return;
      }
      const tokens = tokenizeLine(trimmed);
      if (!tokens.length) {
        rl.prompt();
        return;
      }
      const [cmd, ...rest] = tokens;
      try {
        switch (cmd) {
          case "help":
            printHelp();
            break;
          case "balances":
            sendPacket({ getBalances: {} });
            break;
          case "subscribe":
            sendPacket({ subscribeMarket: { symbols: rest.length ? rest : ["BTC/USDT", "ETH/USDT"] } });
            break;
          case "klines":
            sendPacket({ getKlines: { symbol: rest[0] || "BTC/USDT", limit: Number(rest[1] ?? 100) } });
            break;
          case "orders":
            sendPacket({
              getOrders: {
                symbol: rest[0] === "-" ? "" : (rest[0] ?? ""),
                side: Number(rest[1] ?? 0),
                limit: Number(rest[2] ?? 50),
                offset: Number(rest[3] ?? 0),
              },
            });
            break;
          case "buy":
          case "sell": {
            const symbol = rest[0];
            const quantity = Number(rest[1]);
            const hasPrice = rest[2] !== undefined;
            const price = hasPrice ? Number(rest[2]) : 0;
            if (!symbol || !Number.isFinite(quantity)) {
              console.log(`用法: ${cmd} <SYMBOL> <qty> [limitPrice]`);
              break;
            }
            sendPacket({
              placeOrder: {
                symbol,
                side: cmd === "buy" ? OrderSide.ORDER_SIDE_BUY : OrderSide.ORDER_SIDE_SELL,
                type: hasPrice ? OrderType.ORDER_TYPE_LIMIT : OrderType.ORDER_TYPE_MARKET,
                quantity,
                price,
              },
            });
            break;
          }
          case "cancel": {
            const orderId = Number(rest[0]);
            if (!Number.isFinite(orderId)) {
              console.log("用法: cancel <orderId>");
              break;
            }
            sendPacket({ cancelOrder: { orderId } });
            break;
          }
          case "ping":
            sendPacket({ ping: { timestamp: Date.now() } });
            break;
          case "raw": {
            let jsonStr = trimmed.slice(cmd.length).trim();
            if (
              (jsonStr.startsWith("'") && jsonStr.endsWith("'")) ||
              (jsonStr.startsWith('"') && jsonStr.endsWith('"'))
            ) {
              const unwrapped = jsonStr.slice(1, -1);
              jsonStr = jsonStr.startsWith('"') ? unwrapped.replace(/\\"/g, '"') : unwrapped.replace(/\\'/g, "'");
            }
            const obj = JSON.parse(jsonStr);
            sendPacket(obj);
            break;
          }
          case "verbose":
            verbose = !verbose;
            console.log(`verbose = ${verbose}`);
            break;
          case "ticks":
            showTicks = !showTicks;
            console.log(`showTicks = ${showTicks}`);
            break;
          case "quit":
          case "exit":
            ws.close(1000, "User exit");
            rl.close();
            return;
          default:
            console.log(`未知指令: ${cmd} (输入 help 查看帮助)`);
        }
      } catch (err) {
        console.error("执行指令失败:", err.message);
      }
      rl.prompt();
    });
  }
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
