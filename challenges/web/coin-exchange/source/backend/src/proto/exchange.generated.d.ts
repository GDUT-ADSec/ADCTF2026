import * as $protobuf from "protobufjs";
import Long = require("long");
/** Namespace coinexchange. */
export namespace coinexchange {

    /** OrderSide enum. */
    enum OrderSide {
        ORDER_SIDE_UNSPECIFIED = 0,
        ORDER_SIDE_BUY = 1,
        ORDER_SIDE_SELL = 2
    }

    /** OrderType enum. */
    enum OrderType {
        ORDER_TYPE_UNSPECIFIED = 0,
        ORDER_TYPE_MARKET = 1,
        ORDER_TYPE_LIMIT = 2
    }

    /** OrderStatus enum. */
    enum OrderStatus {
        ORDER_STATUS_UNSPECIFIED = 0,
        ORDER_STATUS_OPEN = 1,
        ORDER_STATUS_FILLED = 2,
        ORDER_STATUS_CANCELED = 3
    }

    /** Properties of a Kline. */
    interface IKline {

        /** Kline time */
        time?: (number|null);

        /** Kline open */
        open?: (number|null);

        /** Kline high */
        high?: (number|null);

        /** Kline low */
        low?: (number|null);

        /** Kline close */
        close?: (number|null);

        /** Kline volume */
        volume?: (number|null);
    }

    /** Represents a Kline. */
    class Kline implements IKline {

        /**
         * Constructs a new Kline.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IKline);

        /** Kline time. */
        public time: number;

        /** Kline open. */
        public open: number;

        /** Kline high. */
        public high: number;

        /** Kline low. */
        public low: number;

        /** Kline close. */
        public close: number;

        /** Kline volume. */
        public volume: number;

        /**
         * Creates a new Kline instance using the specified properties.
         * @param [properties] Properties to set
         * @returns Kline instance
         */
        public static create(properties?: coinexchange.IKline): coinexchange.Kline;

        /**
         * Encodes the specified Kline message. Does not implicitly {@link coinexchange.Kline.verify|verify} messages.
         * @param message Kline message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IKline, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a Kline message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns Kline
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.Kline;

        /**
         * Gets the default type url for Kline
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a MarketTicker. */
    interface IMarketTicker {

        /** MarketTicker symbol */
        symbol?: (string|null);

        /** MarketTicker lastPrice */
        lastPrice?: (number|null);

        /** MarketTicker open_24h */
        open_24h?: (number|null);

        /** MarketTicker change_24h */
        change_24h?: (number|null);

        /** MarketTicker changePercent_24h */
        changePercent_24h?: (number|null);

        /** MarketTicker high_24h */
        high_24h?: (number|null);

        /** MarketTicker low_24h */
        low_24h?: (number|null);

        /** MarketTicker volume_24h */
        volume_24h?: (number|null);

        /** MarketTicker quoteVolume_24h */
        quoteVolume_24h?: (number|null);
    }

    /** Represents a MarketTicker. */
    class MarketTicker implements IMarketTicker {

        /**
         * Constructs a new MarketTicker.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IMarketTicker);

        /** MarketTicker symbol. */
        public symbol: string;

        /** MarketTicker lastPrice. */
        public lastPrice: number;

        /** MarketTicker open_24h. */
        public open_24h: number;

        /** MarketTicker change_24h. */
        public change_24h: number;

        /** MarketTicker changePercent_24h. */
        public changePercent_24h: number;

        /** MarketTicker high_24h. */
        public high_24h: number;

        /** MarketTicker low_24h. */
        public low_24h: number;

        /** MarketTicker volume_24h. */
        public volume_24h: number;

        /** MarketTicker quoteVolume_24h. */
        public quoteVolume_24h: number;

        /**
         * Creates a new MarketTicker instance using the specified properties.
         * @param [properties] Properties to set
         * @returns MarketTicker instance
         */
        public static create(properties?: coinexchange.IMarketTicker): coinexchange.MarketTicker;

        /**
         * Encodes the specified MarketTicker message. Does not implicitly {@link coinexchange.MarketTicker.verify|verify} messages.
         * @param message MarketTicker message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IMarketTicker, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a MarketTicker message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns MarketTicker
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.MarketTicker;

        /**
         * Gets the default type url for MarketTicker
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a Balance. */
    interface IBalance {

        /** Balance asset */
        asset?: (string|null);

        /** Balance available */
        available?: (number|null);

        /** Balance locked */
        locked?: (number|null);

