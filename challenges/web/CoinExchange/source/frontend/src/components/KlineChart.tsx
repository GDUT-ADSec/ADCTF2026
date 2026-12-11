import React, { useEffect, useRef, useState } from 'react';
import { Box, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import {
  ColorType,
  createChart,
  CrosshairMode,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { IKline } from '../proto/codec';
import { EXCHANGE_COLORS } from '../theme';
import { formatPrice, formatQuantity, getBaseAsset, type TradingSymbol } from '../utils/format';
import { CoinIcon } from './CoinIcon';

export interface KlineChartProps {
  symbol: TradingSymbol;
  candles: IKline[];
  latestCandle: IKline | null;
  loading: boolean;
}

interface LegendData {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  time: number;
}

function toCandlePoint(k: IKline): CandlestickData<UTCTimestamp> {
  return {
    time: Number(k.time ?? 0) as UTCTimestamp,
    open: Number(k.open ?? 0),
    high: Number(k.high ?? 0),
    low: Number(k.low ?? 0),
    close: Number(k.close ?? 0),
  };
}

function toVolumePoint(k: IKline): HistogramData<UTCTimestamp> {
  const isUp = Number(k.close ?? 0) >= Number(k.open ?? 0);
  return {
    time: Number(k.time ?? 0) as UTCTimestamp,
    value: Number(k.volume ?? 0),
    color: isUp ? 'rgba(14, 203, 129, 0.45)' : 'rgba(246, 70, 93, 0.45)',
  };
}

export const KlineChart: React.FC<KlineChartProps> = ({
  symbol,
  candles,
  latestCandle,
  loading,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const latestMapRef = useRef<Map<number, LegendData>>(new Map());
  const lastCandleRef = useRef<LegendData | null>(null);

  const [hoveredLegend, setHoveredLegend] = useState<LegendData | null>(null);
  const [liveLegend, setLiveLegend] = useState<LegendData | null>(null);

  // Initialize lightweight-charts instance once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight || 420,
      layout: {
        background: { type: ColorType.Solid, color: EXCHANGE_COLORS.bgSurface },
        textColor: EXCHANGE_COLORS.textSecondary,
        fontFamily: `'JetBrains Mono', 'Inter', sans-serif`,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: 'rgba(37, 44, 56, 0.55)' },
        horzLines: { color: 'rgba(37, 44, 56, 0.55)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'rgba(240, 185, 11, 0.5)',
          labelBackgroundColor: '#252C38',
        },
        horzLine: {
          color: 'rgba(240, 185, 11, 0.5)',
          labelBackgroundColor: '#252C38',
        },
      },
      rightPriceScale: {
        borderColor: EXCHANGE_COLORS.border,
        scaleMargins: {
          top: 0.12,
          bottom: 0.28,
        },
      },
      timeScale: {
        borderColor: EXCHANGE_COLORS.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 8,
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: EXCHANGE_COLORS.up,
      downColor: EXCHANGE_COLORS.down,
      borderVisible: false,
      wickUpColor: EXCHANGE_COLORS.up,
      wickDownColor: EXCHANGE_COLORS.down,
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      priceLineVisible: false,
      lastValueVisible: false,
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: {
        top: 0.78,
        bottom: 0,
      },
    });

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoveredLegend(null);
        return;
      }
      const ts = Number(param.time);
      const found = latestMapRef.current.get(ts);
      if (found) {
        setHoveredLegend(found);
      }
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, []);

  // Load full historical series whenever symbol or candles batch changes
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const chart = chartRef.current;
    if (!candleSeries || !volumeSeries || !chart) return;

    const map = new Map<number, LegendData>();
    const candlePoints: CandlestickData<UTCTimestamp>[] = [];
    const volumePoints: HistogramData<UTCTimestamp>[] = [];

    for (const k of candles) {
      const ts = Number(k.time ?? 0);
      if (ts <= 0) continue;
      candlePoints.push(toCandlePoint(k));
      volumePoints.push(toVolumePoint(k));
      map.set(ts, {
        time: ts,
        open: Number(k.open ?? 0),
        high: Number(k.high ?? 0),
        low: Number(k.low ?? 0),
        close: Number(k.close ?? 0),
        volume: Number(k.volume ?? 0),
      });
    }

    latestMapRef.current = map;
    candleSeries.setData(candlePoints);
    volumeSeries.setData(volumePoints);

    if (candlePoints.length > 0) {
      const last = map.get(Number(candlePoints[candlePoints.length - 1].time)) ?? null;
      lastCandleRef.current = last;
      setLiveLegend(last);
      const visibleBars = Math.min(90, candlePoints.length);
      chart.timeScale().setVisibleLogicalRange({
        from: candlePoints.length - visibleBars,
        to: candlePoints.length + 4,
      });
    } else {
      lastCandleRef.current = null;
      setLiveLegend(null);
    }
    setHoveredLegend(null);
  }, [symbol, candles]);

  // Apply real-time 1-second candle updates seamlessly
  useEffect(() => {
    if (!latestCandle || !candleSeriesRef.current || !volumeSeriesRef.current) return;
    const ts = Number(latestCandle.time ?? 0);
    if (ts <= 0) return;

    // Avoid out-of-order updates before history batch loads
    if (lastCandleRef.current && ts < lastCandleRef.current.time) {
      return;
    }

    const cPoint = toCandlePoint(latestCandle);
    const vPoint = toVolumePoint(latestCandle);
    candleSeriesRef.current.update(cPoint);
    volumeSeriesRef.current.update(vPoint);

    const legend: LegendData = {
      time: ts,
      open: cPoint.open,
      high: cPoint.high,
      low: cPoint.low,
      close: cPoint.close,
      volume: vPoint.value,
    };
    latestMapRef.current.set(ts, legend);
    lastCandleRef.current = legend;
    setLiveLegend(legend);
  }, [latestCandle]);

  const activeLegend = hoveredLegend ?? liveLegend;
  const legendUp = activeLegend ? activeLegend.close >= activeLegend.open : true;
  const legendColor = legendUp ? EXCHANGE_COLORS.up : EXCHANGE_COLORS.down;
  const barChangePct =
    activeLegend && activeLegend.open > 0
      ? ((activeLegend.close - activeLegend.open) / activeLegend.open) * 100
      : 0;

  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: 2,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        minHeight: { xs: 360, md: 460 },
        height: '100%',
      }}
    >
      {/* Top Bar & OHLCV Readout */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        rowGap={0.5}
        sx={{
          px: 2,
          py: 1,
          borderBottom: `1px solid ${EXCHANGE_COLORS.border}`,
          backgroundColor: EXCHANGE_COLORS.bgSurface,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <CoinIcon asset={getBaseAsset(symbol)} size={18} />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {symbol}
          </Typography>
          <Box
            component="span"
            sx={{
              px: 0.85,
              py: 0.2,
              borderRadius: 1,
              fontSize: '0.72rem',
              fontWeight: 600,
              color: EXCHANGE_COLORS.accent,
              backgroundColor: EXCHANGE_COLORS.accentSoft,
            }}
          >
            1m 实时 K 线
          </Box>
        </Stack>

        {activeLegend && (
          <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ fontSize: '0.75rem' }}>
            <LegendField label="开" value={formatPrice(activeLegend.open, 2)} color={legendColor} />
            <LegendField label="高" value={formatPrice(activeLegend.high, 2)} color={legendColor} />
            <LegendField label="低" value={formatPrice(activeLegend.low, 2)} color={legendColor} />
            <LegendField label="收" value={formatPrice(activeLegend.close, 2)} color={legendColor} />
            <LegendField
              label="幅"
              value={`${barChangePct >= 0 ? '+' : ''}${barChangePct.toFixed(2)}%`}
              color={legendColor}
            />
            <LegendField
              label="量"
              value={formatQuantity(activeLegend.volume, 3)}
              color={EXCHANGE_COLORS.textPrimary}
            />
          </Stack>
        )}
      </Stack>

      {/* Chart Canvas Container */}
      <Box sx={{ position: 'relative', flex: 1, minHeight: 340 }}>
        <Box ref={containerRef} sx={{ width: '100%', height: '100%', minHeight: 340 }} />
        {loading && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(11, 14, 17, 0.65)',
              zIndex: 5,
            }}
          >
            <Stack alignItems="center" spacing={1}>
              <CircularProgress size={28} color="primary" />
              <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary }}>
                加载 {symbol} 历史 K 线...
              </Typography>
            </Stack>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

const LegendField: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <Stack direction="row" spacing={0.4} alignItems="center">
    <Typography variant="caption" sx={{ color: EXCHANGE_COLORS.textSecondary, fontSize: '0.72rem' }}>
      {label}
    </Typography>
    <Typography variant="caption" className="tabular-nums" sx={{ color, fontWeight: 600, fontSize: '0.74rem' }}>
      {value}
    </Typography>
  </Stack>
);
