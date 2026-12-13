import { ASSETS, getBaseAsset, isSupportedSymbol, type TradingSymbol } from './config';
import { getDb } from './db';
import type { MarketEngine } from './market';
import {
  OrderSide,
  OrderStatus,
  OrderType,
  type IBalance,
  type IOrder,
} from './proto';

const MIN_QUANTITY = 0.0001;
const MAX_QUANTITY = 1_000_000;
const MIN_PRICE = 0.01;
const MAX_PRICE = 10_000_000;
const MIN_TOTAL_USDT = 0.01;
const MAX_TOTAL_USDT = 1_000_000_000_000;

export class TradingError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'TradingError';
  }
}

interface OrderRow {
  id: string | number;
  user_id: string | number;
  symbol: string;
  side: string;
  order_type: string;
  status: string;
  price: string;
  executed_price: string;
  quantity: string;
  total_usdt: string;
  created_at: string | number;
  filled_at: string | number;
}

interface BalanceRow {
  asset: string;
  available: string;
  locked: string;
}

function round8(value: number): number {
  return Math.round(value * 1e8) / 1e8;
}

function toFixed8(value: number): string {
  return round8(value).toFixed(8);
}

function mapSideToProto(side: string): number {
  return side === 'BUY' ? OrderSide.ORDER_SIDE_BUY : OrderSide.ORDER_SIDE_SELL;
}

function mapTypeToProto(orderType: string): number {
  return orderType === 'MARKET' ? OrderType.ORDER_TYPE_MARKET : OrderType.ORDER_TYPE_LIMIT;
}

function mapStatusToProto(status: string): number {
  if (status === 'OPEN') return OrderStatus.ORDER_STATUS_OPEN;
  if (status === 'FILLED') return OrderStatus.ORDER_STATUS_FILLED;
  return OrderStatus.ORDER_STATUS_CANCELED;
}

function rowToOrder(row: OrderRow): IOrder {
  return {
    id: Number(row.id),
    symbol: row.symbol,
    side: mapSideToProto(row.side),
    type: mapTypeToProto(row.order_type),
    status: mapStatusToProto(row.status),
    price: Number(row.price),
    executedPrice: Number(row.executed_price),
    quantity: Number(row.quantity),
    totalUsdt: Number(row.total_usdt),
    createdAt: Number(row.created_at),
    filledAt: Number(row.filled_at),
  };
}

function formatBalances(
  rows: BalanceRow[],
  market: MarketEngine
): { balances: IBalance[]; totalEquityUsdt: number } {
  const rowMap = new Map<string, BalanceRow>();
  for (const r of rows) {
    rowMap.set(r.asset, r);
  }

  let totalEquity = 0;
  const balances: IBalance[] = ASSETS.map((asset) => {
    const r = rowMap.get(asset);
    const available = r ? Number(r.available) : 0;
    const locked = r ? Number(r.locked) : 0;
    const priceUsdt = market.getAssetPriceUsdt(asset);
    const valueUsdt = round8((available + locked) * priceUsdt);
    totalEquity += valueUsdt;

    return {
      asset,
      available,
      locked,
      priceUsdt,
      valueUsdt,
    };
  });

  return {
    balances,
    totalEquityUsdt: round8(totalEquity),
  };
}

export async function getUserBalances(
  userId: number,
  market: MarketEngine
): Promise<{ balances: IBalance[]; totalEquityUsdt: number }> {
  const db = getDb();
  const res = await db.query<BalanceRow>(
    'SELECT asset, available, locked FROM balances WHERE user_id = $1 ORDER BY asset ASC',
    [userId]
  );
  return formatBalances(res.rows, market);
}

export interface PlaceOrderInput {
  symbol: string;
  side: number;
  type: number;
  quantity: number;
  price?: number;
}