        /** Balance priceUsdt */
        priceUsdt?: (number|null);

        /** Balance valueUsdt */
        valueUsdt?: (number|null);
    }

    /** Represents a Balance. */
    class Balance implements IBalance {

        /**
         * Constructs a new Balance.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IBalance);

        /** Balance asset. */
        public asset: string;

        /** Balance available. */
        public available: number;

        /** Balance locked. */
        public locked: number;

        /** Balance priceUsdt. */
        public priceUsdt: number;

        /** Balance valueUsdt. */
        public valueUsdt: number;

        /**
         * Creates a new Balance instance using the specified properties.
         * @param [properties] Properties to set
         * @returns Balance instance
         */
        public static create(properties?: coinexchange.IBalance): coinexchange.Balance;

        /**
         * Encodes the specified Balance message. Does not implicitly {@link coinexchange.Balance.verify|verify} messages.
         * @param message Balance message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IBalance, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a Balance message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns Balance
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.Balance;

        /**
         * Gets the default type url for Balance
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an Order. */
    interface IOrder {

        /** Order id */
        id?: (number|null);

        /** Order symbol */
        symbol?: (string|null);

        /** Order side */
        side?: (coinexchange.OrderSide|null);

        /** Order type */
        type?: (coinexchange.OrderType|null);

        /** Order status */
        status?: (coinexchange.OrderStatus|null);

        /** Order price */
        price?: (number|null);

        /** Order executedPrice */
        executedPrice?: (number|null);

        /** Order quantity */
        quantity?: (number|null);

        /** Order totalUsdt */
        totalUsdt?: (number|null);

        /** Order createdAt */
        createdAt?: (number|null);

        /** Order filledAt */
        filledAt?: (number|null);
    }

    /** Represents an Order. */
    class Order implements IOrder {

        /**
         * Constructs a new Order.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IOrder);

        /** Order id. */
        public id: number;

        /** Order symbol. */
        public symbol: string;

        /** Order side. */
        public side: coinexchange.OrderSide;

        /** Order type. */
        public type: coinexchange.OrderType;

        /** Order status. */
        public status: coinexchange.OrderStatus;

        /** Order price. */
        public price: number;

        /** Order executedPrice. */
        public executedPrice: number;

        /** Order quantity. */
        public quantity: number;

        /** Order totalUsdt. */
        public totalUsdt: number;

        /** Order createdAt. */
        public createdAt: number;

        /** Order filledAt. */
        public filledAt: number;

        /**
         * Creates a new Order instance using the specified properties.
         * @param [properties] Properties to set
         * @returns Order instance
         */
        public static create(properties?: coinexchange.IOrder): coinexchange.Order;

        /**
         * Encodes the specified Order message. Does not implicitly {@link coinexchange.Order.verify|verify} messages.
         * @param message Order message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IOrder, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an Order message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns Order
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.Order;

        /**
         * Gets the default type url for Order
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an AuthRequest. */
    interface IAuthRequest {

        /** AuthRequest accessToken */
        accessToken?: (string|null);
    }

    /** Represents an AuthRequest. */
    class AuthRequest implements IAuthRequest {

        /**
         * Constructs a new AuthRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IAuthRequest);

        /** AuthRequest accessToken. */
        public accessToken: string;

        /**
         * Creates a new AuthRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns AuthRequest instance
         */
        public static create(properties?: coinexchange.IAuthRequest): coinexchange.AuthRequest;

        /**
         * Encodes the specified AuthRequest message. Does not implicitly {@link coinexchange.AuthRequest.verify|verify} messages.
         * @param message AuthRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IAuthRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an AuthRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns AuthRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.AuthRequest;

        /**
         * Gets the default type url for AuthRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a SubscribeMarketRequest. */
    interface ISubscribeMarketRequest {

        /** SubscribeMarketRequest symbols */
        symbols?: (string[]|null);
    }

    /** Represents a SubscribeMarketRequest. */
    class SubscribeMarketRequest implements ISubscribeMarketRequest {

        /**
         * Constructs a new SubscribeMarketRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.ISubscribeMarketRequest);

        /** SubscribeMarketRequest symbols. */
        public symbols: string[];

        /**
         * Creates a new SubscribeMarketRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns SubscribeMarketRequest instance
         */
        public static create(properties?: coinexchange.ISubscribeMarketRequest): coinexchange.SubscribeMarketRequest;

