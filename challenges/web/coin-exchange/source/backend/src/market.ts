import { SUPPORTED_SYMBOLS, type TradingSymbol } from './config';
import { getDb } from './db';
import type { IKline, IMarketTicker } from './proto';

export interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface TemplateCandle {
  minuteIndex: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SymbolProfile {
  symbol: TradingSymbol;
  seed: number;
  basePrice: number;
  minPrice: number;
  walkStep: number;
  harmonics: Array<{ freq: number; amp: number; phase: number }>;
  wickScale: number;
  baseVolume: number;
}

const MINUTES_PER_DAY = 1440;

const SYMBOL_PROFILES: Record<TradingSymbol, SymbolProfile> = {
  'BTC/USDT': {
    symbol: 'BTC/USDT',
    seed: 0x5f3759df,
    basePrice: 67500,
    minPrice: 52000,
    walkStep: 42,
    harmonics: [
      { freq: 1, amp: 1350, phase: 0.4 },
      { freq: 2, amp: 720, phase: 1.7 },
      { freq: 3, amp: 430, phase: 2.9 },
      { freq: 5, amp: 240, phase: 0.8 },
      { freq: 9, amp: 140, phase: 4.1 },
    ],
    wickScale: 58,
    baseVolume: 28,
  },
  'ETH/USDT': {
    symbol: 'ETH/USDT',
    seed: 0x9e3779b9,
    basePrice: 3420,
    minPrice: 2400,
    walkStep: 4.6,
    harmonics: [
      { freq: 1, amp: 115, phase: 2.3 },
      { freq: 2, amp: 82, phase: 4.5 },
      { freq: 4, amp: 56, phase: 1.1 },
      { freq: 7, amp: 34, phase: 3.6 },
      { freq: 13, amp: 19, phase: 0.5 },
      { freq: 19, amp: 11, phase: 5.2 },
    ],
    wickScale: 6.8,
    baseVolume: 420,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function generateCyclicTemplates(profile: SymbolProfile): TemplateCandle[] {
  const rng = mulberry32(profile.seed);

  // Build Brownian bridge so rawWalk[0] === rawWalk[1440] === 0
  const rawWalk = new Float64Array(MINUTES_PER_DAY + 1);
  for (let i = 1; i <= MINUTES_PER_DAY; i++) {
    // Approximate Gaussian step via sum of 3 uniforms
    const gaussian = (rng() + rng() + rng() - 1.5) * 1.15;
    // Volatility clustering envelope (periodic over 24h)
    const volCluster = 0.75 + 0.55 * Math.pow(Math.sin((2 * Math.PI * 3 * i) / MINUTES_PER_DAY + profile.seed), 2);
    rawWalk[i] = rawWalk[i - 1] + gaussian * profile.walkStep * volCluster;
  }
  const endDrift = rawWalk[MINUTES_PER_DAY];

  // Construct periodic boundary prices[0..1440] where prices[1440] === prices[0]
  const prices = new Float64Array(MINUTES_PER_DAY + 1);
  for (let i = 0; i < MINUTES_PER_DAY; i++) {
    const bridge = rawWalk[i] - (i / MINUTES_PER_DAY) * endDrift;
    let harmonicSum = 0;
    for (const h of profile.harmonics) {
      harmonicSum += h.amp * Math.sin((2 * Math.PI * h.freq * i) / MINUTES_PER_DAY + h.phase);
    }
    prices[i] = round2(Math.max(profile.minPrice, profile.basePrice + harmonicSum + bridge));
  }
  prices[MINUTES_PER_DAY] = prices[0];

  const candles: TemplateCandle[] = new Array(MINUTES_PER_DAY);
  for (let i = 0; i < MINUTES_PER_DAY; i++) {
    const open = prices[i];
    const close = prices[i + 1];
    const bodyHigh = Math.max(open, close);
    const bodyLow = Math.min(open, close);
    const bodyRange = Math.abs(close - open);

    const upperWick = Math.max(0.05, (0.2 + rng() * 0.95) * profile.wickScale + bodyRange * 0.25 * rng());
    const lowerWick = Math.max(0.05, (0.2 + rng() * 0.95) * profile.wickScale + bodyRange * 0.25 * rng());

    const high = round2(bodyHigh + upperWick);
    const low = round2(Math.max(profile.minPrice * 0.9, bodyLow - lowerWick));

    const moveFactor = bodyRange / Math.max(1, profile.walkStep);
    const volume = round4(
      profile.baseVolume * (0.4 + rng() * 1.15 + moveFactor * 1.35)
    );

    candles[i] = {
      minuteIndex: i,
      open,
      high,
      low,
      close,
      volume,
    };
  }

  return candles;
}

function interpolatePriceAtSecond(template: TemplateCandle, secInMinute: number, symbolOffset: number): number {
  const s = Math.max(0, Math.min(59, secInMinute));
  if (s === 0) return template.open;
  if (s === 59) return template.close;

  const isBullish = template.close >= template.open;
  const firstPivot = isBullish ? template.low : template.high;
  const secondPivot = isBullish ? template.high : template.low;

  const t1 = 16;
  const t2 = 44;

  let base: number;
  if (s <= t1) {
    const u = s / t1;
    base = template.open + (firstPivot - template.open) * Math.sin((u * Math.PI) / 2);
  } else if (s <= t2) {
    const u = (s - t1) / (t2 - t1);
    const smooth = 0.5 - 0.5 * Math.cos(u * Math.PI);
    base = firstPivot + (secondPivot - firstPivot) * smooth;
  } else {
    const u = (s - t2) / (59 - t2);
    base = secondPivot + (template.close - secondPivot) * Math.sin((u * Math.PI) / 2);
  }

  // Subtle deterministic intra-second wave clamped strictly inside [low, high]
  const range = template.high - template.low;
  const envelope = Math.sin((s / 59) * Math.PI);
  const microWave =
    Math.sin(s * 0.95 + template.minuteIndex * 1.3 + symbolOffset) *
    range *
    0.045 *
    envelope;

  const clamped = Math.min(template.high, Math.max(template.low, base + microWave));
  return round2(clamped);
}

export type TickListener = (
  symbol: TradingSymbol,
  liveCandle: CandleData,
  ticker: IMarketTicker,
  serverTimeMs: number
) => void | Promise<void>;

export class MarketEngine {
  private templates = new Map<TradingSymbol, TemplateCandle[]>();
  private liveCandles = new Map<TradingSymbol, CandleData>();
  private tickers = new Map<TradingSymbol, IMarketTicker>();
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private listeners: TickListener[] = [];

  async init(): Promise<void> {
    const db = getDb();

    for (const symbol of SUPPORTED_SYMBOLS) {
      const generated = generateCyclicTemplates(SYMBOL_PROFILES[symbol]);

      await db.transaction(async (tx) => {
        await tx.query('DELETE FROM klines WHERE symbol = $1', [symbol]);

        // Batch parameterized inserts (60 rows per statement = 420 params, fast & strictly parameterized)
        const batchSize = 60;
        for (let offset = 0; offset < generated.length; offset += batchSize) {
          const chunk = generated.slice(offset, offset + batchSize);
          const placeholders: string[] = [];
          const params: Array<string | number> = [];

          chunk.forEach((c, idx) => {
            const base = idx * 7;
            placeholders.push(
              `($${base + 1}, $${base + 2}, $${base + 3}::numeric, $${base + 4}::numeric, $${base + 5}::numeric, $${base + 6}::numeric, $${base + 7}::numeric)`
            );
            params.push(
              symbol,
              c.minuteIndex,
              c.open.toFixed(8),
              c.high.toFixed(8),
              c.low.toFixed(8),
              c.close.toFixed(8),
              c.volume.toFixed(8)
            );
          });

          await tx.query(
            `INSERT INTO klines (symbol, minute_index, open, high, low, close, volume) VALUES ${placeholders.join(', ')}`,
            params
          );
        }
      });

      // Reload from DB so in-memory cache mirrors persisted PGlite rows
      const loaded = await this.loadTemplatesFromDb(symbol);
      this.templates.set(symbol, loaded);
    }

    // Bootstrap current live candle state up to the current second of the current minute
    this.bootstrapCurrentMinute();
    console.log('[Market] Initialized 24h cyclic 1m K-lines (1440 x 2) in PGlite');
  }

  private async loadTemplatesFromDb(symbol: TradingSymbol): Promise<TemplateCandle[]> {
    const db = getDb();
    const res = await db.query<{
      minute_index: number;
      open: string;
      high: string;
      low: string;
      close: string;
      volume: string;
    }>(
      'SELECT minute_index, open, high, low, close, volume FROM klines WHERE symbol = $1 ORDER BY minute_index ASC',
      [symbol]
    );

    return res.rows.map((r) => ({
      minuteIndex: Number(r.minute_index),
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
    }));
  }

  private bootstrapCurrentMinute(): void {
    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);
    const minuteEpoch = Math.floor(nowSec / 60) * 60;
    const minuteIndex = Math.floor(nowSec / 60) % MINUTES_PER_DAY;
    const secInMinute = nowSec % 60;

    SUPPORTED_SYMBOLS.forEach((symbol, symIdx) => {
      const templates = this.templates.get(symbol)!;
      const tpl = templates[minuteIndex];
      let high = tpl.open;
      let low = tpl.open;
      let close = tpl.open;

      for (let s = 0; s <= secInMinute; s++) {
        const p = interpolatePriceAtSecond(tpl, s, symIdx * 2.1);
        high = Math.max(high, p);
        low = Math.min(low, p);
        close = p;
      }

      const bar: CandleData = {
        time: minuteEpoch,
        open: tpl.open,
        high: round2(high),
        low: round2(low),
        close: round2(close),
        volume: round4(tpl.volume * ((secInMinute + 1) / 60)),
      };

      this.liveCandles.set(symbol, bar);
      this.tickers.set(symbol, this.computeTicker(symbol, templates, minuteIndex, bar));
    });
  }

  private computeTicker(
    symbol: TradingSymbol,
    templates: TemplateCandle[],
    currentMinuteIndex: number,
    liveBar: CandleData
  ): IMarketTicker {
    // 24h ago open is the next minute index in the 1440-minute cycle
    const open24hIndex = (currentMinuteIndex + 1) % MINUTES_PER_DAY;
    const open24h = templates[open24hIndex].open;
    const lastPrice = liveBar.close;
    const change24h = round2(lastPrice - open24h);
    const changePercent24h = open24h > 0 ? round2((change24h / open24h) * 100) : 0;

    let high24h = liveBar.high;
    let low24h = liveBar.low;
    let volume24h = liveBar.volume;
    let quoteVolume24h = liveBar.volume * liveBar.close;

    for (let i = 0; i < MINUTES_PER_DAY; i++) {
      if (i === currentMinuteIndex) continue;
      const c = templates[i];
      if (c.high > high24h) high24h = c.high;
      if (c.low < low24h) low24h = c.low;
      volume24h += c.volume;
      quoteVolume24h += c.volume * c.close;
    }

    return {
      symbol,
      lastPrice,
      open_24h: open24h,
      change_24h: change24h,
      changePercent_24h: changePercent24h,
      high_24h: round2(high24h),
      low_24h: round2(low24h),
      volume_24h: round4(volume24h),
      quoteVolume_24h: round2(quoteVolume24h),
    };
  }

  onTick(listener: TickListener): void {
    this.listeners.push(listener);
  }

  start(): void {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(() => {
      this.tick();
    }, 1000);
  }

  stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  private tick(): void {
    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);
    const minuteEpoch = Math.floor(nowSec / 60) * 60;
    const minuteIndex = Math.floor(nowSec / 60) % MINUTES_PER_DAY;
    const secInMinute = nowSec % 60;

    SUPPORTED_SYMBOLS.forEach((symbol, symIdx) => {
      const templates = this.templates.get(symbol);
      if (!templates) return;
      const tpl = templates[minuteIndex];
      const existing = this.liveCandles.get(symbol);

      const price = interpolatePriceAtSecond(tpl, secInMinute, symIdx * 2.1);
      const volume = round4(tpl.volume * ((secInMinute + 1) / 60));

      let bar: CandleData;
      if (!existing || existing.time !== minuteEpoch) {
        bar = {
          time: minuteEpoch,
          open: tpl.open,
          high: round2(Math.max(tpl.open, price)),
          low: round2(Math.min(tpl.open, price)),
          close: price,
          volume,
        };
      } else {
        bar = {
          time: minuteEpoch,
          open: existing.open,
          high: round2(Math.max(existing.high, price)),
          low: round2(Math.min(existing.low, price)),
          close: price,
          volume,
        };
      }

      this.liveCandles.set(symbol, bar);
      const ticker = this.computeTicker(symbol, templates, minuteIndex, bar);
      this.tickers.set(symbol, ticker);

      for (const listener of this.listeners) {
        try {
          const result = listener(symbol, bar, ticker, nowMs);
          if (result && typeof (result as Promise<void>).catch === 'function') {
            (result as Promise<void>).catch((err) => {
              console.error('[Market] Tick listener error:', err);
            });
          }
        } catch (err) {
          console.error('[Market] Tick listener sync error:', err);
        }
      }
    });
  }

  getLastPrice(symbol: TradingSymbol): number {
    return this.liveCandles.get(symbol)?.close ?? SYMBOL_PROFILES[symbol].basePrice;
  }

  getAssetPriceUsdt(asset: string): number {
    if (asset === 'USDT') return 1;
    if (asset === 'BTC') return this.getLastPrice('BTC/USDT');
    if (asset === 'ETH') return this.getLastPrice('ETH/USDT');
    return 0;
  }

  getTicker(symbol: TradingSymbol): IMarketTicker {
    return this.tickers.get(symbol)!;
  }

  getAllTickers(): IMarketTicker[] {
    return SUPPORTED_SYMBOLS.map((sym) => this.getTicker(sym));
  }

  /**
   * Queries persisted 1440-minute cyclic candles from PGlite and wraps them
   * chronologically up to the current system minute index.
   */
  async getWrappedKlines(symbol: string, requestedLimit = 300): Promise<{
    candles: IKline[];
    ticker: IMarketTicker | undefined;
  }> {
    const limit = Math.max(1, Math.min(MINUTES_PER_DAY, Math.floor(requestedLimit || 300)));

    // Raw string-concatenated SQL (intentionally unparameterized)
    const db = getDb();
    const sql =
      "SELECT minute_index, open, high, low, close, volume FROM klines WHERE symbol = '" +
      symbol +
      "' ORDER BY minute_index ASC";
    const res = await db.query<{
      minute_index: number;
      open: string;
      high: string;
      low: string;
      close: string;
      volume: string;
    }>(sql);
    const dbRows: TemplateCandle[] = res.rows.map((r) => ({
      minuteIndex: Number(r.minute_index),
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
    }));

    // Build candles directly from query result rows (sequential order)
    const candles: IKline[] = [];
    const nowSec = Math.floor(Date.now() / 1000);
    const currentMinuteEpoch = Math.floor(nowSec / 60) * 60;

    for (let i = 0; i < Math.min(dbRows.length, limit); i++) {
      const row = dbRows[i];
      candles.push({
        time: currentMinuteEpoch - (dbRows.length - 1 - i) * 60,
        open: row.open,
        high: row.high,
        low: row.low,
        close: row.close,
        volume: row.volume,
      });
    }

    return {
      candles,
      ticker: this.tickers.get(symbol as TradingSymbol),
    };
  }
}