export async function placeOrder(
  userId: number,
  input: PlaceOrderInput,
  market: MarketEngine
): Promise<{ order: IOrder; balances: IBalance[]; totalEquityUsdt: number }> {
  if (!isSupportedSymbol(input.symbol)) {
    throw new TradingError('INVALID_SYMBOL', '不支持的交易对');
  }
  const symbol: TradingSymbol = input.symbol;
  const baseAsset = getBaseAsset(symbol);

  if (input.side !== OrderSide.ORDER_SIDE_BUY && input.side !== OrderSide.ORDER_SIDE_SELL) {
    throw new TradingError('INVALID_SIDE', '无效的买卖方向');
  }
  const sideStr = input.side === OrderSide.ORDER_SIDE_BUY ? 'BUY' : 'SELL';

  if (input.type !== OrderType.ORDER_TYPE_MARKET && input.type !== OrderType.ORDER_TYPE_LIMIT) {
    throw new TradingError('INVALID_TYPE', '无效的委托类型');
  }
  const typeStr = input.type === OrderType.ORDER_TYPE_MARKET ? 'MARKET' : 'LIMIT';

  const rawQty = Number(input.quantity);
  if (!Number.isFinite(rawQty) || rawQty < MIN_QUANTITY || rawQty > MAX_QUANTITY) {
    throw new TradingError(
      'INVALID_QUANTITY',
      `下单数量需在 ${MIN_QUANTITY} 到 ${MAX_QUANTITY} 之间`
    );
  }
  const qty = round8(rawQty);

  const livePrice = market.getLastPrice(symbol);
  if (!Number.isFinite(livePrice) || livePrice <= 0) {
    throw new TradingError('MARKET_UNAVAILABLE', '当前行情暂不可用');
  }

  let orderPrice = livePrice;
  if (typeStr === 'LIMIT') {
    const rawPrice = Number(input.price);
    if (!Number.isFinite(rawPrice) || rawPrice < MIN_PRICE || rawPrice > MAX_PRICE) {
      throw new TradingError(
        'INVALID_PRICE',
        `限价价格需在 ${MIN_PRICE} 到 ${MAX_PRICE} USDT 之间`
      );
    }
    orderPrice = round8(rawPrice);
  }

  // Determine whether this order fills immediately or rests on the book
  const fillsImmediately =
    typeStr === 'MARKET' ||
    (sideStr === 'BUY' && orderPrice >= livePrice) ||
    (sideStr === 'SELL' && orderPrice <= livePrice);

  const executionPrice = fillsImmediately ? livePrice : 0;
  const effectivePrice = fillsImmediately ? livePrice : orderPrice;
  const totalUsdt = round8(qty * effectivePrice);

  if (!Number.isFinite(totalUsdt) || totalUsdt < MIN_TOTAL_USDT || totalUsdt > MAX_TOTAL_USDT) {
    throw new TradingError(
      'ORDER_VALUE_OUT_OF_RANGE',
      `订单金额超出允许范围（最小 ${MIN_TOTAL_USDT} USDT）`
    );
  }

  const now = Date.now();
  const db = getDb();

  const result = await db.transaction(async (tx) => {
    if (sideStr === 'BUY') {
      if (fillsImmediately) {
        const deduct = await tx.query<{ available: string }>(
          `UPDATE balances
           SET available = available - $1::numeric
           WHERE user_id = $2 AND asset = 'USDT' AND available >= $1::numeric
           RETURNING available`,
          [toFixed8(totalUsdt), userId]
        );
        if (deduct.rows.length === 0) {
          throw new TradingError('INSUFFICIENT_BALANCE', 'USDT 可用余额不足，无法下单');
        }

        await tx.query(
          `UPDATE balances
           SET available = available + $1::numeric
           WHERE user_id = $2 AND asset = $3`,
          [toFixed8(qty), userId, baseAsset]
        );
      } else {
        const lockRes = await tx.query<{ available: string }>(
          `UPDATE balances
           SET available = available - $1::numeric,
               locked = locked + $1::numeric
           WHERE user_id = $2 AND asset = 'USDT' AND available >= $1::numeric
           RETURNING available`,
          [toFixed8(totalUsdt), userId]
        );
        if (lockRes.rows.length === 0) {
          throw new TradingError('INSUFFICIENT_BALANCE', 'USDT 可用余额不足，无法挂限价买单');
        }
      }
    } else {
      // SELL
      if (fillsImmediately) {
        const deduct = await tx.query<{ available: string }>(
          `UPDATE balances
           SET available = available - $1::numeric
           WHERE user_id = $2 AND asset = $3 AND available >= $1::numeric
           RETURNING available`,
          [toFixed8(qty), userId, baseAsset]
        );
        if (deduct.rows.length === 0) {
          throw new TradingError('INSUFFICIENT_BALANCE', `${baseAsset} 可用余额不足，无法卖出`);
        }

        await tx.query(
          `UPDATE balances
           SET available = available + $1::numeric
           WHERE user_id = $2 AND asset = 'USDT'`,
          [toFixed8(totalUsdt), userId]
        );
      } else {
        const lockRes = await tx.query<{ available: string }>(
          `UPDATE balances
           SET available = available - $1::numeric,
               locked = locked + $1::numeric
           WHERE user_id = $2 AND asset = $3 AND available >= $1::numeric
           RETURNING available`,
          [toFixed8(qty), userId, baseAsset]
        );
        if (lockRes.rows.length === 0) {
          throw new TradingError('INSUFFICIENT_BALANCE', `${baseAsset} 可用余额不足，无法挂限价卖单`);
        }
      }
    }

    const statusStr = fillsImmediately ? 'FILLED' : 'OPEN';
    const filledAt = fillsImmediately ? now : 0;

    const inserted = await tx.query<OrderRow>(
      `INSERT INTO orders (
         user_id, symbol, side, order_type, status,
         price, executed_price, quantity, total_usdt, created_at, filled_at
       )
       VALUES ($1, $2, $3, $4, $5, $6::numeric, $7::numeric, $8::numeric, $9::numeric, $10, $11)
       RETURNING *`,
      [
        userId,
        symbol,
        sideStr,
        typeStr,
        statusStr,
        toFixed8(orderPrice),
        toFixed8(executionPrice),
        toFixed8(qty),
        toFixed8(totalUsdt),
        now,
        filledAt,
      ]
    );

    const balRes = await tx.query<BalanceRow>(
      'SELECT asset, available, locked FROM balances WHERE user_id = $1 ORDER BY asset ASC',
      [userId]
    );

    const formatted = formatBalances(balRes.rows, market);
    return {
      order: rowToOrder(inserted.rows[0]),
      balances: formatted.balances,
      totalEquityUsdt: formatted.totalEquityUsdt,
    };
  });

  return result;
}