        /**
         * Encodes the specified SubscribeMarketRequest message. Does not implicitly {@link coinexchange.SubscribeMarketRequest.verify|verify} messages.
         * @param message SubscribeMarketRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.ISubscribeMarketRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a SubscribeMarketRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns SubscribeMarketRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.SubscribeMarketRequest;

        /**
         * Gets the default type url for SubscribeMarketRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a GetKlinesRequest. */
    interface IGetKlinesRequest {

        /** GetKlinesRequest symbol */
        symbol?: (string|null);

        /** GetKlinesRequest limit */
        limit?: (number|null);
    }

    /** Represents a GetKlinesRequest. */
    class GetKlinesRequest implements IGetKlinesRequest {

        /**
         * Constructs a new GetKlinesRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IGetKlinesRequest);

        /** GetKlinesRequest symbol. */
        public symbol: string;

        /** GetKlinesRequest limit. */
        public limit: number;

        /**
         * Creates a new GetKlinesRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns GetKlinesRequest instance
         */
        public static create(properties?: coinexchange.IGetKlinesRequest): coinexchange.GetKlinesRequest;

        /**
         * Encodes the specified GetKlinesRequest message. Does not implicitly {@link coinexchange.GetKlinesRequest.verify|verify} messages.
         * @param message GetKlinesRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IGetKlinesRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a GetKlinesRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns GetKlinesRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.GetKlinesRequest;

        /**
         * Gets the default type url for GetKlinesRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a PlaceOrderRequest. */
    interface IPlaceOrderRequest {

        /** PlaceOrderRequest symbol */
        symbol?: (string|null);

        /** PlaceOrderRequest side */
        side?: (coinexchange.OrderSide|null);

        /** PlaceOrderRequest type */
        type?: (coinexchange.OrderType|null);

        /** PlaceOrderRequest quantity */
        quantity?: (number|null);

        /** PlaceOrderRequest price */
        price?: (number|null);
    }

    /** Represents a PlaceOrderRequest. */
    class PlaceOrderRequest implements IPlaceOrderRequest {

        /**
         * Constructs a new PlaceOrderRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IPlaceOrderRequest);

        /** PlaceOrderRequest symbol. */
        public symbol: string;

        /** PlaceOrderRequest side. */
        public side: coinexchange.OrderSide;

        /** PlaceOrderRequest type. */
        public type: coinexchange.OrderType;

        /** PlaceOrderRequest quantity. */
        public quantity: number;

        /** PlaceOrderRequest price. */
        public price: number;

        /**
         * Creates a new PlaceOrderRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns PlaceOrderRequest instance
         */
        public static create(properties?: coinexchange.IPlaceOrderRequest): coinexchange.PlaceOrderRequest;

        /**
         * Encodes the specified PlaceOrderRequest message. Does not implicitly {@link coinexchange.PlaceOrderRequest.verify|verify} messages.
         * @param message PlaceOrderRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IPlaceOrderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a PlaceOrderRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns PlaceOrderRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.PlaceOrderRequest;

        /**
         * Gets the default type url for PlaceOrderRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a CancelOrderRequest. */
    interface ICancelOrderRequest {

        /** CancelOrderRequest orderId */
        orderId?: (number|null);
    }

    /** Represents a CancelOrderRequest. */
    class CancelOrderRequest implements ICancelOrderRequest {

        /**
         * Constructs a new CancelOrderRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.ICancelOrderRequest);

        /** CancelOrderRequest orderId. */
        public orderId: number;

        /**
         * Creates a new CancelOrderRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns CancelOrderRequest instance
         */
        public static create(properties?: coinexchange.ICancelOrderRequest): coinexchange.CancelOrderRequest;

        /**
         * Encodes the specified CancelOrderRequest message. Does not implicitly {@link coinexchange.CancelOrderRequest.verify|verify} messages.
         * @param message CancelOrderRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.ICancelOrderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a CancelOrderRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns CancelOrderRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.CancelOrderRequest;

        /**
         * Gets the default type url for CancelOrderRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a GetOrdersRequest. */
    interface IGetOrdersRequest {

        /** GetOrdersRequest symbol */
        symbol?: (string|null);

        /** GetOrdersRequest side */
        side?: (coinexchange.OrderSide|null);

        /** GetOrdersRequest limit */
        limit?: (number|null);

        /** GetOrdersRequest offset */
        offset?: (number|null);
    }

    /** Represents a GetOrdersRequest. */
    class GetOrdersRequest implements IGetOrdersRequest {

