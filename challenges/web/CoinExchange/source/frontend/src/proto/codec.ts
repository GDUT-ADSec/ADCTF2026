import { coinexchange } from './exchange.generated.js';
import { generateNonce, hmacSha256Hex } from '../utils/hmac';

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

/**
 * Encodes a single flat ClientMessage with `timestamp`, `nonce`, and trailing `signature`
 * field appended directly to the packet (no outer wrapper message).
 */
export function encodeSignedClientMessage(msg: IClientMessage, signingKey: string): Uint8Array {
  const { signature: _ignored, ...base } = msg;
  const unsignedMsg: IClientMessage = {
    ...base,
    timestamp: Date.now(),
    nonce: generateNonce(),
  };
  const unsignedBytes = ClientMessage.encode(ClientMessage.create(unsignedMsg)).finish();
  const signature = hmacSha256Hex(signingKey, [unsignedBytes]);

  return ClientMessage.encode(
    ClientMessage.create({
      ...unsignedMsg,
      signature,
    })
  ).finish();
}

export function decodeServerMessage(buffer: ArrayBuffer | Uint8Array): coinexchange.ServerMessage {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return ServerMessage.decode(bytes);
}