export async function cancelOrder(
  userId: number,
  orderId: number,
  market: MarketEngine
): Promise<{ order: IOrder; balances: IBalance[]; totalEquityUsdt: number }> {
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    throw new TradingError('INVALID_ORDER_ID', '无效的订单 ID');
  }

  const db = getDb();

  return await db.transaction(async (tx) => {
    const updated = await tx.query<OrderRow>(
      `UPDATE orders
       SET status = 'CANCELED'
       WHERE id = $1 AND user_id = $2 AND status = 'OPEN'
       RETURNING *`,
      [orderId, userId]
    );

    if (updated.rows.length === 0) {
      throw new TradingError('ORDER_NOT_CANCELABLE', '订单不存在或已成交/已撤销');
    }

    const row = updated.rows[0];
    const baseAsset = getBaseAsset(row.symbol as TradingSymbol);

    if (row.side === 'BUY') {
      await tx.query(
        `UPDATE balances
         SET locked = locked - $1::numeric,
             available = available + $1::numeric
         WHERE user_id = $2 AND asset = 'USDT' AND locked >= $1::numeric`,
        [row.total_usdt, userId]
      );
    } else {
      await tx.query(
        `UPDATE balances
         SET locked = locked - $1::numeric,
             available = available + $1::numeric
         WHERE user_id = $2 AND asset = $3 AND locked >= $1::numeric`,
        [row.quantity, userId, baseAsset]
      );
    }

    const balRes = await tx.query<BalanceRow>(
      'SELECT asset, available, locked FROM balances WHERE user_id = $1 ORDER BY asset ASC',
      [userId]
    );

    const formatted = formatBalances(balRes.rows, market);
    return {
      order: rowToOrder(row),
      balances: formatted.balances,
      totalEquityUsdt: formatted.totalEquityUsdt,
    };
  });
}

export interface MatchedOrderEvent {
  userId: number;
  order: IOrder;
  balances: IBalance[];
  totalEquityUsdt: number;
}

const matchingSymbols = new Set<TradingSymbol>();

