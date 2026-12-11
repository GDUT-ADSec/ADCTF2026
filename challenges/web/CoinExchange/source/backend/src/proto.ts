import $protobufPkg from 'protobufjs/minimal.js';
import { coinexchange } from './proto/exchange.generated.js';

const $protobuf = ($protobufPkg as unknown as { default?: typeof $protobufPkg }).default ?? $protobufPkg;

export const SIGNATURE_FIELD_NUMBER = 22;

export const {
  ClientMessage,
  ServerMessage,
  OrderSide,
  OrderType,
  OrderStatus,
} = coinexchange;

export type IClientMessage = coinexchange.IClientMessage;
export type IServerMessage = coinexchange.IServerMessage;
export type IKline = coinexchange.IKline;
export type IMarketTicker = coinexchange.IMarketTicker;
export type IBalance = coinexchange.IBalance;
export type IOrder = coinexchange.IOrder;

export function decodeClientMessage(payload: Uint8Array): coinexchange.ClientMessage {
  return ClientMessage.decode(payload);
}

/**
 * Strips the trailing `signature` field (field #22) from raw ClientMessage wire bytes,
 * preserving the exact original bytes of all other fields for bit-exact HMAC verification.
 */
export function stripSignatureField(rawBytes: Uint8Array): {
  unsignedBytes: Uint8Array;
  signatureFieldCount: number;
} {
  const reader = $protobuf.Reader.create(rawBytes);
  const chunks: Uint8Array[] = [];
  let totalLen = 0;
  let signatureFieldCount = 0;

  while (reader.pos < reader.len) {
    const start = reader.pos;
    const tag = reader.uint32();
    const fieldNumber = tag >>> 3;
    const wireType = tag & 7;
    reader.skipType(wireType);
    const end = reader.pos;

    if (fieldNumber === SIGNATURE_FIELD_NUMBER) {
      signatureFieldCount += 1;
    } else {
      const slice = rawBytes.subarray(start, end);
      chunks.push(slice);
      totalLen += slice.length;
    }
  }

  const unsignedBytes = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    unsignedBytes.set(c, offset);
    offset += c.length;
  }

  return { unsignedBytes, signatureFieldCount };
}

export function encodeServerMessage(message: coinexchange.IServerMessage): Uint8Array {
  return ServerMessage.encode(ServerMessage.create(message)).finish();
}