        /**
         * Constructs a new GetOrdersRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IGetOrdersRequest);

        /** GetOrdersRequest symbol. */
        public symbol: string;

        /** GetOrdersRequest side. */
        public side: coinexchange.OrderSide;

        /** GetOrdersRequest limit. */
        public limit: number;

        /** GetOrdersRequest offset. */
        public offset: number;

        /**
         * Creates a new GetOrdersRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns GetOrdersRequest instance
         */
        public static create(properties?: coinexchange.IGetOrdersRequest): coinexchange.GetOrdersRequest;

        /**
         * Encodes the specified GetOrdersRequest message. Does not implicitly {@link coinexchange.GetOrdersRequest.verify|verify} messages.
         * @param message GetOrdersRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IGetOrdersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a GetOrdersRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns GetOrdersRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.GetOrdersRequest;

        /**
         * Gets the default type url for GetOrdersRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a GetBalancesRequest. */
    interface IGetBalancesRequest {
    }

    /** Represents a GetBalancesRequest. */
    class GetBalancesRequest implements IGetBalancesRequest {

        /**
         * Constructs a new GetBalancesRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IGetBalancesRequest);

        /**
         * Creates a new GetBalancesRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns GetBalancesRequest instance
         */
        public static create(properties?: coinexchange.IGetBalancesRequest): coinexchange.GetBalancesRequest;

        /**
         * Encodes the specified GetBalancesRequest message. Does not implicitly {@link coinexchange.GetBalancesRequest.verify|verify} messages.
         * @param message GetBalancesRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IGetBalancesRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a GetBalancesRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns GetBalancesRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.GetBalancesRequest;

        /**
         * Gets the default type url for GetBalancesRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a PingRequest. */
    interface IPingRequest {

        /** PingRequest timestamp */
        timestamp?: (number|null);
    }

    /** Represents a PingRequest. */
    class PingRequest implements IPingRequest {

        /**
         * Constructs a new PingRequest.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IPingRequest);

        /** PingRequest timestamp. */
        public timestamp: number;

        /**
         * Creates a new PingRequest instance using the specified properties.
         * @param [properties] Properties to set
         * @returns PingRequest instance
         */
        public static create(properties?: coinexchange.IPingRequest): coinexchange.PingRequest;

        /**
         * Encodes the specified PingRequest message. Does not implicitly {@link coinexchange.PingRequest.verify|verify} messages.
         * @param message PingRequest message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IPingRequest, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a PingRequest message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns PingRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.PingRequest;

        /**
         * Gets the default type url for PingRequest
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a ClientMessage. */
    interface IClientMessage {

        /** ClientMessage requestId */
        requestId?: (string|null);

        /** ClientMessage auth */
        auth?: (coinexchange.IAuthRequest|null);

        /** ClientMessage subscribeMarket */
        subscribeMarket?: (coinexchange.ISubscribeMarketRequest|null);

        /** ClientMessage getKlines */
        getKlines?: (coinexchange.IGetKlinesRequest|null);

        /** ClientMessage placeOrder */
        placeOrder?: (coinexchange.IPlaceOrderRequest|null);

        /** ClientMessage cancelOrder */
        cancelOrder?: (coinexchange.ICancelOrderRequest|null);

        /** ClientMessage getOrders */
        getOrders?: (coinexchange.IGetOrdersRequest|null);

        /** ClientMessage getBalances */
        getBalances?: (coinexchange.IGetBalancesRequest|null);

        /** ClientMessage ping */
        ping?: (coinexchange.IPingRequest|null);

        /** ClientMessage timestamp */
        timestamp?: (number|null);

        /** ClientMessage nonce */
        nonce?: (string|null);

        /** ClientMessage signature */
        signature?: (string|null);
    }

    /** Represents a ClientMessage. */
    class ClientMessage implements IClientMessage {

        /**
         * Constructs a new ClientMessage.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IClientMessage);

        /** ClientMessage requestId. */
        public requestId: string;

        /** ClientMessage auth. */
        public auth?: (coinexchange.IAuthRequest|null);

        /** ClientMessage subscribeMarket. */
        public subscribeMarket?: (coinexchange.ISubscribeMarketRequest|null);

        /** ClientMessage getKlines. */
        public getKlines?: (coinexchange.IGetKlinesRequest|null);

        /** ClientMessage placeOrder. */
        public placeOrder?: (coinexchange.IPlaceOrderRequest|null);

        /** ClientMessage cancelOrder. */
        public cancelOrder?: (coinexchange.ICancelOrderRequest|null);