export async function matchOpenLimitOrders(
  symbol: TradingSymbol,
  livePrice: number,
  market: MarketEngine
): Promise<MatchedOrderEvent[]> {
  if (matchingSymbols.has(symbol)) {
    return [];
  }
  matchingSymbols.add(symbol);

  try {
    const db = getDb();
    const candidates = await db.query<OrderRow>(
      `SELECT * FROM orders
       WHERE status = 'OPEN'
         AND symbol = $1
         AND (
           (side = 'BUY' AND price >= $2::numeric)
           OR (side = 'SELL' AND price <= $2::numeric)
         )
       ORDER BY created_at ASC, id ASC`,
      [symbol, toFixed8(livePrice)]
    );

    if (candidates.rows.length === 0) {
      return [];
    }

    const events: MatchedOrderEvent[] = [];
    const baseAsset = getBaseAsset(symbol);
    const now = Date.now();

    for (const candidate of candidates.rows) {
      const userId = Number(candidate.user_id);
      const orderId = Number(candidate.id);
      const limitPrice = Number(candidate.price);
      const qty = Number(candidate.quantity);
      const lockedUsdt = Number(candidate.total_usdt);

      const event = await db.transaction(async (tx) => {
        const filled = await tx.query<OrderRow>(
          `UPDATE orders
           SET status = 'FILLED',
               executed_price = $1::numeric,
               filled_at = $2
           WHERE id = $3 AND status = 'OPEN'
           RETURNING *`,
          [toFixed8(limitPrice), now, orderId]
        );

        if (filled.rows.length === 0) {
          return null;
        }

        if (candidate.side === 'BUY') {
          await tx.query(
            `UPDATE balances
             SET locked = locked - $1::numeric
             WHERE user_id = $2 AND asset = 'USDT' AND locked >= $1::numeric`,
            [toFixed8(lockedUsdt), userId]
          );
          await tx.query(
            `UPDATE balances
             SET available = available + $1::numeric
             WHERE user_id = $2 AND asset = $3`,
            [toFixed8(qty), userId, baseAsset]
          );
        } else {
          await tx.query(
            `UPDATE balances
             SET locked = locked - $1::numeric
             WHERE user_id = $2 AND asset = $3 AND locked >= $1::numeric`,
            [toFixed8(qty), userId, baseAsset]
          );
          await tx.query(
            `UPDATE balances
             SET available = available + $1::numeric
             WHERE user_id = $2 AND asset = 'USDT'`,
            [toFixed8(lockedUsdt), userId]
          );
        }

        const balRes = await tx.query<BalanceRow>(
          'SELECT asset, available, locked FROM balances WHERE user_id = $1 ORDER BY asset ASC',
          [userId]
        );
        const formatted = formatBalances(balRes.rows, market);

        return {
          userId,
          order: rowToOrder(filled.rows[0]),
          balances: formatted.balances,
          totalEquityUsdt: formatted.totalEquityUsdt,
        } satisfies MatchedOrderEvent;
      });

      if (event) {
        events.push(event);
      }
    }

    return events;
  } finally {
    matchingSymbols.delete(symbol);
  }
}

export interface GetOrdersFilter {
  symbol?: string;
  side?: number;
  limit?: number;
  offset?: number;
}

export async function getUserOrders(
  userId: number,
  filter: GetOrdersFilter
): Promise<{ orders: IOrder[]; total: number }> {
  const db = getDb();
  const conditions: string[] = ['user_id = $1'];
  const params: Array<string | number> = [userId];

  if (filter.symbol && filter.symbol.trim() !== '') {
    if (!isSupportedSymbol(filter.symbol)) {
      throw new TradingError('INVALID_SYMBOL', '无效的筛选交易对');
    }
    params.push(filter.symbol);
    conditions.push(`symbol = $${params.length}`);
  }

  if (filter.side === OrderSide.ORDER_SIDE_BUY) {
    params.push('BUY');
    conditions.push(`side = $${params.length}`);
  } else if (filter.side === OrderSide.ORDER_SIDE_SELL) {
    params.push('SELL');
    conditions.push(`side = $${params.length}`);
  }

  const whereClause = conditions.join(' AND ');
  const limit = Math.max(1, Math.min(200, Math.floor(filter.limit || 50)));
  const offset = Math.max(0, Math.floor(filter.offset || 0));

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM orders WHERE ${whereClause}`,
    params
  );
  const total = Number(countRes.rows[0]?.count ?? 0);

  const listParams = [...params, limit, offset];
  const rowsRes = await db.query<OrderRow>(
    `SELECT * FROM orders
     WHERE ${whereClause}
     ORDER BY created_at DESC, id DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams
  );

  return {
    orders: rowsRes.rows.map(rowToOrder),
    total,
  };
}
