/*eslint-disable block-scoped-var, id-length, no-control-regex, no-magic-numbers, no-prototype-builtins, no-redeclare, no-shadow, no-var, sort-vars*/
import $protobufPkg from "protobufjs/minimal.js";
const $protobuf = $protobufPkg?.default ?? $protobufPkg;

// Common aliases
const $Reader = $protobuf.Reader, $Writer = $protobuf.Writer, $util = $protobuf.util;

// Exported root namespace
const $root = $protobuf.roots["default"] || ($protobuf.roots["default"] = {});

export const coinexchange = $root.coinexchange = (() => {

    /**
     * Namespace coinexchange.
     * @exports coinexchange
     * @namespace
     */
    const coinexchange = {};

    /**
     * OrderSide enum.
     * @name coinexchange.OrderSide
     * @enum {number}
     * @property {number} ORDER_SIDE_UNSPECIFIED=0 ORDER_SIDE_UNSPECIFIED value
     * @property {number} ORDER_SIDE_BUY=1 ORDER_SIDE_BUY value
     * @property {number} ORDER_SIDE_SELL=2 ORDER_SIDE_SELL value
     */
    coinexchange.OrderSide = (function() {
        const valuesById = {}, values = Object.create(valuesById);
        values[valuesById[0] = "ORDER_SIDE_UNSPECIFIED"] = 0;
        values[valuesById[1] = "ORDER_SIDE_BUY"] = 1;
        values[valuesById[2] = "ORDER_SIDE_SELL"] = 2;
        return values;
    })();

    /**
     * OrderType enum.
     * @name coinexchange.OrderType
     * @enum {number}
     * @property {number} ORDER_TYPE_UNSPECIFIED=0 ORDER_TYPE_UNSPECIFIED value
     * @property {number} ORDER_TYPE_MARKET=1 ORDER_TYPE_MARKET value
     * @property {number} ORDER_TYPE_LIMIT=2 ORDER_TYPE_LIMIT value
     */
    coinexchange.OrderType = (function() {
        const valuesById = {}, values = Object.create(valuesById);
        values[valuesById[0] = "ORDER_TYPE_UNSPECIFIED"] = 0;
        values[valuesById[1] = "ORDER_TYPE_MARKET"] = 1;
        values[valuesById[2] = "ORDER_TYPE_LIMIT"] = 2;
        return values;
    })();

    /**
     * OrderStatus enum.
     * @name coinexchange.OrderStatus
     * @enum {number}
     * @property {number} ORDER_STATUS_UNSPECIFIED=0 ORDER_STATUS_UNSPECIFIED value
     * @property {number} ORDER_STATUS_OPEN=1 ORDER_STATUS_OPEN value
     * @property {number} ORDER_STATUS_FILLED=2 ORDER_STATUS_FILLED value
     * @property {number} ORDER_STATUS_CANCELED=3 ORDER_STATUS_CANCELED value
     */
    coinexchange.OrderStatus = (function() {
        const valuesById = {}, values = Object.create(valuesById);
        values[valuesById[0] = "ORDER_STATUS_UNSPECIFIED"] = 0;
        values[valuesById[1] = "ORDER_STATUS_OPEN"] = 1;
        values[valuesById[2] = "ORDER_STATUS_FILLED"] = 2;
        values[valuesById[3] = "ORDER_STATUS_CANCELED"] = 3;
        return values;
    })();

    coinexchange.Kline = (function() {

        /**
         * Properties of a Kline.
         * @memberof coinexchange
         * @interface IKline
         * @property {number|null} [time] Kline time
         * @property {number|null} [open] Kline open
         * @property {number|null} [high] Kline high
         * @property {number|null} [low] Kline low
         * @property {number|null} [close] Kline close
         * @property {number|null} [volume] Kline volume
         */

        /**
         * Constructs a new Kline.
         * @memberof coinexchange
         * @classdesc Represents a Kline.
         * @implements IKline
         * @constructor
         * @param {coinexchange.IKline=} [properties] Properties to set
         */
        function Kline(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * Kline time.
         * @member {number} time
         * @memberof coinexchange.Kline
         * @instance
         */
        Kline.prototype.time = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Kline open.
         * @member {number} open
         * @memberof coinexchange.Kline
         * @instance
         */
        Kline.prototype.open = 0;

        /**
         * Kline high.
         * @member {number} high
         * @memberof coinexchange.Kline
         * @instance
         */
        Kline.prototype.high = 0;

        /**
         * Kline low.
         * @member {number} low
         * @memberof coinexchange.Kline
         * @instance
         */
        Kline.prototype.low = 0;

        /**
         * Kline close.
         * @member {number} close
         * @memberof coinexchange.Kline
         * @instance
         */
        Kline.prototype.close = 0;

        /**
         * Kline volume.
         * @member {number} volume
         * @memberof coinexchange.Kline
         * @instance
         */
        Kline.prototype.volume = 0;

        /**
         * Creates a new Kline instance using the specified properties.
         * @function create
         * @memberof coinexchange.Kline
         * @static
         * @param {coinexchange.IKline=} [properties] Properties to set
         * @returns {coinexchange.Kline} Kline instance
         */
        Kline.create = function create(properties) {
            return new Kline(properties);
        };

        /**
         * Encodes the specified Kline message. Does not implicitly {@link coinexchange.Kline.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.Kline
         * @static
         * @param {coinexchange.IKline} message Kline message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        Kline.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.time != null && Object.hasOwnProperty.call(message, "time"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.time);
            if (message.open != null && Object.hasOwnProperty.call(message, "open"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.open);
            if (message.high != null && Object.hasOwnProperty.call(message, "high"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.high);
            if (message.low != null && Object.hasOwnProperty.call(message, "low"))
                writer.uint32(/* id 4, wireType 1 =*/33).double(message.low);
            if (message.close != null && Object.hasOwnProperty.call(message, "close"))
                writer.uint32(/* id 5, wireType 1 =*/41).double(message.close);
            if (message.volume != null && Object.hasOwnProperty.call(message, "volume"))
                writer.uint32(/* id 6, wireType 1 =*/49).double(message.volume);
            return writer;
        };

        /**
         * Decodes a Kline message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.Kline
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.Kline} Kline
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        Kline.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.Kline();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.time = reader.int64();
                        break;
                    }
                case 2: {
                        message.open = reader.double();
                        break;
                    }
                case 3: {
                        message.high = reader.double();
                        break;
                    }
                case 4: {
                        message.low = reader.double();
                        break;
                    }
                case 5: {
                        message.close = reader.double();
                        break;
                    }
                case 6: {
                        message.volume = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for Kline
         * @function getTypeUrl
         * @memberof coinexchange.Kline
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        Kline.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.Kline";
        };

        return Kline;
    })();

    coinexchange.MarketTicker = (function() {

        /**
         * Properties of a MarketTicker.
         * @memberof coinexchange
         * @interface IMarketTicker
         * @property {string|null} [symbol] MarketTicker symbol
         * @property {number|null} [lastPrice] MarketTicker lastPrice
         * @property {number|null} [open_24h] MarketTicker open_24h
         * @property {number|null} [change_24h] MarketTicker change_24h
         * @property {number|null} [changePercent_24h] MarketTicker changePercent_24h
         * @property {number|null} [high_24h] MarketTicker high_24h
         * @property {number|null} [low_24h] MarketTicker low_24h
         * @property {number|null} [volume_24h] MarketTicker volume_24h
         * @property {number|null} [quoteVolume_24h] MarketTicker quoteVolume_24h
         */

        /**
         * Constructs a new MarketTicker.
         * @memberof coinexchange
         * @classdesc Represents a MarketTicker.
         * @implements IMarketTicker
         * @constructor
         * @param {coinexchange.IMarketTicker=} [properties] Properties to set
         */
        function MarketTicker(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * MarketTicker symbol.
         * @member {string} symbol
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.symbol = "";

        /**
         * MarketTicker lastPrice.
         * @member {number} lastPrice
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.lastPrice = 0;

        /**
         * MarketTicker open_24h.
         * @member {number} open_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.open_24h = 0;

        /**
         * MarketTicker change_24h.
         * @member {number} change_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.change_24h = 0;

        /**
         * MarketTicker changePercent_24h.
         * @member {number} changePercent_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.changePercent_24h = 0;

        /**
         * MarketTicker high_24h.
         * @member {number} high_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.high_24h = 0;

        /**
         * MarketTicker low_24h.
         * @member {number} low_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.low_24h = 0;

        /**
         * MarketTicker volume_24h.
         * @member {number} volume_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.volume_24h = 0;

        /**
         * MarketTicker quoteVolume_24h.
         * @member {number} quoteVolume_24h
         * @memberof coinexchange.MarketTicker
         * @instance
         */
        MarketTicker.prototype.quoteVolume_24h = 0;

        /**
         * Creates a new MarketTicker instance using the specified properties.
         * @function create
         * @memberof coinexchange.MarketTicker
         * @static
         * @param {coinexchange.IMarketTicker=} [properties] Properties to set
         * @returns {coinexchange.MarketTicker} MarketTicker instance
         */
        MarketTicker.create = function create(properties) {
            return new MarketTicker(properties);
        };

        /**
         * Encodes the specified MarketTicker message. Does not implicitly {@link coinexchange.MarketTicker.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.MarketTicker
         * @static
         * @param {coinexchange.IMarketTicker} message MarketTicker message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        MarketTicker.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbol);
            if (message.lastPrice != null && Object.hasOwnProperty.call(message, "lastPrice"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.lastPrice);
            if (message.open_24h != null && Object.hasOwnProperty.call(message, "open_24h"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.open_24h);
            if (message.change_24h != null && Object.hasOwnProperty.call(message, "change_24h"))
                writer.uint32(/* id 4, wireType 1 =*/33).double(message.change_24h);
            if (message.changePercent_24h != null && Object.hasOwnProperty.call(message, "changePercent_24h"))
                writer.uint32(/* id 5, wireType 1 =*/41).double(message.changePercent_24h);
            if (message.high_24h != null && Object.hasOwnProperty.call(message, "high_24h"))
                writer.uint32(/* id 6, wireType 1 =*/49).double(message.high_24h);
            if (message.low_24h != null && Object.hasOwnProperty.call(message, "low_24h"))
                writer.uint32(/* id 7, wireType 1 =*/57).double(message.low_24h);
            if (message.volume_24h != null && Object.hasOwnProperty.call(message, "volume_24h"))
                writer.uint32(/* id 8, wireType 1 =*/65).double(message.volume_24h);
            if (message.quoteVolume_24h != null && Object.hasOwnProperty.call(message, "quoteVolume_24h"))
                writer.uint32(/* id 9, wireType 1 =*/73).double(message.quoteVolume_24h);
            return writer;
        };

        /**
         * Decodes a MarketTicker message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.MarketTicker
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.MarketTicker} MarketTicker
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        MarketTicker.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.MarketTicker();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.symbol = reader.string();
                        break;
                    }
                case 2: {
                        message.lastPrice = reader.double();
                        break;
                    }
                case 3: {
                        message.open_24h = reader.double();
                        break;
                    }
                case 4: {
                        message.change_24h = reader.double();
                        break;
                    }
                case 5: {
                        message.changePercent_24h = reader.double();
                        break;
                    }
                case 6: {
                        message.high_24h = reader.double();
                        break;
                    }
                case 7: {
                        message.low_24h = reader.double();
                        break;
                    }
                case 8: {
                        message.volume_24h = reader.double();
                        break;
                    }
                case 9: {
                        message.quoteVolume_24h = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for MarketTicker
         * @function getTypeUrl
         * @memberof coinexchange.MarketTicker
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        MarketTicker.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.MarketTicker";
        };

        return MarketTicker;
    })();

    coinexchange.Balance = (function() {

        /**
         * Properties of a Balance.
         * @memberof coinexchange
         * @interface IBalance
         * @property {string|null} [asset] Balance asset
         * @property {number|null} [available] Balance available
         * @property {number|null} [locked] Balance locked
         * @property {number|null} [priceUsdt] Balance priceUsdt
         * @property {number|null} [valueUsdt] Balance valueUsdt
         */

        /**
         * Constructs a new Balance.
         * @memberof coinexchange
         * @classdesc Represents a Balance.
         * @implements IBalance
         * @constructor
         * @param {coinexchange.IBalance=} [properties] Properties to set
         */
        function Balance(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * Balance asset.
         * @member {string} asset
         * @memberof coinexchange.Balance
         * @instance
         */
        Balance.prototype.asset = "";

        /**
         * Balance available.
         * @member {number} available
         * @memberof coinexchange.Balance
         * @instance
         */
        Balance.prototype.available = 0;

        /**
         * Balance locked.
         * @member {number} locked
         * @memberof coinexchange.Balance
         * @instance
         */
        Balance.prototype.locked = 0;

        /**
         * Balance priceUsdt.
         * @member {number} priceUsdt
         * @memberof coinexchange.Balance
         * @instance
         */
        Balance.prototype.priceUsdt = 0;

        /**
         * Balance valueUsdt.
         * @member {number} valueUsdt
         * @memberof coinexchange.Balance
         * @instance
         */
        Balance.prototype.valueUsdt = 0;

        /**
         * Creates a new Balance instance using the specified properties.
         * @function create
         * @memberof coinexchange.Balance
         * @static
         * @param {coinexchange.IBalance=} [properties] Properties to set
         * @returns {coinexchange.Balance} Balance instance
         */
        Balance.create = function create(properties) {
            return new Balance(properties);
        };

        /**
         * Encodes the specified Balance message. Does not implicitly {@link coinexchange.Balance.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.Balance
         * @static
         * @param {coinexchange.IBalance} message Balance message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        Balance.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.asset != null && Object.hasOwnProperty.call(message, "asset"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.asset);
            if (message.available != null && Object.hasOwnProperty.call(message, "available"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.available);
            if (message.locked != null && Object.hasOwnProperty.call(message, "locked"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.locked);
            if (message.priceUsdt != null && Object.hasOwnProperty.call(message, "priceUsdt"))
                writer.uint32(/* id 4, wireType 1 =*/33).double(message.priceUsdt);
            if (message.valueUsdt != null && Object.hasOwnProperty.call(message, "valueUsdt"))
                writer.uint32(/* id 5, wireType 1 =*/41).double(message.valueUsdt);
            return writer;
        };

        /**
         * Decodes a Balance message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.Balance
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.Balance} Balance
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        Balance.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.Balance();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.asset = reader.string();
                        break;
                    }
                case 2: {
                        message.available = reader.double();
                        break;
                    }
                case 3: {
                        message.locked = reader.double();
                        break;
                    }
                case 4: {
                        message.priceUsdt = reader.double();
                        break;
                    }
                case 5: {
                        message.valueUsdt = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for Balance
         * @function getTypeUrl
         * @memberof coinexchange.Balance
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        Balance.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.Balance";
        };

        return Balance;
    })();

    coinexchange.Order = (function() {

        /**
         * Properties of an Order.
         * @memberof coinexchange
         * @interface IOrder
         * @property {number|null} [id] Order id
         * @property {string|null} [symbol] Order symbol
         * @property {coinexchange.OrderSide|null} [side] Order side
         * @property {coinexchange.OrderType|null} [type] Order type
         * @property {coinexchange.OrderStatus|null} [status] Order status
         * @property {number|null} [price] Order price
         * @property {number|null} [executedPrice] Order executedPrice
         * @property {number|null} [quantity] Order quantity
         * @property {number|null} [totalUsdt] Order totalUsdt
         * @property {number|null} [createdAt] Order createdAt
         * @property {number|null} [filledAt] Order filledAt
         */

        /**
         * Constructs a new Order.
         * @memberof coinexchange
         * @classdesc Represents an Order.
         * @implements IOrder
         * @constructor
         * @param {coinexchange.IOrder=} [properties] Properties to set
         */
        function Order(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * Order id.
         * @member {number} id
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.id = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Order symbol.
         * @member {string} symbol
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.symbol = "";

        /**
         * Order side.
         * @member {coinexchange.OrderSide} side
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.side = 0;

        /**
         * Order type.
         * @member {coinexchange.OrderType} type
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.type = 0;

        /**
         * Order status.
         * @member {coinexchange.OrderStatus} status
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.status = 0;

        /**
         * Order price.
         * @member {number} price
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.price = 0;

        /**
         * Order executedPrice.
         * @member {number} executedPrice
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.executedPrice = 0;

        /**
         * Order quantity.
         * @member {number} quantity
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.quantity = 0;

        /**
         * Order totalUsdt.
         * @member {number} totalUsdt
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.totalUsdt = 0;

        /**
         * Order createdAt.
         * @member {number} createdAt
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.createdAt = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Order filledAt.
         * @member {number} filledAt
         * @memberof coinexchange.Order
         * @instance
         */
        Order.prototype.filledAt = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new Order instance using the specified properties.
         * @function create
         * @memberof coinexchange.Order
         * @static
         * @param {coinexchange.IOrder=} [properties] Properties to set
         * @returns {coinexchange.Order} Order instance
         */
        Order.create = function create(properties) {
            return new Order(properties);
        };

        /**
         * Encodes the specified Order message. Does not implicitly {@link coinexchange.Order.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.Order
         * @static
         * @param {coinexchange.IOrder} message Order message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        Order.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.id != null && Object.hasOwnProperty.call(message, "id"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.id);
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 2, wireType 2 =*/18).string(message.symbol);
            if (message.side != null && Object.hasOwnProperty.call(message, "side"))
                writer.uint32(/* id 3, wireType 0 =*/24).int32(message.side);
            if (message.type != null && Object.hasOwnProperty.call(message, "type"))
                writer.uint32(/* id 4, wireType 0 =*/32).int32(message.type);
            if (message.status != null && Object.hasOwnProperty.call(message, "status"))
                writer.uint32(/* id 5, wireType 0 =*/40).int32(message.status);
            if (message.price != null && Object.hasOwnProperty.call(message, "price"))
                writer.uint32(/* id 6, wireType 1 =*/49).double(message.price);
            if (message.executedPrice != null && Object.hasOwnProperty.call(message, "executedPrice"))
                writer.uint32(/* id 7, wireType 1 =*/57).double(message.executedPrice);
            if (message.quantity != null && Object.hasOwnProperty.call(message, "quantity"))
                writer.uint32(/* id 8, wireType 1 =*/65).double(message.quantity);
            if (message.totalUsdt != null && Object.hasOwnProperty.call(message, "totalUsdt"))
                writer.uint32(/* id 9, wireType 1 =*/73).double(message.totalUsdt);
            if (message.createdAt != null && Object.hasOwnProperty.call(message, "createdAt"))
                writer.uint32(/* id 10, wireType 0 =*/80).int64(message.createdAt);
            if (message.filledAt != null && Object.hasOwnProperty.call(message, "filledAt"))
                writer.uint32(/* id 11, wireType 0 =*/88).int64(message.filledAt);
            return writer;
        };

        /**
         * Decodes an Order message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.Order
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.Order} Order
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        Order.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.Order();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.id = reader.int64();
                        break;
                    }
                case 2: {
                        message.symbol = reader.string();
                        break;
                    }
                case 3: {
                        message.side = reader.int32();
                        break;
                    }
                case 4: {
                        message.type = reader.int32();
                        break;
                    }
                case 5: {
                        message.status = reader.int32();
                        break;
                    }
                case 6: {
                        message.price = reader.double();
                        break;
                    }
                case 7: {
                        message.executedPrice = reader.double();
                        break;
                    }
                case 8: {
                        message.quantity = reader.double();
                        break;
                    }
                case 9: {
                        message.totalUsdt = reader.double();
                        break;
                    }
                case 10: {
                        message.createdAt = reader.int64();
                        break;
                    }
                case 11: {
                        message.filledAt = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for Order
         * @function getTypeUrl
         * @memberof coinexchange.Order
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        Order.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.Order";
        };

        return Order;
    })();

    coinexchange.AuthRequest = (function() {

        /**
         * Properties of an AuthRequest.
         * @memberof coinexchange
         * @interface IAuthRequest
         * @property {string|null} [accessToken] AuthRequest accessToken
         */

        /**
         * Constructs a new AuthRequest.
         * @memberof coinexchange
         * @classdesc Represents an AuthRequest.
         * @implements IAuthRequest
         * @constructor
         * @param {coinexchange.IAuthRequest=} [properties] Properties to set
         */
        function AuthRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * AuthRequest accessToken.
         * @member {string} accessToken
         * @memberof coinexchange.AuthRequest
         * @instance
         */
        AuthRequest.prototype.accessToken = "";

        /**
         * Creates a new AuthRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.AuthRequest
         * @static
         * @param {coinexchange.IAuthRequest=} [properties] Properties to set
         * @returns {coinexchange.AuthRequest} AuthRequest instance
         */
        AuthRequest.create = function create(properties) {
            return new AuthRequest(properties);
        };

        /**
         * Encodes the specified AuthRequest message. Does not implicitly {@link coinexchange.AuthRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.AuthRequest
         * @static
         * @param {coinexchange.IAuthRequest} message AuthRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        AuthRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.accessToken != null && Object.hasOwnProperty.call(message, "accessToken"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.accessToken);
            return writer;
        };

        /**
         * Decodes an AuthRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.AuthRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.AuthRequest} AuthRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        AuthRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.AuthRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.accessToken = reader.string();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for AuthRequest
         * @function getTypeUrl
         * @memberof coinexchange.AuthRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        AuthRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.AuthRequest";
        };

        return AuthRequest;
    })();

    coinexchange.SubscribeMarketRequest = (function() {

        /**
         * Properties of a SubscribeMarketRequest.
         * @memberof coinexchange
         * @interface ISubscribeMarketRequest
         * @property {Array.<string>|null} [symbols] SubscribeMarketRequest symbols
         */

        /**
         * Constructs a new SubscribeMarketRequest.
         * @memberof coinexchange
         * @classdesc Represents a SubscribeMarketRequest.
         * @implements ISubscribeMarketRequest
         * @constructor
         * @param {coinexchange.ISubscribeMarketRequest=} [properties] Properties to set
         */
        function SubscribeMarketRequest(properties) {
            this.symbols = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * SubscribeMarketRequest symbols.
         * @member {Array.<string>} symbols
         * @memberof coinexchange.SubscribeMarketRequest
         * @instance
         */
        SubscribeMarketRequest.prototype.symbols = $util.emptyArray;

        /**
         * Creates a new SubscribeMarketRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.SubscribeMarketRequest
         * @static
         * @param {coinexchange.ISubscribeMarketRequest=} [properties] Properties to set
         * @returns {coinexchange.SubscribeMarketRequest} SubscribeMarketRequest instance
         */
        SubscribeMarketRequest.create = function create(properties) {
            return new SubscribeMarketRequest(properties);
        };

        /**
         * Encodes the specified SubscribeMarketRequest message. Does not implicitly {@link coinexchange.SubscribeMarketRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.SubscribeMarketRequest
         * @static
         * @param {coinexchange.ISubscribeMarketRequest} message SubscribeMarketRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        SubscribeMarketRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbols != null && message.symbols.length)
                for (let i = 0; i < message.symbols.length; ++i)
                    writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbols[i]);
            return writer;
        };

        /**
         * Decodes a SubscribeMarketRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.SubscribeMarketRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.SubscribeMarketRequest} SubscribeMarketRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        SubscribeMarketRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.SubscribeMarketRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        if (!(message.symbols && message.symbols.length))
                            message.symbols = [];
                        message.symbols.push(reader.string());
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for SubscribeMarketRequest
         * @function getTypeUrl
         * @memberof coinexchange.SubscribeMarketRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        SubscribeMarketRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.SubscribeMarketRequest";
        };

        return SubscribeMarketRequest;
    })();

    coinexchange.GetKlinesRequest = (function() {

        /**
         * Properties of a GetKlinesRequest.
         * @memberof coinexchange
         * @interface IGetKlinesRequest
         * @property {string|null} [symbol] GetKlinesRequest symbol
         * @property {number|null} [limit] GetKlinesRequest limit
         */

        /**
         * Constructs a new GetKlinesRequest.
         * @memberof coinexchange
         * @classdesc Represents a GetKlinesRequest.
         * @implements IGetKlinesRequest
         * @constructor
         * @param {coinexchange.IGetKlinesRequest=} [properties] Properties to set
         */
        function GetKlinesRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * GetKlinesRequest symbol.
         * @member {string} symbol
         * @memberof coinexchange.GetKlinesRequest
         * @instance
         */
        GetKlinesRequest.prototype.symbol = "";

        /**
         * GetKlinesRequest limit.
         * @member {number} limit
         * @memberof coinexchange.GetKlinesRequest
         * @instance
         */
        GetKlinesRequest.prototype.limit = 0;

        /**
         * Creates a new GetKlinesRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.GetKlinesRequest
         * @static
         * @param {coinexchange.IGetKlinesRequest=} [properties] Properties to set
         * @returns {coinexchange.GetKlinesRequest} GetKlinesRequest instance
         */
        GetKlinesRequest.create = function create(properties) {
            return new GetKlinesRequest(properties);
        };

        /**
         * Encodes the specified GetKlinesRequest message. Does not implicitly {@link coinexchange.GetKlinesRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.GetKlinesRequest
         * @static
         * @param {coinexchange.IGetKlinesRequest} message GetKlinesRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        GetKlinesRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbol);
            if (message.limit != null && Object.hasOwnProperty.call(message, "limit"))
                writer.uint32(/* id 2, wireType 0 =*/16).int32(message.limit);
            return writer;
        };

        /**
         * Decodes a GetKlinesRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.GetKlinesRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.GetKlinesRequest} GetKlinesRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        GetKlinesRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.GetKlinesRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.symbol = reader.string();
                        break;
                    }
                case 2: {
                        message.limit = reader.int32();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for GetKlinesRequest
         * @function getTypeUrl
         * @memberof coinexchange.GetKlinesRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        GetKlinesRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.GetKlinesRequest";
        };

        return GetKlinesRequest;
    })();

    coinexchange.PlaceOrderRequest = (function() {

        /**
         * Properties of a PlaceOrderRequest.
         * @memberof coinexchange
         * @interface IPlaceOrderRequest
         * @property {string|null} [symbol] PlaceOrderRequest symbol
         * @property {coinexchange.OrderSide|null} [side] PlaceOrderRequest side
         * @property {coinexchange.OrderType|null} [type] PlaceOrderRequest type
         * @property {number|null} [quantity] PlaceOrderRequest quantity
         * @property {number|null} [price] PlaceOrderRequest price
         */

        /**
         * Constructs a new PlaceOrderRequest.
         * @memberof coinexchange
         * @classdesc Represents a PlaceOrderRequest.
         * @implements IPlaceOrderRequest
         * @constructor
         * @param {coinexchange.IPlaceOrderRequest=} [properties] Properties to set
         */
        function PlaceOrderRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * PlaceOrderRequest symbol.
         * @member {string} symbol
         * @memberof coinexchange.PlaceOrderRequest
         * @instance
         */
        PlaceOrderRequest.prototype.symbol = "";

        /**
         * PlaceOrderRequest side.
         * @member {coinexchange.OrderSide} side
         * @memberof coinexchange.PlaceOrderRequest
         * @instance
         */
        PlaceOrderRequest.prototype.side = 0;

        /**
         * PlaceOrderRequest type.
         * @member {coinexchange.OrderType} type
         * @memberof coinexchange.PlaceOrderRequest
         * @instance
         */
        PlaceOrderRequest.prototype.type = 0;

        /**
         * PlaceOrderRequest quantity.
         * @member {number} quantity
         * @memberof coinexchange.PlaceOrderRequest
         * @instance
         */
        PlaceOrderRequest.prototype.quantity = 0;

        /**
         * PlaceOrderRequest price.
         * @member {number} price
         * @memberof coinexchange.PlaceOrderRequest
         * @instance
         */
        PlaceOrderRequest.prototype.price = 0;

        /**
         * Creates a new PlaceOrderRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.PlaceOrderRequest
         * @static
         * @param {coinexchange.IPlaceOrderRequest=} [properties] Properties to set
         * @returns {coinexchange.PlaceOrderRequest} PlaceOrderRequest instance
         */
        PlaceOrderRequest.create = function create(properties) {
            return new PlaceOrderRequest(properties);
        };

        /**
         * Encodes the specified PlaceOrderRequest message. Does not implicitly {@link coinexchange.PlaceOrderRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.PlaceOrderRequest
         * @static
         * @param {coinexchange.IPlaceOrderRequest} message PlaceOrderRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        PlaceOrderRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbol);
            if (message.side != null && Object.hasOwnProperty.call(message, "side"))
                writer.uint32(/* id 2, wireType 0 =*/16).int32(message.side);
            if (message.type != null && Object.hasOwnProperty.call(message, "type"))
                writer.uint32(/* id 3, wireType 0 =*/24).int32(message.type);
            if (message.quantity != null && Object.hasOwnProperty.call(message, "quantity"))
                writer.uint32(/* id 4, wireType 1 =*/33).double(message.quantity);
            if (message.price != null && Object.hasOwnProperty.call(message, "price"))
                writer.uint32(/* id 5, wireType 1 =*/41).double(message.price);
            return writer;
        };

        /**
         * Decodes a PlaceOrderRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.PlaceOrderRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.PlaceOrderRequest} PlaceOrderRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        PlaceOrderRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.PlaceOrderRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.symbol = reader.string();
                        break;
                    }
                case 2: {
                        message.side = reader.int32();
                        break;
                    }
                case 3: {
                        message.type = reader.int32();
                        break;
                    }
                case 4: {
                        message.quantity = reader.double();
                        break;
                    }
                case 5: {
                        message.price = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for PlaceOrderRequest
         * @function getTypeUrl
         * @memberof coinexchange.PlaceOrderRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        PlaceOrderRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.PlaceOrderRequest";
        };

        return PlaceOrderRequest;
    })();

    coinexchange.CancelOrderRequest = (function() {

        /**
         * Properties of a CancelOrderRequest.
         * @memberof coinexchange
         * @interface ICancelOrderRequest
         * @property {number|null} [orderId] CancelOrderRequest orderId
         */

        /**
         * Constructs a new CancelOrderRequest.
         * @memberof coinexchange
         * @classdesc Represents a CancelOrderRequest.
         * @implements ICancelOrderRequest
         * @constructor
         * @param {coinexchange.ICancelOrderRequest=} [properties] Properties to set
         */
        function CancelOrderRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * CancelOrderRequest orderId.
         * @member {number} orderId
         * @memberof coinexchange.CancelOrderRequest
         * @instance
         */
        CancelOrderRequest.prototype.orderId = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new CancelOrderRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.CancelOrderRequest
         * @static
         * @param {coinexchange.ICancelOrderRequest=} [properties] Properties to set
         * @returns {coinexchange.CancelOrderRequest} CancelOrderRequest instance
         */
        CancelOrderRequest.create = function create(properties) {
            return new CancelOrderRequest(properties);
        };

        /**
         * Encodes the specified CancelOrderRequest message. Does not implicitly {@link coinexchange.CancelOrderRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.CancelOrderRequest
         * @static
         * @param {coinexchange.ICancelOrderRequest} message CancelOrderRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        CancelOrderRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.orderId != null && Object.hasOwnProperty.call(message, "orderId"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.orderId);
            return writer;
        };

        /**
         * Decodes a CancelOrderRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.CancelOrderRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.CancelOrderRequest} CancelOrderRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        CancelOrderRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.CancelOrderRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.orderId = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for CancelOrderRequest
         * @function getTypeUrl
         * @memberof coinexchange.CancelOrderRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        CancelOrderRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.CancelOrderRequest";
        };

        return CancelOrderRequest;
    })();

    coinexchange.GetOrdersRequest = (function() {

        /**
         * Properties of a GetOrdersRequest.
         * @memberof coinexchange
         * @interface IGetOrdersRequest
         * @property {string|null} [symbol] GetOrdersRequest symbol
         * @property {coinexchange.OrderSide|null} [side] GetOrdersRequest side
         * @property {number|null} [limit] GetOrdersRequest limit
         * @property {number|null} [offset] GetOrdersRequest offset
         */

        /**
         * Constructs a new GetOrdersRequest.
         * @memberof coinexchange
         * @classdesc Represents a GetOrdersRequest.
         * @implements IGetOrdersRequest
         * @constructor
         * @param {coinexchange.IGetOrdersRequest=} [properties] Properties to set
         */
        function GetOrdersRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * GetOrdersRequest symbol.
         * @member {string} symbol
         * @memberof coinexchange.GetOrdersRequest
         * @instance
         */
        GetOrdersRequest.prototype.symbol = "";

        /**
         * GetOrdersRequest side.
         * @member {coinexchange.OrderSide} side
         * @memberof coinexchange.GetOrdersRequest
         * @instance
         */
        GetOrdersRequest.prototype.side = 0;

        /**
         * GetOrdersRequest limit.
         * @member {number} limit
         * @memberof coinexchange.GetOrdersRequest
         * @instance
         */
        GetOrdersRequest.prototype.limit = 0;

        /**
         * GetOrdersRequest offset.
         * @member {number} offset
         * @memberof coinexchange.GetOrdersRequest
         * @instance
         */
        GetOrdersRequest.prototype.offset = 0;

        /**
         * Creates a new GetOrdersRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.GetOrdersRequest
         * @static
         * @param {coinexchange.IGetOrdersRequest=} [properties] Properties to set
         * @returns {coinexchange.GetOrdersRequest} GetOrdersRequest instance
         */
        GetOrdersRequest.create = function create(properties) {
            return new GetOrdersRequest(properties);
        };

        /**
         * Encodes the specified GetOrdersRequest message. Does not implicitly {@link coinexchange.GetOrdersRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.GetOrdersRequest
         * @static
         * @param {coinexchange.IGetOrdersRequest} message GetOrdersRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        GetOrdersRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbol);
            if (message.side != null && Object.hasOwnProperty.call(message, "side"))
                writer.uint32(/* id 2, wireType 0 =*/16).int32(message.side);
            if (message.limit != null && Object.hasOwnProperty.call(message, "limit"))
                writer.uint32(/* id 3, wireType 0 =*/24).int32(message.limit);
            if (message.offset != null && Object.hasOwnProperty.call(message, "offset"))
                writer.uint32(/* id 4, wireType 0 =*/32).int32(message.offset);
            return writer;
        };

        /**
         * Decodes a GetOrdersRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.GetOrdersRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.GetOrdersRequest} GetOrdersRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        GetOrdersRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.GetOrdersRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.symbol = reader.string();
                        break;
                    }
                case 2: {
                        message.side = reader.int32();
                        break;
                    }
                case 3: {
                        message.limit = reader.int32();
                        break;
                    }
                case 4: {
                        message.offset = reader.int32();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for GetOrdersRequest
         * @function getTypeUrl
         * @memberof coinexchange.GetOrdersRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        GetOrdersRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.GetOrdersRequest";
        };

        return GetOrdersRequest;
    })();

    coinexchange.GetBalancesRequest = (function() {

        /**
         * Properties of a GetBalancesRequest.
         * @memberof coinexchange
         * @interface IGetBalancesRequest
         */

        /**
         * Constructs a new GetBalancesRequest.
         * @memberof coinexchange
         * @classdesc Represents a GetBalancesRequest.
         * @implements IGetBalancesRequest
         * @constructor
         * @param {coinexchange.IGetBalancesRequest=} [properties] Properties to set
         */
        function GetBalancesRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * Creates a new GetBalancesRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.GetBalancesRequest
         * @static
         * @param {coinexchange.IGetBalancesRequest=} [properties] Properties to set
         * @returns {coinexchange.GetBalancesRequest} GetBalancesRequest instance
         */
        GetBalancesRequest.create = function create(properties) {
            return new GetBalancesRequest(properties);
        };

        /**
         * Encodes the specified GetBalancesRequest message. Does not implicitly {@link coinexchange.GetBalancesRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.GetBalancesRequest
         * @static
         * @param {coinexchange.IGetBalancesRequest} message GetBalancesRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        GetBalancesRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            return writer;
        };

        /**
         * Decodes a GetBalancesRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.GetBalancesRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.GetBalancesRequest} GetBalancesRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        GetBalancesRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.GetBalancesRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for GetBalancesRequest
         * @function getTypeUrl
         * @memberof coinexchange.GetBalancesRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        GetBalancesRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.GetBalancesRequest";
        };

        return GetBalancesRequest;
    })();

    coinexchange.PingRequest = (function() {

        /**
         * Properties of a PingRequest.
         * @memberof coinexchange
         * @interface IPingRequest
         * @property {number|null} [timestamp] PingRequest timestamp
         */

        /**
         * Constructs a new PingRequest.
         * @memberof coinexchange
         * @classdesc Represents a PingRequest.
         * @implements IPingRequest
         * @constructor
         * @param {coinexchange.IPingRequest=} [properties] Properties to set
         */
        function PingRequest(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * PingRequest timestamp.
         * @member {number} timestamp
         * @memberof coinexchange.PingRequest
         * @instance
         */
        PingRequest.prototype.timestamp = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new PingRequest instance using the specified properties.
         * @function create
         * @memberof coinexchange.PingRequest
         * @static
         * @param {coinexchange.IPingRequest=} [properties] Properties to set
         * @returns {coinexchange.PingRequest} PingRequest instance
         */
        PingRequest.create = function create(properties) {
            return new PingRequest(properties);
        };

        /**
         * Encodes the specified PingRequest message. Does not implicitly {@link coinexchange.PingRequest.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.PingRequest
         * @static
         * @param {coinexchange.IPingRequest} message PingRequest message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        PingRequest.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.timestamp);
            return writer;
        };

        /**
         * Decodes a PingRequest message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.PingRequest
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.PingRequest} PingRequest
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        PingRequest.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.PingRequest();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.timestamp = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for PingRequest
         * @function getTypeUrl
         * @memberof coinexchange.PingRequest
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        PingRequest.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.PingRequest";
        };

        return PingRequest;
    })();

    coinexchange.ClientMessage = (function() {

        /**
         * Properties of a ClientMessage.
         * @memberof coinexchange
         * @interface IClientMessage
         * @property {string|null} [requestId] ClientMessage requestId
         * @property {coinexchange.IAuthRequest|null} [auth] ClientMessage auth
         * @property {coinexchange.ISubscribeMarketRequest|null} [subscribeMarket] ClientMessage subscribeMarket
         * @property {coinexchange.IGetKlinesRequest|null} [getKlines] ClientMessage getKlines
         * @property {coinexchange.IPlaceOrderRequest|null} [placeOrder] ClientMessage placeOrder
         * @property {coinexchange.ICancelOrderRequest|null} [cancelOrder] ClientMessage cancelOrder
         * @property {coinexchange.IGetOrdersRequest|null} [getOrders] ClientMessage getOrders
         * @property {coinexchange.IGetBalancesRequest|null} [getBalances] ClientMessage getBalances
         * @property {coinexchange.IPingRequest|null} [ping] ClientMessage ping
         * @property {number|null} [timestamp] ClientMessage timestamp
         * @property {string|null} [nonce] ClientMessage nonce
         * @property {string|null} [signature] ClientMessage signature
         */

        /**
         * Constructs a new ClientMessage.
         * @memberof coinexchange
         * @classdesc Represents a ClientMessage.
         * @implements IClientMessage
         * @constructor
         * @param {coinexchange.IClientMessage=} [properties] Properties to set
         */
        function ClientMessage(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * ClientMessage requestId.
         * @member {string} requestId
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.requestId = "";

        /**
         * ClientMessage auth.
         * @member {coinexchange.IAuthRequest|null|undefined} auth
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.auth = null;

        /**
         * ClientMessage subscribeMarket.
         * @member {coinexchange.ISubscribeMarketRequest|null|undefined} subscribeMarket
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.subscribeMarket = null;

        /**
         * ClientMessage getKlines.
         * @member {coinexchange.IGetKlinesRequest|null|undefined} getKlines
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.getKlines = null;

        /**
         * ClientMessage placeOrder.
         * @member {coinexchange.IPlaceOrderRequest|null|undefined} placeOrder
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.placeOrder = null;

        /**
         * ClientMessage cancelOrder.
         * @member {coinexchange.ICancelOrderRequest|null|undefined} cancelOrder
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.cancelOrder = null;

        /**
         * ClientMessage getOrders.
         * @member {coinexchange.IGetOrdersRequest|null|undefined} getOrders
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.getOrders = null;

        /**
         * ClientMessage getBalances.
         * @member {coinexchange.IGetBalancesRequest|null|undefined} getBalances
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.getBalances = null;

        /**
         * ClientMessage ping.
         * @member {coinexchange.IPingRequest|null|undefined} ping
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.ping = null;

        /**
         * ClientMessage timestamp.
         * @member {number} timestamp
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.timestamp = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * ClientMessage nonce.
         * @member {string} nonce
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.nonce = "";

        /**
         * ClientMessage signature.
         * @member {string} signature
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        ClientMessage.prototype.signature = "";

        // OneOf field names bound to virtual getters and setters
        let $oneOfFields;

        /**
         * ClientMessage payload.
         * @member {"auth"|"subscribeMarket"|"getKlines"|"placeOrder"|"cancelOrder"|"getOrders"|"getBalances"|"ping"|undefined} payload
         * @memberof coinexchange.ClientMessage
         * @instance
         */
        Object.defineProperty(ClientMessage.prototype, "payload", {
            get: $util.oneOfGetter($oneOfFields = ["auth", "subscribeMarket", "getKlines", "placeOrder", "cancelOrder", "getOrders", "getBalances", "ping"]),
            set: $util.oneOfSetter($oneOfFields)
        });

        /**
         * Creates a new ClientMessage instance using the specified properties.
         * @function create
         * @memberof coinexchange.ClientMessage
         * @static
         * @param {coinexchange.IClientMessage=} [properties] Properties to set
         * @returns {coinexchange.ClientMessage} ClientMessage instance
         */
        ClientMessage.create = function create(properties) {
            return new ClientMessage(properties);
        };

        /**
         * Encodes the specified ClientMessage message. Does not implicitly {@link coinexchange.ClientMessage.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.ClientMessage
         * @static
         * @param {coinexchange.IClientMessage} message ClientMessage message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ClientMessage.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.requestId != null && Object.hasOwnProperty.call(message, "requestId"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.requestId);
            if (message.auth != null && Object.hasOwnProperty.call(message, "auth"))
                $root.coinexchange.AuthRequest.encode(message.auth, writer.uint32(/* id 10, wireType 2 =*/82).fork(), q + 1).ldelim();
            if (message.subscribeMarket != null && Object.hasOwnProperty.call(message, "subscribeMarket"))
                $root.coinexchange.SubscribeMarketRequest.encode(message.subscribeMarket, writer.uint32(/* id 11, wireType 2 =*/90).fork(), q + 1).ldelim();
            if (message.getKlines != null && Object.hasOwnProperty.call(message, "getKlines"))
                $root.coinexchange.GetKlinesRequest.encode(message.getKlines, writer.uint32(/* id 12, wireType 2 =*/98).fork(), q + 1).ldelim();
            if (message.placeOrder != null && Object.hasOwnProperty.call(message, "placeOrder"))
                $root.coinexchange.PlaceOrderRequest.encode(message.placeOrder, writer.uint32(/* id 13, wireType 2 =*/106).fork(), q + 1).ldelim();
            if (message.cancelOrder != null && Object.hasOwnProperty.call(message, "cancelOrder"))
                $root.coinexchange.CancelOrderRequest.encode(message.cancelOrder, writer.uint32(/* id 14, wireType 2 =*/114).fork(), q + 1).ldelim();
            if (message.getOrders != null && Object.hasOwnProperty.call(message, "getOrders"))
                $root.coinexchange.GetOrdersRequest.encode(message.getOrders, writer.uint32(/* id 15, wireType 2 =*/122).fork(), q + 1).ldelim();
            if (message.getBalances != null && Object.hasOwnProperty.call(message, "getBalances"))
                $root.coinexchange.GetBalancesRequest.encode(message.getBalances, writer.uint32(/* id 16, wireType 2 =*/130).fork(), q + 1).ldelim();
            if (message.ping != null && Object.hasOwnProperty.call(message, "ping"))
                $root.coinexchange.PingRequest.encode(message.ping, writer.uint32(/* id 17, wireType 2 =*/138).fork(), q + 1).ldelim();
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                writer.uint32(/* id 20, wireType 0 =*/160).int64(message.timestamp);
            if (message.nonce != null && Object.hasOwnProperty.call(message, "nonce"))
                writer.uint32(/* id 21, wireType 2 =*/170).string(message.nonce);
            if (message.signature != null && Object.hasOwnProperty.call(message, "signature"))
                writer.uint32(/* id 22, wireType 2 =*/178).string(message.signature);
            return writer;
        };

        /**
         * Decodes a ClientMessage message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.ClientMessage
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.ClientMessage} ClientMessage
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ClientMessage.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.ClientMessage();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.requestId = reader.string();
                        break;
                    }
                case 10: {
                        message.auth = $root.coinexchange.AuthRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 11: {
                        message.subscribeMarket = $root.coinexchange.SubscribeMarketRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 12: {
                        message.getKlines = $root.coinexchange.GetKlinesRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 13: {
                        message.placeOrder = $root.coinexchange.PlaceOrderRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 14: {
                        message.cancelOrder = $root.coinexchange.CancelOrderRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 15: {
                        message.getOrders = $root.coinexchange.GetOrdersRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 16: {
                        message.getBalances = $root.coinexchange.GetBalancesRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 17: {
                        message.ping = $root.coinexchange.PingRequest.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 20: {
                        message.timestamp = reader.int64();
                        break;
                    }
                case 21: {
                        message.nonce = reader.string();
                        break;
                    }
                case 22: {
                        message.signature = reader.string();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for ClientMessage
         * @function getTypeUrl
         * @memberof coinexchange.ClientMessage
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ClientMessage.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.ClientMessage";
        };

        return ClientMessage;
    })();

    coinexchange.ErrorResponse = (function() {

        /**
         * Properties of an ErrorResponse.
         * @memberof coinexchange
         * @interface IErrorResponse
         * @property {string|null} [code] ErrorResponse code
         * @property {string|null} [message] ErrorResponse message
         */

        /**
         * Constructs a new ErrorResponse.
         * @memberof coinexchange
         * @classdesc Represents an ErrorResponse.
         * @implements IErrorResponse
         * @constructor
         * @param {coinexchange.IErrorResponse=} [properties] Properties to set
         */
        function ErrorResponse(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * ErrorResponse code.
         * @member {string} code
         * @memberof coinexchange.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.code = "";

        /**
         * ErrorResponse message.
         * @member {string} message
         * @memberof coinexchange.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.message = "";

        /**
         * Creates a new ErrorResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.ErrorResponse
         * @static
         * @param {coinexchange.IErrorResponse=} [properties] Properties to set
         * @returns {coinexchange.ErrorResponse} ErrorResponse instance
         */
        ErrorResponse.create = function create(properties) {
            return new ErrorResponse(properties);
        };

        /**
         * Encodes the specified ErrorResponse message. Does not implicitly {@link coinexchange.ErrorResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.ErrorResponse
         * @static
         * @param {coinexchange.IErrorResponse} message ErrorResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ErrorResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.code != null && Object.hasOwnProperty.call(message, "code"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.code);
            if (message.message != null && Object.hasOwnProperty.call(message, "message"))
                writer.uint32(/* id 2, wireType 2 =*/18).string(message.message);
            return writer;
        };

        /**
         * Decodes an ErrorResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.ErrorResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.ErrorResponse} ErrorResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ErrorResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.ErrorResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.code = reader.string();
                        break;
                    }
                case 2: {
                        message.message = reader.string();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for ErrorResponse
         * @function getTypeUrl
         * @memberof coinexchange.ErrorResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ErrorResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.ErrorResponse";
        };

        return ErrorResponse;
    })();

    coinexchange.AuthResponse = (function() {

        /**
         * Properties of an AuthResponse.
         * @memberof coinexchange
         * @interface IAuthResponse
         * @property {boolean|null} [authenticated] AuthResponse authenticated
         * @property {number|null} [userId] AuthResponse userId
         * @property {string|null} [username] AuthResponse username
         * @property {string|null} [message] AuthResponse message
         */

        /**
         * Constructs a new AuthResponse.
         * @memberof coinexchange
         * @classdesc Represents an AuthResponse.
         * @implements IAuthResponse
         * @constructor
         * @param {coinexchange.IAuthResponse=} [properties] Properties to set
         */
        function AuthResponse(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * AuthResponse authenticated.
         * @member {boolean} authenticated
         * @memberof coinexchange.AuthResponse
         * @instance
         */
        AuthResponse.prototype.authenticated = false;

        /**
         * AuthResponse userId.
         * @member {number} userId
         * @memberof coinexchange.AuthResponse
         * @instance
         */
        AuthResponse.prototype.userId = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * AuthResponse username.
         * @member {string} username
         * @memberof coinexchange.AuthResponse
         * @instance
         */
        AuthResponse.prototype.username = "";

        /**
         * AuthResponse message.
         * @member {string} message
         * @memberof coinexchange.AuthResponse
         * @instance
         */
        AuthResponse.prototype.message = "";

        /**
         * Creates a new AuthResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.AuthResponse
         * @static
         * @param {coinexchange.IAuthResponse=} [properties] Properties to set
         * @returns {coinexchange.AuthResponse} AuthResponse instance
         */
        AuthResponse.create = function create(properties) {
            return new AuthResponse(properties);
        };

        /**
         * Encodes the specified AuthResponse message. Does not implicitly {@link coinexchange.AuthResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.AuthResponse
         * @static
         * @param {coinexchange.IAuthResponse} message AuthResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        AuthResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.authenticated != null && Object.hasOwnProperty.call(message, "authenticated"))
                writer.uint32(/* id 1, wireType 0 =*/8).bool(message.authenticated);
            if (message.userId != null && Object.hasOwnProperty.call(message, "userId"))
                writer.uint32(/* id 2, wireType 0 =*/16).int64(message.userId);
            if (message.username != null && Object.hasOwnProperty.call(message, "username"))
                writer.uint32(/* id 3, wireType 2 =*/26).string(message.username);
            if (message.message != null && Object.hasOwnProperty.call(message, "message"))
                writer.uint32(/* id 4, wireType 2 =*/34).string(message.message);
            return writer;
        };

        /**
         * Decodes an AuthResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.AuthResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.AuthResponse} AuthResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        AuthResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.AuthResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.authenticated = reader.bool();
                        break;
                    }
                case 2: {
                        message.userId = reader.int64();
                        break;
                    }
                case 3: {
                        message.username = reader.string();
                        break;
                    }
                case 4: {
                        message.message = reader.string();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for AuthResponse
         * @function getTypeUrl
         * @memberof coinexchange.AuthResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        AuthResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.AuthResponse";
        };

        return AuthResponse;
    })();

    coinexchange.MarketOverviewPush = (function() {

        /**
         * Properties of a MarketOverviewPush.
         * @memberof coinexchange
         * @interface IMarketOverviewPush
         * @property {Array.<coinexchange.IMarketTicker>|null} [tickers] MarketOverviewPush tickers
         * @property {number|null} [serverTime] MarketOverviewPush serverTime
         */

        /**
         * Constructs a new MarketOverviewPush.
         * @memberof coinexchange
         * @classdesc Represents a MarketOverviewPush.
         * @implements IMarketOverviewPush
         * @constructor
         * @param {coinexchange.IMarketOverviewPush=} [properties] Properties to set
         */
        function MarketOverviewPush(properties) {
            this.tickers = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * MarketOverviewPush tickers.
         * @member {Array.<coinexchange.IMarketTicker>} tickers
         * @memberof coinexchange.MarketOverviewPush
         * @instance
         */
        MarketOverviewPush.prototype.tickers = $util.emptyArray;

        /**
         * MarketOverviewPush serverTime.
         * @member {number} serverTime
         * @memberof coinexchange.MarketOverviewPush
         * @instance
         */
        MarketOverviewPush.prototype.serverTime = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new MarketOverviewPush instance using the specified properties.
         * @function create
         * @memberof coinexchange.MarketOverviewPush
         * @static
         * @param {coinexchange.IMarketOverviewPush=} [properties] Properties to set
         * @returns {coinexchange.MarketOverviewPush} MarketOverviewPush instance
         */
        MarketOverviewPush.create = function create(properties) {
            return new MarketOverviewPush(properties);
        };

        /**
         * Encodes the specified MarketOverviewPush message. Does not implicitly {@link coinexchange.MarketOverviewPush.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.MarketOverviewPush
         * @static
         * @param {coinexchange.IMarketOverviewPush} message MarketOverviewPush message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        MarketOverviewPush.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.tickers != null && message.tickers.length)
                for (let i = 0; i < message.tickers.length; ++i)
                    $root.coinexchange.MarketTicker.encode(message.tickers[i], writer.uint32(/* id 1, wireType 2 =*/10).fork(), q + 1).ldelim();
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                writer.uint32(/* id 2, wireType 0 =*/16).int64(message.serverTime);
            return writer;
        };

        /**
         * Decodes a MarketOverviewPush message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.MarketOverviewPush
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.MarketOverviewPush} MarketOverviewPush
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        MarketOverviewPush.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.MarketOverviewPush();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        if (!(message.tickers && message.tickers.length))
                            message.tickers = [];
                        message.tickers.push($root.coinexchange.MarketTicker.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 2: {
                        message.serverTime = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for MarketOverviewPush
         * @function getTypeUrl
         * @memberof coinexchange.MarketOverviewPush
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        MarketOverviewPush.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.MarketOverviewPush";
        };

        return MarketOverviewPush;
    })();

    coinexchange.TickPush = (function() {

        /**
         * Properties of a TickPush.
         * @memberof coinexchange
         * @interface ITickPush
         * @property {string|null} [symbol] TickPush symbol
         * @property {number|null} [price] TickPush price
         * @property {coinexchange.IKline|null} [currentKline] TickPush currentKline
         * @property {coinexchange.IMarketTicker|null} [ticker] TickPush ticker
         * @property {number|null} [serverTime] TickPush serverTime
         */

        /**
         * Constructs a new TickPush.
         * @memberof coinexchange
         * @classdesc Represents a TickPush.
         * @implements ITickPush
         * @constructor
         * @param {coinexchange.ITickPush=} [properties] Properties to set
         */
        function TickPush(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * TickPush symbol.
         * @member {string} symbol
         * @memberof coinexchange.TickPush
         * @instance
         */
        TickPush.prototype.symbol = "";

        /**
         * TickPush price.
         * @member {number} price
         * @memberof coinexchange.TickPush
         * @instance
         */
        TickPush.prototype.price = 0;

        /**
         * TickPush currentKline.
         * @member {coinexchange.IKline|null|undefined} currentKline
         * @memberof coinexchange.TickPush
         * @instance
         */
        TickPush.prototype.currentKline = null;

        /**
         * TickPush ticker.
         * @member {coinexchange.IMarketTicker|null|undefined} ticker
         * @memberof coinexchange.TickPush
         * @instance
         */
        TickPush.prototype.ticker = null;

        /**
         * TickPush serverTime.
         * @member {number} serverTime
         * @memberof coinexchange.TickPush
         * @instance
         */
        TickPush.prototype.serverTime = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new TickPush instance using the specified properties.
         * @function create
         * @memberof coinexchange.TickPush
         * @static
         * @param {coinexchange.ITickPush=} [properties] Properties to set
         * @returns {coinexchange.TickPush} TickPush instance
         */
        TickPush.create = function create(properties) {
            return new TickPush(properties);
        };

        /**
         * Encodes the specified TickPush message. Does not implicitly {@link coinexchange.TickPush.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.TickPush
         * @static
         * @param {coinexchange.ITickPush} message TickPush message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        TickPush.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbol);
            if (message.price != null && Object.hasOwnProperty.call(message, "price"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.price);
            if (message.currentKline != null && Object.hasOwnProperty.call(message, "currentKline"))
                $root.coinexchange.Kline.encode(message.currentKline, writer.uint32(/* id 3, wireType 2 =*/26).fork(), q + 1).ldelim();
            if (message.ticker != null && Object.hasOwnProperty.call(message, "ticker"))
                $root.coinexchange.MarketTicker.encode(message.ticker, writer.uint32(/* id 4, wireType 2 =*/34).fork(), q + 1).ldelim();
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                writer.uint32(/* id 5, wireType 0 =*/40).int64(message.serverTime);
            return writer;
        };

        /**
         * Decodes a TickPush message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.TickPush
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.TickPush} TickPush
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        TickPush.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.TickPush();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.symbol = reader.string();
                        break;
                    }
                case 2: {
                        message.price = reader.double();
                        break;
                    }
                case 3: {
                        message.currentKline = $root.coinexchange.Kline.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 4: {
                        message.ticker = $root.coinexchange.MarketTicker.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 5: {
                        message.serverTime = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for TickPush
         * @function getTypeUrl
         * @memberof coinexchange.TickPush
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        TickPush.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.TickPush";
        };

        return TickPush;
    })();

    coinexchange.KlinesResponse = (function() {

        /**
         * Properties of a KlinesResponse.
         * @memberof coinexchange
         * @interface IKlinesResponse
         * @property {string|null} [symbol] KlinesResponse symbol
         * @property {Array.<coinexchange.IKline>|null} [candles] KlinesResponse candles
         * @property {coinexchange.IMarketTicker|null} [ticker] KlinesResponse ticker
         */

        /**
         * Constructs a new KlinesResponse.
         * @memberof coinexchange
         * @classdesc Represents a KlinesResponse.
         * @implements IKlinesResponse
         * @constructor
         * @param {coinexchange.IKlinesResponse=} [properties] Properties to set
         */
        function KlinesResponse(properties) {
            this.candles = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * KlinesResponse symbol.
         * @member {string} symbol
         * @memberof coinexchange.KlinesResponse
         * @instance
         */
        KlinesResponse.prototype.symbol = "";

        /**
         * KlinesResponse candles.
         * @member {Array.<coinexchange.IKline>} candles
         * @memberof coinexchange.KlinesResponse
         * @instance
         */
        KlinesResponse.prototype.candles = $util.emptyArray;

        /**
         * KlinesResponse ticker.
         * @member {coinexchange.IMarketTicker|null|undefined} ticker
         * @memberof coinexchange.KlinesResponse
         * @instance
         */
        KlinesResponse.prototype.ticker = null;

        /**
         * Creates a new KlinesResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.KlinesResponse
         * @static
         * @param {coinexchange.IKlinesResponse=} [properties] Properties to set
         * @returns {coinexchange.KlinesResponse} KlinesResponse instance
         */
        KlinesResponse.create = function create(properties) {
            return new KlinesResponse(properties);
        };

        /**
         * Encodes the specified KlinesResponse message. Does not implicitly {@link coinexchange.KlinesResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.KlinesResponse
         * @static
         * @param {coinexchange.IKlinesResponse} message KlinesResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        KlinesResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.symbol != null && Object.hasOwnProperty.call(message, "symbol"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.symbol);
            if (message.candles != null && message.candles.length)
                for (let i = 0; i < message.candles.length; ++i)
                    $root.coinexchange.Kline.encode(message.candles[i], writer.uint32(/* id 2, wireType 2 =*/18).fork(), q + 1).ldelim();
            if (message.ticker != null && Object.hasOwnProperty.call(message, "ticker"))
                $root.coinexchange.MarketTicker.encode(message.ticker, writer.uint32(/* id 3, wireType 2 =*/26).fork(), q + 1).ldelim();
            return writer;
        };

        /**
         * Decodes a KlinesResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.KlinesResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.KlinesResponse} KlinesResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        KlinesResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.KlinesResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.symbol = reader.string();
                        break;
                    }
                case 2: {
                        if (!(message.candles && message.candles.length))
                            message.candles = [];
                        message.candles.push($root.coinexchange.Kline.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 3: {
                        message.ticker = $root.coinexchange.MarketTicker.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for KlinesResponse
         * @function getTypeUrl
         * @memberof coinexchange.KlinesResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        KlinesResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.KlinesResponse";
        };

        return KlinesResponse;
    })();

    coinexchange.PlaceOrderResponse = (function() {

        /**
         * Properties of a PlaceOrderResponse.
         * @memberof coinexchange
         * @interface IPlaceOrderResponse
         * @property {coinexchange.IOrder|null} [order] PlaceOrderResponse order
         * @property {Array.<coinexchange.IBalance>|null} [balances] PlaceOrderResponse balances
         * @property {number|null} [totalEquityUsdt] PlaceOrderResponse totalEquityUsdt
         */

        /**
         * Constructs a new PlaceOrderResponse.
         * @memberof coinexchange
         * @classdesc Represents a PlaceOrderResponse.
         * @implements IPlaceOrderResponse
         * @constructor
         * @param {coinexchange.IPlaceOrderResponse=} [properties] Properties to set
         */
        function PlaceOrderResponse(properties) {
            this.balances = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * PlaceOrderResponse order.
         * @member {coinexchange.IOrder|null|undefined} order
         * @memberof coinexchange.PlaceOrderResponse
         * @instance
         */
        PlaceOrderResponse.prototype.order = null;

        /**
         * PlaceOrderResponse balances.
         * @member {Array.<coinexchange.IBalance>} balances
         * @memberof coinexchange.PlaceOrderResponse
         * @instance
         */
        PlaceOrderResponse.prototype.balances = $util.emptyArray;

        /**
         * PlaceOrderResponse totalEquityUsdt.
         * @member {number} totalEquityUsdt
         * @memberof coinexchange.PlaceOrderResponse
         * @instance
         */
        PlaceOrderResponse.prototype.totalEquityUsdt = 0;

        /**
         * Creates a new PlaceOrderResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.PlaceOrderResponse
         * @static
         * @param {coinexchange.IPlaceOrderResponse=} [properties] Properties to set
         * @returns {coinexchange.PlaceOrderResponse} PlaceOrderResponse instance
         */
        PlaceOrderResponse.create = function create(properties) {
            return new PlaceOrderResponse(properties);
        };

        /**
         * Encodes the specified PlaceOrderResponse message. Does not implicitly {@link coinexchange.PlaceOrderResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.PlaceOrderResponse
         * @static
         * @param {coinexchange.IPlaceOrderResponse} message PlaceOrderResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        PlaceOrderResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.order != null && Object.hasOwnProperty.call(message, "order"))
                $root.coinexchange.Order.encode(message.order, writer.uint32(/* id 1, wireType 2 =*/10).fork(), q + 1).ldelim();
            if (message.balances != null && message.balances.length)
                for (let i = 0; i < message.balances.length; ++i)
                    $root.coinexchange.Balance.encode(message.balances[i], writer.uint32(/* id 2, wireType 2 =*/18).fork(), q + 1).ldelim();
            if (message.totalEquityUsdt != null && Object.hasOwnProperty.call(message, "totalEquityUsdt"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.totalEquityUsdt);
            return writer;
        };

        /**
         * Decodes a PlaceOrderResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.PlaceOrderResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.PlaceOrderResponse} PlaceOrderResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        PlaceOrderResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.PlaceOrderResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.order = $root.coinexchange.Order.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 2: {
                        if (!(message.balances && message.balances.length))
                            message.balances = [];
                        message.balances.push($root.coinexchange.Balance.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 3: {
                        message.totalEquityUsdt = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for PlaceOrderResponse
         * @function getTypeUrl
         * @memberof coinexchange.PlaceOrderResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        PlaceOrderResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.PlaceOrderResponse";
        };

        return PlaceOrderResponse;
    })();

    coinexchange.CancelOrderResponse = (function() {

        /**
         * Properties of a CancelOrderResponse.
         * @memberof coinexchange
         * @interface ICancelOrderResponse
         * @property {coinexchange.IOrder|null} [order] CancelOrderResponse order
         * @property {Array.<coinexchange.IBalance>|null} [balances] CancelOrderResponse balances
         * @property {number|null} [totalEquityUsdt] CancelOrderResponse totalEquityUsdt
         */

        /**
         * Constructs a new CancelOrderResponse.
         * @memberof coinexchange
         * @classdesc Represents a CancelOrderResponse.
         * @implements ICancelOrderResponse
         * @constructor
         * @param {coinexchange.ICancelOrderResponse=} [properties] Properties to set
         */
        function CancelOrderResponse(properties) {
            this.balances = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * CancelOrderResponse order.
         * @member {coinexchange.IOrder|null|undefined} order
         * @memberof coinexchange.CancelOrderResponse
         * @instance
         */
        CancelOrderResponse.prototype.order = null;

        /**
         * CancelOrderResponse balances.
         * @member {Array.<coinexchange.IBalance>} balances
         * @memberof coinexchange.CancelOrderResponse
         * @instance
         */
        CancelOrderResponse.prototype.balances = $util.emptyArray;

        /**
         * CancelOrderResponse totalEquityUsdt.
         * @member {number} totalEquityUsdt
         * @memberof coinexchange.CancelOrderResponse
         * @instance
         */
        CancelOrderResponse.prototype.totalEquityUsdt = 0;

        /**
         * Creates a new CancelOrderResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.CancelOrderResponse
         * @static
         * @param {coinexchange.ICancelOrderResponse=} [properties] Properties to set
         * @returns {coinexchange.CancelOrderResponse} CancelOrderResponse instance
         */
        CancelOrderResponse.create = function create(properties) {
            return new CancelOrderResponse(properties);
        };

        /**
         * Encodes the specified CancelOrderResponse message. Does not implicitly {@link coinexchange.CancelOrderResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.CancelOrderResponse
         * @static
         * @param {coinexchange.ICancelOrderResponse} message CancelOrderResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        CancelOrderResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.order != null && Object.hasOwnProperty.call(message, "order"))
                $root.coinexchange.Order.encode(message.order, writer.uint32(/* id 1, wireType 2 =*/10).fork(), q + 1).ldelim();
            if (message.balances != null && message.balances.length)
                for (let i = 0; i < message.balances.length; ++i)
                    $root.coinexchange.Balance.encode(message.balances[i], writer.uint32(/* id 2, wireType 2 =*/18).fork(), q + 1).ldelim();
            if (message.totalEquityUsdt != null && Object.hasOwnProperty.call(message, "totalEquityUsdt"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.totalEquityUsdt);
            return writer;
        };

        /**
         * Decodes a CancelOrderResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.CancelOrderResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.CancelOrderResponse} CancelOrderResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        CancelOrderResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.CancelOrderResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.order = $root.coinexchange.Order.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 2: {
                        if (!(message.balances && message.balances.length))
                            message.balances = [];
                        message.balances.push($root.coinexchange.Balance.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 3: {
                        message.totalEquityUsdt = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for CancelOrderResponse
         * @function getTypeUrl
         * @memberof coinexchange.CancelOrderResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        CancelOrderResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.CancelOrderResponse";
        };

        return CancelOrderResponse;
    })();

    coinexchange.OrdersResponse = (function() {

        /**
         * Properties of an OrdersResponse.
         * @memberof coinexchange
         * @interface IOrdersResponse
         * @property {Array.<coinexchange.IOrder>|null} [orders] OrdersResponse orders
         * @property {number|null} [total] OrdersResponse total
         */

        /**
         * Constructs a new OrdersResponse.
         * @memberof coinexchange
         * @classdesc Represents an OrdersResponse.
         * @implements IOrdersResponse
         * @constructor
         * @param {coinexchange.IOrdersResponse=} [properties] Properties to set
         */
        function OrdersResponse(properties) {
            this.orders = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * OrdersResponse orders.
         * @member {Array.<coinexchange.IOrder>} orders
         * @memberof coinexchange.OrdersResponse
         * @instance
         */
        OrdersResponse.prototype.orders = $util.emptyArray;

        /**
         * OrdersResponse total.
         * @member {number} total
         * @memberof coinexchange.OrdersResponse
         * @instance
         */
        OrdersResponse.prototype.total = 0;

        /**
         * Creates a new OrdersResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.OrdersResponse
         * @static
         * @param {coinexchange.IOrdersResponse=} [properties] Properties to set
         * @returns {coinexchange.OrdersResponse} OrdersResponse instance
         */
        OrdersResponse.create = function create(properties) {
            return new OrdersResponse(properties);
        };

        /**
         * Encodes the specified OrdersResponse message. Does not implicitly {@link coinexchange.OrdersResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.OrdersResponse
         * @static
         * @param {coinexchange.IOrdersResponse} message OrdersResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        OrdersResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.orders != null && message.orders.length)
                for (let i = 0; i < message.orders.length; ++i)
                    $root.coinexchange.Order.encode(message.orders[i], writer.uint32(/* id 1, wireType 2 =*/10).fork(), q + 1).ldelim();
            if (message.total != null && Object.hasOwnProperty.call(message, "total"))
                writer.uint32(/* id 2, wireType 0 =*/16).int32(message.total);
            return writer;
        };

        /**
         * Decodes an OrdersResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.OrdersResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.OrdersResponse} OrdersResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        OrdersResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.OrdersResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        if (!(message.orders && message.orders.length))
                            message.orders = [];
                        message.orders.push($root.coinexchange.Order.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 2: {
                        message.total = reader.int32();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for OrdersResponse
         * @function getTypeUrl
         * @memberof coinexchange.OrdersResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        OrdersResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.OrdersResponse";
        };

        return OrdersResponse;
    })();

    coinexchange.BalancesResponse = (function() {

        /**
         * Properties of a BalancesResponse.
         * @memberof coinexchange
         * @interface IBalancesResponse
         * @property {Array.<coinexchange.IBalance>|null} [balances] BalancesResponse balances
         * @property {number|null} [totalEquityUsdt] BalancesResponse totalEquityUsdt
         */

        /**
         * Constructs a new BalancesResponse.
         * @memberof coinexchange
         * @classdesc Represents a BalancesResponse.
         * @implements IBalancesResponse
         * @constructor
         * @param {coinexchange.IBalancesResponse=} [properties] Properties to set
         */
        function BalancesResponse(properties) {
            this.balances = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * BalancesResponse balances.
         * @member {Array.<coinexchange.IBalance>} balances
         * @memberof coinexchange.BalancesResponse
         * @instance
         */
        BalancesResponse.prototype.balances = $util.emptyArray;

        /**
         * BalancesResponse totalEquityUsdt.
         * @member {number} totalEquityUsdt
         * @memberof coinexchange.BalancesResponse
         * @instance
         */
        BalancesResponse.prototype.totalEquityUsdt = 0;

        /**
         * Creates a new BalancesResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.BalancesResponse
         * @static
         * @param {coinexchange.IBalancesResponse=} [properties] Properties to set
         * @returns {coinexchange.BalancesResponse} BalancesResponse instance
         */
        BalancesResponse.create = function create(properties) {
            return new BalancesResponse(properties);
        };

        /**
         * Encodes the specified BalancesResponse message. Does not implicitly {@link coinexchange.BalancesResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.BalancesResponse
         * @static
         * @param {coinexchange.IBalancesResponse} message BalancesResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        BalancesResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.balances != null && message.balances.length)
                for (let i = 0; i < message.balances.length; ++i)
                    $root.coinexchange.Balance.encode(message.balances[i], writer.uint32(/* id 1, wireType 2 =*/10).fork(), q + 1).ldelim();
            if (message.totalEquityUsdt != null && Object.hasOwnProperty.call(message, "totalEquityUsdt"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.totalEquityUsdt);
            return writer;
        };

        /**
         * Decodes a BalancesResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.BalancesResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.BalancesResponse} BalancesResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        BalancesResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.BalancesResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        if (!(message.balances && message.balances.length))
                            message.balances = [];
                        message.balances.push($root.coinexchange.Balance.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 2: {
                        message.totalEquityUsdt = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for BalancesResponse
         * @function getTypeUrl
         * @memberof coinexchange.BalancesResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        BalancesResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.BalancesResponse";
        };

        return BalancesResponse;
    })();

    coinexchange.OrderUpdatePush = (function() {

        /**
         * Properties of an OrderUpdatePush.
         * @memberof coinexchange
         * @interface IOrderUpdatePush
         * @property {coinexchange.IOrder|null} [order] OrderUpdatePush order
         * @property {Array.<coinexchange.IBalance>|null} [balances] OrderUpdatePush balances
         * @property {number|null} [totalEquityUsdt] OrderUpdatePush totalEquityUsdt
         */

        /**
         * Constructs a new OrderUpdatePush.
         * @memberof coinexchange
         * @classdesc Represents an OrderUpdatePush.
         * @implements IOrderUpdatePush
         * @constructor
         * @param {coinexchange.IOrderUpdatePush=} [properties] Properties to set
         */
        function OrderUpdatePush(properties) {
            this.balances = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * OrderUpdatePush order.
         * @member {coinexchange.IOrder|null|undefined} order
         * @memberof coinexchange.OrderUpdatePush
         * @instance
         */
        OrderUpdatePush.prototype.order = null;

        /**
         * OrderUpdatePush balances.
         * @member {Array.<coinexchange.IBalance>} balances
         * @memberof coinexchange.OrderUpdatePush
         * @instance
         */
        OrderUpdatePush.prototype.balances = $util.emptyArray;

        /**
         * OrderUpdatePush totalEquityUsdt.
         * @member {number} totalEquityUsdt
         * @memberof coinexchange.OrderUpdatePush
         * @instance
         */
        OrderUpdatePush.prototype.totalEquityUsdt = 0;

        /**
         * Creates a new OrderUpdatePush instance using the specified properties.
         * @function create
         * @memberof coinexchange.OrderUpdatePush
         * @static
         * @param {coinexchange.IOrderUpdatePush=} [properties] Properties to set
         * @returns {coinexchange.OrderUpdatePush} OrderUpdatePush instance
         */
        OrderUpdatePush.create = function create(properties) {
            return new OrderUpdatePush(properties);
        };

        /**
         * Encodes the specified OrderUpdatePush message. Does not implicitly {@link coinexchange.OrderUpdatePush.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.OrderUpdatePush
         * @static
         * @param {coinexchange.IOrderUpdatePush} message OrderUpdatePush message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        OrderUpdatePush.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.order != null && Object.hasOwnProperty.call(message, "order"))
                $root.coinexchange.Order.encode(message.order, writer.uint32(/* id 1, wireType 2 =*/10).fork(), q + 1).ldelim();
            if (message.balances != null && message.balances.length)
                for (let i = 0; i < message.balances.length; ++i)
                    $root.coinexchange.Balance.encode(message.balances[i], writer.uint32(/* id 2, wireType 2 =*/18).fork(), q + 1).ldelim();
            if (message.totalEquityUsdt != null && Object.hasOwnProperty.call(message, "totalEquityUsdt"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.totalEquityUsdt);
            return writer;
        };

        /**
         * Decodes an OrderUpdatePush message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.OrderUpdatePush
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.OrderUpdatePush} OrderUpdatePush
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        OrderUpdatePush.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.OrderUpdatePush();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.order = $root.coinexchange.Order.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 2: {
                        if (!(message.balances && message.balances.length))
                            message.balances = [];
                        message.balances.push($root.coinexchange.Balance.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                case 3: {
                        message.totalEquityUsdt = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for OrderUpdatePush
         * @function getTypeUrl
         * @memberof coinexchange.OrderUpdatePush
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        OrderUpdatePush.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.OrderUpdatePush";
        };

        return OrderUpdatePush;
    })();

    coinexchange.PongResponse = (function() {

        /**
         * Properties of a PongResponse.
         * @memberof coinexchange
         * @interface IPongResponse
         * @property {number|null} [timestamp] PongResponse timestamp
         * @property {number|null} [serverTime] PongResponse serverTime
         */

        /**
         * Constructs a new PongResponse.
         * @memberof coinexchange
         * @classdesc Represents a PongResponse.
         * @implements IPongResponse
         * @constructor
         * @param {coinexchange.IPongResponse=} [properties] Properties to set
         */
        function PongResponse(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * PongResponse timestamp.
         * @member {number} timestamp
         * @memberof coinexchange.PongResponse
         * @instance
         */
        PongResponse.prototype.timestamp = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * PongResponse serverTime.
         * @member {number} serverTime
         * @memberof coinexchange.PongResponse
         * @instance
         */
        PongResponse.prototype.serverTime = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new PongResponse instance using the specified properties.
         * @function create
         * @memberof coinexchange.PongResponse
         * @static
         * @param {coinexchange.IPongResponse=} [properties] Properties to set
         * @returns {coinexchange.PongResponse} PongResponse instance
         */
        PongResponse.create = function create(properties) {
            return new PongResponse(properties);
        };

        /**
         * Encodes the specified PongResponse message. Does not implicitly {@link coinexchange.PongResponse.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.PongResponse
         * @static
         * @param {coinexchange.IPongResponse} message PongResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        PongResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.timestamp);
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                writer.uint32(/* id 2, wireType 0 =*/16).int64(message.serverTime);
            return writer;
        };

        /**
         * Decodes a PongResponse message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.PongResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.PongResponse} PongResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        PongResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.PongResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.timestamp = reader.int64();
                        break;
                    }
                case 2: {
                        message.serverTime = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for PongResponse
         * @function getTypeUrl
         * @memberof coinexchange.PongResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        PongResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.PongResponse";
        };

        return PongResponse;
    })();

    coinexchange.ServerMessage = (function() {

        /**
         * Properties of a ServerMessage.
         * @memberof coinexchange
         * @interface IServerMessage
         * @property {string|null} [requestId] ServerMessage requestId
         * @property {coinexchange.IErrorResponse|null} [error] ServerMessage error
         * @property {coinexchange.IAuthResponse|null} [auth] ServerMessage auth
         * @property {coinexchange.IMarketOverviewPush|null} [marketOverview] ServerMessage marketOverview
         * @property {coinexchange.ITickPush|null} [tick] ServerMessage tick
         * @property {coinexchange.IKlinesResponse|null} [klines] ServerMessage klines
         * @property {coinexchange.IPlaceOrderResponse|null} [placeOrder] ServerMessage placeOrder
         * @property {coinexchange.ICancelOrderResponse|null} [cancelOrder] ServerMessage cancelOrder
         * @property {coinexchange.IOrdersResponse|null} [orders] ServerMessage orders
         * @property {coinexchange.IBalancesResponse|null} [balances] ServerMessage balances
         * @property {coinexchange.IOrderUpdatePush|null} [orderUpdate] ServerMessage orderUpdate
         * @property {coinexchange.IPongResponse|null} [pong] ServerMessage pong
         */

        /**
         * Constructs a new ServerMessage.
         * @memberof coinexchange
         * @classdesc Represents a ServerMessage.
         * @implements IServerMessage
         * @constructor
         * @param {coinexchange.IServerMessage=} [properties] Properties to set
         */
        function ServerMessage(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * ServerMessage requestId.
         * @member {string} requestId
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.requestId = "";

        /**
         * ServerMessage error.
         * @member {coinexchange.IErrorResponse|null|undefined} error
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.error = null;

        /**
         * ServerMessage auth.
         * @member {coinexchange.IAuthResponse|null|undefined} auth
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.auth = null;

        /**
         * ServerMessage marketOverview.
         * @member {coinexchange.IMarketOverviewPush|null|undefined} marketOverview
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.marketOverview = null;

        /**
         * ServerMessage tick.
         * @member {coinexchange.ITickPush|null|undefined} tick
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.tick = null;

        /**
         * ServerMessage klines.
         * @member {coinexchange.IKlinesResponse|null|undefined} klines
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.klines = null;

        /**
         * ServerMessage placeOrder.
         * @member {coinexchange.IPlaceOrderResponse|null|undefined} placeOrder
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.placeOrder = null;

        /**
         * ServerMessage cancelOrder.
         * @member {coinexchange.ICancelOrderResponse|null|undefined} cancelOrder
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.cancelOrder = null;

        /**
         * ServerMessage orders.
         * @member {coinexchange.IOrdersResponse|null|undefined} orders
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.orders = null;

        /**
         * ServerMessage balances.
         * @member {coinexchange.IBalancesResponse|null|undefined} balances
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.balances = null;

        /**
         * ServerMessage orderUpdate.
         * @member {coinexchange.IOrderUpdatePush|null|undefined} orderUpdate
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.orderUpdate = null;

        /**
         * ServerMessage pong.
         * @member {coinexchange.IPongResponse|null|undefined} pong
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        ServerMessage.prototype.pong = null;

        // OneOf field names bound to virtual getters and setters
        let $oneOfFields;

        /**
         * ServerMessage payload.
         * @member {"error"|"auth"|"marketOverview"|"tick"|"klines"|"placeOrder"|"cancelOrder"|"orders"|"balances"|"orderUpdate"|"pong"|undefined} payload
         * @memberof coinexchange.ServerMessage
         * @instance
         */
        Object.defineProperty(ServerMessage.prototype, "payload", {
            get: $util.oneOfGetter($oneOfFields = ["error", "auth", "marketOverview", "tick", "klines", "placeOrder", "cancelOrder", "orders", "balances", "orderUpdate", "pong"]),
            set: $util.oneOfSetter($oneOfFields)
        });

        /**
         * Creates a new ServerMessage instance using the specified properties.
         * @function create
         * @memberof coinexchange.ServerMessage
         * @static
         * @param {coinexchange.IServerMessage=} [properties] Properties to set
         * @returns {coinexchange.ServerMessage} ServerMessage instance
         */
        ServerMessage.create = function create(properties) {
            return new ServerMessage(properties);
        };

        /**
         * Encodes the specified ServerMessage message. Does not implicitly {@link coinexchange.ServerMessage.verify|verify} messages.
         * @function encode
         * @memberof coinexchange.ServerMessage
         * @static
         * @param {coinexchange.IServerMessage} message ServerMessage message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ServerMessage.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.requestId != null && Object.hasOwnProperty.call(message, "requestId"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.requestId);
            if (message.error != null && Object.hasOwnProperty.call(message, "error"))
                $root.coinexchange.ErrorResponse.encode(message.error, writer.uint32(/* id 10, wireType 2 =*/82).fork(), q + 1).ldelim();
            if (message.auth != null && Object.hasOwnProperty.call(message, "auth"))
                $root.coinexchange.AuthResponse.encode(message.auth, writer.uint32(/* id 11, wireType 2 =*/90).fork(), q + 1).ldelim();
            if (message.marketOverview != null && Object.hasOwnProperty.call(message, "marketOverview"))
                $root.coinexchange.MarketOverviewPush.encode(message.marketOverview, writer.uint32(/* id 12, wireType 2 =*/98).fork(), q + 1).ldelim();
            if (message.tick != null && Object.hasOwnProperty.call(message, "tick"))
                $root.coinexchange.TickPush.encode(message.tick, writer.uint32(/* id 13, wireType 2 =*/106).fork(), q + 1).ldelim();
            if (message.klines != null && Object.hasOwnProperty.call(message, "klines"))
                $root.coinexchange.KlinesResponse.encode(message.klines, writer.uint32(/* id 14, wireType 2 =*/114).fork(), q + 1).ldelim();
            if (message.placeOrder != null && Object.hasOwnProperty.call(message, "placeOrder"))
                $root.coinexchange.PlaceOrderResponse.encode(message.placeOrder, writer.uint32(/* id 15, wireType 2 =*/122).fork(), q + 1).ldelim();
            if (message.cancelOrder != null && Object.hasOwnProperty.call(message, "cancelOrder"))
                $root.coinexchange.CancelOrderResponse.encode(message.cancelOrder, writer.uint32(/* id 16, wireType 2 =*/130).fork(), q + 1).ldelim();
            if (message.orders != null && Object.hasOwnProperty.call(message, "orders"))
                $root.coinexchange.OrdersResponse.encode(message.orders, writer.uint32(/* id 17, wireType 2 =*/138).fork(), q + 1).ldelim();
            if (message.balances != null && Object.hasOwnProperty.call(message, "balances"))
                $root.coinexchange.BalancesResponse.encode(message.balances, writer.uint32(/* id 18, wireType 2 =*/146).fork(), q + 1).ldelim();
            if (message.orderUpdate != null && Object.hasOwnProperty.call(message, "orderUpdate"))
                $root.coinexchange.OrderUpdatePush.encode(message.orderUpdate, writer.uint32(/* id 19, wireType 2 =*/154).fork(), q + 1).ldelim();
            if (message.pong != null && Object.hasOwnProperty.call(message, "pong"))
                $root.coinexchange.PongResponse.encode(message.pong, writer.uint32(/* id 20, wireType 2 =*/162).fork(), q + 1).ldelim();
            return writer;
        };

        /**
         * Decodes a ServerMessage message from the specified reader or buffer.
         * @function decode
         * @memberof coinexchange.ServerMessage
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {coinexchange.ServerMessage} ServerMessage
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ServerMessage.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.coinexchange.ServerMessage();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.requestId = reader.string();
                        break;
                    }
                case 10: {
                        message.error = $root.coinexchange.ErrorResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 11: {
                        message.auth = $root.coinexchange.AuthResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 12: {
                        message.marketOverview = $root.coinexchange.MarketOverviewPush.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 13: {
                        message.tick = $root.coinexchange.TickPush.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 14: {
                        message.klines = $root.coinexchange.KlinesResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 15: {
                        message.placeOrder = $root.coinexchange.PlaceOrderResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 16: {
                        message.cancelOrder = $root.coinexchange.CancelOrderResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 17: {
                        message.orders = $root.coinexchange.OrdersResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 18: {
                        message.balances = $root.coinexchange.BalancesResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 19: {
                        message.orderUpdate = $root.coinexchange.OrderUpdatePush.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                case 20: {
                        message.pong = $root.coinexchange.PongResponse.decode(reader, reader.uint32(), undefined, long + 1);
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Gets the default type url for ServerMessage
         * @function getTypeUrl
         * @memberof coinexchange.ServerMessage
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ServerMessage.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/coinexchange.ServerMessage";
        };

        return ServerMessage;
    })();

    return coinexchange;
})();

export { $root as default };