        /** ClientMessage getOrders. */
        public getOrders?: (coinexchange.IGetOrdersRequest|null);

        /** ClientMessage getBalances. */
        public getBalances?: (coinexchange.IGetBalancesRequest|null);

        /** ClientMessage ping. */
        public ping?: (coinexchange.IPingRequest|null);

        /** ClientMessage timestamp. */
        public timestamp: number;

        /** ClientMessage nonce. */
        public nonce: string;

        /** ClientMessage signature. */
        public signature: string;

        /** ClientMessage payload. */
        public payload?: ("auth"|"subscribeMarket"|"getKlines"|"placeOrder"|"cancelOrder"|"getOrders"|"getBalances"|"ping");

        /**
         * Creates a new ClientMessage instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ClientMessage instance
         */
        public static create(properties?: coinexchange.IClientMessage): coinexchange.ClientMessage;

        /**
         * Encodes the specified ClientMessage message. Does not implicitly {@link coinexchange.ClientMessage.verify|verify} messages.
         * @param message ClientMessage message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IClientMessage, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ClientMessage message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ClientMessage
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.ClientMessage;

        /**
         * Gets the default type url for ClientMessage
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an ErrorResponse. */
    interface IErrorResponse {

        /** ErrorResponse code */
        code?: (string|null);

        /** ErrorResponse message */
        message?: (string|null);
    }

    /** Represents an ErrorResponse. */
    class ErrorResponse implements IErrorResponse {

        /**
         * Constructs a new ErrorResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IErrorResponse);

        /** ErrorResponse code. */
        public code: string;

        /** ErrorResponse message. */
        public message: string;

        /**
         * Creates a new ErrorResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ErrorResponse instance
         */
        public static create(properties?: coinexchange.IErrorResponse): coinexchange.ErrorResponse;

        /**
         * Encodes the specified ErrorResponse message. Does not implicitly {@link coinexchange.ErrorResponse.verify|verify} messages.
         * @param message ErrorResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IErrorResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an ErrorResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ErrorResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.ErrorResponse;

        /**
         * Gets the default type url for ErrorResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an AuthResponse. */
    interface IAuthResponse {

        /** AuthResponse authenticated */
        authenticated?: (boolean|null);

        /** AuthResponse userId */
        userId?: (number|null);

        /** AuthResponse username */
        username?: (string|null);

        /** AuthResponse message */
        message?: (string|null);
    }

    /** Represents an AuthResponse. */
    class AuthResponse implements IAuthResponse {

        /**
         * Constructs a new AuthResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IAuthResponse);

        /** AuthResponse authenticated. */
        public authenticated: boolean;

        /** AuthResponse userId. */
        public userId: number;

        /** AuthResponse username. */
        public username: string;

        /** AuthResponse message. */
        public message: string;

        /**
         * Creates a new AuthResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns AuthResponse instance
         */
        public static create(properties?: coinexchange.IAuthResponse): coinexchange.AuthResponse;

        /**
         * Encodes the specified AuthResponse message. Does not implicitly {@link coinexchange.AuthResponse.verify|verify} messages.
         * @param message AuthResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IAuthResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an AuthResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns AuthResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.AuthResponse;

        /**
         * Gets the default type url for AuthResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a MarketOverviewPush. */
    interface IMarketOverviewPush {

        /** MarketOverviewPush tickers */
        tickers?: (coinexchange.IMarketTicker[]|null);

        /** MarketOverviewPush serverTime */
        serverTime?: (number|null);
    }

    /** Represents a MarketOverviewPush. */
    class MarketOverviewPush implements IMarketOverviewPush {

        /**
         * Constructs a new MarketOverviewPush.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IMarketOverviewPush);

        /** MarketOverviewPush tickers. */
        public tickers: coinexchange.IMarketTicker[];

        /** MarketOverviewPush serverTime. */
        public serverTime: number;

        /**
         * Creates a new MarketOverviewPush instance using the specified properties.
         * @param [properties] Properties to set
         * @returns MarketOverviewPush instance
         */
        public static create(properties?: coinexchange.IMarketOverviewPush): coinexchange.MarketOverviewPush;

        /**
         * Encodes the specified MarketOverviewPush message. Does not implicitly {@link coinexchange.MarketOverviewPush.verify|verify} messages.
         * @param message MarketOverviewPush message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IMarketOverviewPush, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a MarketOverviewPush message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns MarketOverviewPush
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.MarketOverviewPush;

        /**
         * Gets the default type url for MarketOverviewPush
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a TickPush. */
    interface ITickPush {

        /** TickPush symbol */
        symbol?: (string|null);

        /** TickPush price */
        price?: (number|null);

        /** TickPush currentKline */
        currentKline?: (coinexchange.IKline|null);

        /** TickPush ticker */
        ticker?: (coinexchange.IMarketTicker|null);

        /** TickPush serverTime */
        serverTime?: (number|null);
    }

    /** Represents a TickPush. */
    class TickPush implements ITickPush {

        /**
         * Constructs a new TickPush.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.ITickPush);

        /** TickPush symbol. */
        public symbol: string;

        /** TickPush price. */
        public price: number;

        /** TickPush currentKline. */
        public currentKline?: (coinexchange.IKline|null);

        /** TickPush ticker. */
        public ticker?: (coinexchange.IMarketTicker|null);

        /** TickPush serverTime. */
        public serverTime: number;

        /**
         * Creates a new TickPush instance using the specified properties.
         * @param [properties] Properties to set
         * @returns TickPush instance
         */
        public static create(properties?: coinexchange.ITickPush): coinexchange.TickPush;

        /**
         * Encodes the specified TickPush message. Does not implicitly {@link coinexchange.TickPush.verify|verify} messages.
         * @param message TickPush message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.ITickPush, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a TickPush message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns TickPush
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.TickPush;

        /**
         * Gets the default type url for TickPush
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a KlinesResponse. */
    interface IKlinesResponse {

        /** KlinesResponse symbol */
        symbol?: (string|null);

        /** KlinesResponse candles */
        candles?: (coinexchange.IKline[]|null);

        /** KlinesResponse ticker */
        ticker?: (coinexchange.IMarketTicker|null);
    }

    /** Represents a KlinesResponse. */
    class KlinesResponse implements IKlinesResponse {

        /**
         * Constructs a new KlinesResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IKlinesResponse);

        /** KlinesResponse symbol. */
        public symbol: string;

        /** KlinesResponse candles. */
        public candles: coinexchange.IKline[];

        /** KlinesResponse ticker. */
        public ticker?: (coinexchange.IMarketTicker|null);

        /**
         * Creates a new KlinesResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns KlinesResponse instance
         */
        public static create(properties?: coinexchange.IKlinesResponse): coinexchange.KlinesResponse;

        /**
         * Encodes the specified KlinesResponse message. Does not implicitly {@link coinexchange.KlinesResponse.verify|verify} messages.
         * @param message KlinesResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IKlinesResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a KlinesResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns KlinesResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.KlinesResponse;

        /**
         * Gets the default type url for KlinesResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a PlaceOrderResponse. */
    interface IPlaceOrderResponse {

        /** PlaceOrderResponse order */
        order?: (coinexchange.IOrder|null);

        /** PlaceOrderResponse balances */
        balances?: (coinexchange.IBalance[]|null);

        /** PlaceOrderResponse totalEquityUsdt */
        totalEquityUsdt?: (number|null);
    }

    /** Represents a PlaceOrderResponse. */
    class PlaceOrderResponse implements IPlaceOrderResponse {

        /**
         * Constructs a new PlaceOrderResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IPlaceOrderResponse);

        /** PlaceOrderResponse order. */
        public order?: (coinexchange.IOrder|null);

        /** PlaceOrderResponse balances. */
        public balances: coinexchange.IBalance[];

        /** PlaceOrderResponse totalEquityUsdt. */
        public totalEquityUsdt: number;

        /**
         * Creates a new PlaceOrderResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns PlaceOrderResponse instance
         */
        public static create(properties?: coinexchange.IPlaceOrderResponse): coinexchange.PlaceOrderResponse;

        /**
         * Encodes the specified PlaceOrderResponse message. Does not implicitly {@link coinexchange.PlaceOrderResponse.verify|verify} messages.
         * @param message PlaceOrderResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IPlaceOrderResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a PlaceOrderResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns PlaceOrderResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.PlaceOrderResponse;

        /**
         * Gets the default type url for PlaceOrderResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a CancelOrderResponse. */
    interface ICancelOrderResponse {

        /** CancelOrderResponse order */
        order?: (coinexchange.IOrder|null);

        /** CancelOrderResponse balances */
        balances?: (coinexchange.IBalance[]|null);

        /** CancelOrderResponse totalEquityUsdt */
        totalEquityUsdt?: (number|null);
    }

    /** Represents a CancelOrderResponse. */
    class CancelOrderResponse implements ICancelOrderResponse {

        /**
         * Constructs a new CancelOrderResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.ICancelOrderResponse);

        /** CancelOrderResponse order. */
        public order?: (coinexchange.IOrder|null);

        /** CancelOrderResponse balances. */
        public balances: coinexchange.IBalance[];

        /** CancelOrderResponse totalEquityUsdt. */
        public totalEquityUsdt: number;

        /**
         * Creates a new CancelOrderResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns CancelOrderResponse instance
         */
        public static create(properties?: coinexchange.ICancelOrderResponse): coinexchange.CancelOrderResponse;

        /**
         * Encodes the specified CancelOrderResponse message. Does not implicitly {@link coinexchange.CancelOrderResponse.verify|verify} messages.
         * @param message CancelOrderResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.ICancelOrderResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a CancelOrderResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns CancelOrderResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.CancelOrderResponse;

        /**
         * Gets the default type url for CancelOrderResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an OrdersResponse. */
    interface IOrdersResponse {

        /** OrdersResponse orders */
        orders?: (coinexchange.IOrder[]|null);

        /** OrdersResponse total */
        total?: (number|null);
    }

    /** Represents an OrdersResponse. */
    class OrdersResponse implements IOrdersResponse {

        /**
         * Constructs a new OrdersResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IOrdersResponse);

        /** OrdersResponse orders. */
        public orders: coinexchange.IOrder[];

        /** OrdersResponse total. */
        public total: number;

        /**
         * Creates a new OrdersResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns OrdersResponse instance
         */
        public static create(properties?: coinexchange.IOrdersResponse): coinexchange.OrdersResponse;

        /**
         * Encodes the specified OrdersResponse message. Does not implicitly {@link coinexchange.OrdersResponse.verify|verify} messages.
         * @param message OrdersResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IOrdersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an OrdersResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns OrdersResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.OrdersResponse;

        /**
         * Gets the default type url for OrdersResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a BalancesResponse. */
    interface IBalancesResponse {

        /** BalancesResponse balances */
        balances?: (coinexchange.IBalance[]|null);

        /** BalancesResponse totalEquityUsdt */
        totalEquityUsdt?: (number|null);
    }

    /** Represents a BalancesResponse. */
    class BalancesResponse implements IBalancesResponse {

        /**
         * Constructs a new BalancesResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IBalancesResponse);

        /** BalancesResponse balances. */
        public balances: coinexchange.IBalance[];

        /** BalancesResponse totalEquityUsdt. */
        public totalEquityUsdt: number;

        /**
         * Creates a new BalancesResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns BalancesResponse instance
         */
        public static create(properties?: coinexchange.IBalancesResponse): coinexchange.BalancesResponse;

        /**
         * Encodes the specified BalancesResponse message. Does not implicitly {@link coinexchange.BalancesResponse.verify|verify} messages.
         * @param message BalancesResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IBalancesResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a BalancesResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns BalancesResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.BalancesResponse;

        /**
         * Gets the default type url for BalancesResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an OrderUpdatePush. */
    interface IOrderUpdatePush {

        /** OrderUpdatePush order */
        order?: (coinexchange.IOrder|null);

        /** OrderUpdatePush balances */
        balances?: (coinexchange.IBalance[]|null);

        /** OrderUpdatePush totalEquityUsdt */
        totalEquityUsdt?: (number|null);
    }

    /** Represents an OrderUpdatePush. */
    class OrderUpdatePush implements IOrderUpdatePush {

        /**
         * Constructs a new OrderUpdatePush.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IOrderUpdatePush);

        /** OrderUpdatePush order. */
        public order?: (coinexchange.IOrder|null);

        /** OrderUpdatePush balances. */
        public balances: coinexchange.IBalance[];

        /** OrderUpdatePush totalEquityUsdt. */
        public totalEquityUsdt: number;

        /**
         * Creates a new OrderUpdatePush instance using the specified properties.
         * @param [properties] Properties to set
         * @returns OrderUpdatePush instance
         */
        public static create(properties?: coinexchange.IOrderUpdatePush): coinexchange.OrderUpdatePush;

        /**
         * Encodes the specified OrderUpdatePush message. Does not implicitly {@link coinexchange.OrderUpdatePush.verify|verify} messages.
         * @param message OrderUpdatePush message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IOrderUpdatePush, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an OrderUpdatePush message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns OrderUpdatePush
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.OrderUpdatePush;

        /**
         * Gets the default type url for OrderUpdatePush
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a PongResponse. */
    interface IPongResponse {

        /** PongResponse timestamp */
        timestamp?: (number|null);

        /** PongResponse serverTime */
        serverTime?: (number|null);
    }

    /** Represents a PongResponse. */
    class PongResponse implements IPongResponse {

        /**
         * Constructs a new PongResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IPongResponse);

        /** PongResponse timestamp. */
        public timestamp: number;

        /** PongResponse serverTime. */
        public serverTime: number;

        /**
         * Creates a new PongResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns PongResponse instance
         */
        public static create(properties?: coinexchange.IPongResponse): coinexchange.PongResponse;

        /**
         * Encodes the specified PongResponse message. Does not implicitly {@link coinexchange.PongResponse.verify|verify} messages.
         * @param message PongResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IPongResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a PongResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns PongResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.PongResponse;

        /**
         * Gets the default type url for PongResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a ServerMessage. */
    interface IServerMessage {

        /** ServerMessage requestId */
        requestId?: (string|null);

        /** ServerMessage error */
        error?: (coinexchange.IErrorResponse|null);

        /** ServerMessage auth */
        auth?: (coinexchange.IAuthResponse|null);

        /** ServerMessage marketOverview */
        marketOverview?: (coinexchange.IMarketOverviewPush|null);

        /** ServerMessage tick */
        tick?: (coinexchange.ITickPush|null);

        /** ServerMessage klines */
        klines?: (coinexchange.IKlinesResponse|null);

        /** ServerMessage placeOrder */
        placeOrder?: (coinexchange.IPlaceOrderResponse|null);

        /** ServerMessage cancelOrder */
        cancelOrder?: (coinexchange.ICancelOrderResponse|null);

        /** ServerMessage orders */
        orders?: (coinexchange.IOrdersResponse|null);

        /** ServerMessage balances */
        balances?: (coinexchange.IBalancesResponse|null);

        /** ServerMessage orderUpdate */
        orderUpdate?: (coinexchange.IOrderUpdatePush|null);

        /** ServerMessage pong */
        pong?: (coinexchange.IPongResponse|null);
    }

    /** Represents a ServerMessage. */
    class ServerMessage implements IServerMessage {

        /**
         * Constructs a new ServerMessage.
         * @param [properties] Properties to set
         */
        constructor(properties?: coinexchange.IServerMessage);

        /** ServerMessage requestId. */
        public requestId: string;

        /** ServerMessage error. */
        public error?: (coinexchange.IErrorResponse|null);

        /** ServerMessage auth. */
        public auth?: (coinexchange.IAuthResponse|null);

        /** ServerMessage marketOverview. */
        public marketOverview?: (coinexchange.IMarketOverviewPush|null);

        /** ServerMessage tick. */
        public tick?: (coinexchange.ITickPush|null);

        /** ServerMessage klines. */
        public klines?: (coinexchange.IKlinesResponse|null);

        /** ServerMessage placeOrder. */
        public placeOrder?: (coinexchange.IPlaceOrderResponse|null);

        /** ServerMessage cancelOrder. */
        public cancelOrder?: (coinexchange.ICancelOrderResponse|null);

        /** ServerMessage orders. */
        public orders?: (coinexchange.IOrdersResponse|null);

        /** ServerMessage balances. */
        public balances?: (coinexchange.IBalancesResponse|null);

        /** ServerMessage orderUpdate. */
        public orderUpdate?: (coinexchange.IOrderUpdatePush|null);

        /** ServerMessage pong. */
        public pong?: (coinexchange.IPongResponse|null);

        /** ServerMessage payload. */
        public payload?: ("error"|"auth"|"marketOverview"|"tick"|"klines"|"placeOrder"|"cancelOrder"|"orders"|"balances"|"orderUpdate"|"pong");

        /**
         * Creates a new ServerMessage instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ServerMessage instance
         */
        public static create(properties?: coinexchange.IServerMessage): coinexchange.ServerMessage;

        /**
         * Encodes the specified ServerMessage message. Does not implicitly {@link coinexchange.ServerMessage.verify|verify} messages.
         * @param message ServerMessage message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: coinexchange.IServerMessage, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ServerMessage message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ServerMessage
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): coinexchange.ServerMessage;

        /**
         * Gets the default type url for ServerMessage
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }
}
