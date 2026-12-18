import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import {
  Candle,
  IndicatorSeries,
  LiveTradeSignal,
  OptimalTradePair,
  SupportResistanceLevel,
  Timeframe,
} from '../types/trading';
import { formatBangkokTime, getBangkokDateKey } from '../lib/goldAnalysis';

interface GoldChartProps {
  candles: Candle[];
  indicators: IndicatorSeries;
  levels: SupportResistanceLevel[];
  optimalTrades: OptimalTradePair[];
  selectedDateKey: string | null;
  liveSignal: LiveTradeSignal | null;
  timeframe: Timeframe;
  showEMA: boolean;
  showBB: boolean;
  showSR: boolean;
  showOptimalPins: boolean;
  showSignalLines: boolean;
  subIndicator: 'rsi' | 'macd';
}

export const GoldChart: React.FC<GoldChartProps> = ({
  candles,
  indicators,
  levels,
  optimalTrades,
  selectedDateKey,
  liveSignal,
  timeframe,
  showEMA,
  showBB,
  showSR,
  showOptimalPins,
  showSignalLines,
  subIndicator,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [dimensions, setDimensions] = useState({ width: 900, height: 500 });
  const [visibleCount, setVisibleCount] = useState<number>(96);
  const [viewEndOffset, setViewEndOffset] = useState<number>(0); // 0 = anchored at latest candle
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState<number | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startOffset: number }>({
    active: false,
    startX: 0,
    startOffset: 0,
  });

  // Reset pan/zoom when timeframe changes
  useEffect(() => {
    setVisibleCount(timeframe === '1d' ? 80 : 96);
    setViewEndOffset(0);
  }, [timeframe]);

  // Focus view around selectedDateKey when user clicks a day in the table
  useEffect(() => {
    if (!selectedDateKey || candles.length === 0) return;
    const dayIndices: number[] = [];
    candles.forEach((c, idx) => {
      if (getBangkokDateKey(c.time) === selectedDateKey) {
        dayIndices.push(idx);
      }
    });
    if (dayIndices.length === 0) return;
    const lastDayIdx = dayIndices[dayIndices.length - 1];
    const desiredCount = Math.max(48, Math.min(140, dayIndices.length + 24));
    const endIdx = Math.min(candles.length - 1, lastDayIdx + 6);
    const offset = Math.max(0, candles.length - 1 - endIdx);
    setVisibleCount(desiredCount);
    setViewEndOffset(offset);
  }, [selectedDateKey, candles]);

  // Responsive ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.max(430, Math.min(560, Math.floor(w * 0.52)));
        if (w > 100) {
          setDimensions({ width: w, height: h });
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const windowSlice = useMemo(() => {
    if (candles.length === 0) return { start: 0, end: 0 };
    const end = Math.max(1, candles.length - viewEndOffset);
    const start = Math.max(0, end - visibleCount);
    return { start, end };
  }, [candles.length, viewEndOffset, visibleCount]);

  // Render Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || candles.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = dimensions;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Clear background
    ctx.fillStyle = '#0D131F';
    ctx.fillRect(0, 0, width, height);

    const padLeft = 14;
    const padRight = 74;
    const padTop = 36;
    const padBottom = 26;
    const gapBetweenPanels = 16;

    const plotWidth = width - padLeft - padRight;
    const totalPlotHeight = height - padTop - padBottom - gapBetweenPanels;
    const mainHeight = Math.floor(totalPlotHeight * 0.73);
    const subTop = padTop + mainHeight + gapBetweenPanels;
    const subHeight = totalPlotHeight - mainHeight;

    const { start, end } = windowSlice;
    const visibleCandles = candles.slice(start, end);
    if (visibleCandles.length === 0) return;

    // Determine Min & Max Price in visible window
    let minPrice = Infinity;
    let maxPrice = -Infinity;
    for (let i = start; i < end; i++) {
      const c = candles[i];
      if (c.low < minPrice) minPrice = c.low;
      if (c.high > maxPrice) maxPrice = c.high;
      if (showBB) {
        const u = indicators.bbUpper[i];
        const l = indicators.bbLower[i];
        if (u != null && u > maxPrice) maxPrice = u;
        if (l != null && l < minPrice) minPrice = l;
      }
      if (showEMA) {
        const e50 = indicators.ema50[i];
        if (e50 != null) {
          if (e50 > maxPrice) maxPrice = e50;
          if (e50 < minPrice) minPrice = e50;
        }
      }
    }

    if (showSignalLines && liveSignal && viewEndOffset < 10) {
      maxPrice = Math.max(maxPrice, liveSignal.takeProfit1);
      minPrice = Math.min(minPrice, liveSignal.stopLoss);
    }

    const rawRange = Math.max(1, maxPrice - minPrice);
    minPrice -= rawRange * 0.08;
    maxPrice += rawRange * 0.08;
    const priceRange = maxPrice - minPrice;

    const priceToY = (p: number) =>
      padTop + mainHeight - ((p - minPrice) / priceRange) * mainHeight;

    const slotWidth = plotWidth / visibleCandles.length;
    const candleWidth = Math.max(2, Math.min(12, slotWidth * 0.66));
    const idxToX = (globalIdx: number) => padLeft + (globalIdx - start + 0.5) * slotWidth;

    // 1. Horizontal Gridlines & Right Price Axis
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'left';

    const gridSteps = 6;
    for (let g = 0; g <= gridSteps; g++) {
      const p = minPrice + (priceRange * g) / gridSteps;
      const y = Math.round(priceToY(p)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();
      ctx.fillText(p.toFixed(2), width - padRight + 8, y + 4);
    }

    // Vertical time gridlines
    const timeStep = Math.max(1, Math.floor(visibleCandles.length / 7));
    for (let i = start; i < end; i += timeStep) {
      const x = Math.round(idxToX(i)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + mainHeight);
      ctx.stroke();

      const c = candles[i];
      const label =
        timeframe === '1d'
          ? new Intl.DateTimeFormat('th-TH', {
              timeZone: 'Asia/Bangkok',
              day: 'numeric',
              month: 'short',
            }).format(new Date(c.time * 1000))
          : formatBangkokTime(c.time);
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, height - 8);
    }

    // Panel divider line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    ctx.moveTo(padLeft, subTop - 6);
    ctx.lineTo(width - padRight, subTop - 6);
    ctx.stroke();

    // 2. Bollinger Bands
    if (showBB) {
      ctx.save();
      ctx.beginPath();
      let started = false;
      for (let i = start; i < end; i++) {
        const u = indicators.bbUpper[i];
        if (u == null) continue;
        const x = idxToX(i);
        const y = priceToY(u);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      for (let i = end - 1; i >= start; i--) {
        const l = indicators.bbLower[i];
        if (l == null) continue;
        ctx.lineTo(idxToX(i), priceToY(l));
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.fill();

      const drawBandLine = (arr: Array<number | null>, color: string, dashed: boolean) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.setLineDash(dashed ? [4, 4] : []);
        let on = false;
        for (let i = start; i < end; i++) {
          const val = arr[i];
          if (val == null) continue;
          const x = idxToX(i);
          const y = priceToY(val);
          if (!on) {
            ctx.moveTo(x, y);
            on = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };
      drawBandLine(indicators.bbUpper, 'rgba(56, 189, 248, 0.45)', true);
      drawBandLine(indicators.bbLower, 'rgba(56, 189, 248, 0.45)', true);
      ctx.restore();
    }

    // 3. Support & Resistance Lines
    if (showSR) {
      levels.forEach((lvl) => {
        if (lvl.price < minPrice || lvl.price > maxPrice) return;
        const y = Math.round(priceToY(lvl.price)) + 0.5;
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle =
          lvl.type === 'resistance' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(16, 185, 129, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();

        ctx.fillStyle = lvl.type === 'resistance' ? '#FCA5A5' : '#6EE7B7';
        ctx.font = '500 10px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          `${lvl.type === 'resistance' ? 'แนวต้าน' : 'แนวรับ'} $${lvl.price.toFixed(1)}`,
          padLeft + 6,
          y - 4
        );
        ctx.restore();
      });
    }

    // 4. Signal Lines (Entry, TP1, SL)
    if (showSignalLines && liveSignal && viewEndOffset < 10) {
      const drawSigLine = (price: number, label: string, color: string) => {
        if (price < minPrice || price > maxPrice) return;
        const y = Math.round(priceToY(price)) + 0.5;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.fillRect(width - padRight + 2, y - 9, 68, 18);
        ctx.fillStyle = '#0B0F17';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${label}`, width - padRight + 6, y + 3.5);
        ctx.restore();
      };

      drawSigLine(liveSignal.takeProfit1, `TP ${liveSignal.takeProfit1.toFixed(1)}`, '#10B981');
      drawSigLine(liveSignal.stopLoss, `SL ${liveSignal.stopLoss.toFixed(1)}`, '#EF4444');
    }

    // 5. Candlesticks
    for (let i = start; i < end; i++) {
      const c = candles[i];
      const x = idxToX(i);
      const isUp = c.close >= c.open;
      const color = isUp ? '#10B981' : '#EF4444';

      const yHigh = priceToY(c.high);
      const yLow = priceToY(c.low);
      const yOpen = priceToY(c.open);
      const yClose = priceToY(c.close);

      // Wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yHigh);
      ctx.lineTo(x, yLow);
      ctx.stroke();

      // Body
      const bodyTop = Math.min(yOpen, yClose);
      const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillStyle = color;
      ctx.fillRect(x - candleWidth / 2, bodyTop, candleWidth, bodyH);
    }

    // 6. EMA Lines
    if (showEMA) {
      const drawEMA = (series: Array<number | null>, color: string) => {
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        let on = false;
        for (let i = start; i < end; i++) {
          const val = series[i];
          if (val == null) continue;
          const x = idxToX(i);
          const y = priceToY(val);
          if (!on) {
            ctx.moveTo(x, y);
            on = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.restore();
      };
      drawEMA(indicators.ema9, '#F59E0B');
      drawEMA(indicators.ema21, '#38BDF8');
      drawEMA(indicators.ema50, '#A78BFA');
    }

    // 7. Optimal Daily Buy (B) & Sell (S) Markers + Profit Vector
    if (showOptimalPins) {
      optimalTrades.forEach((trade) => {
        if (trade.sellIndex < start || trade.buyIndex >= end) return;
        const tradeDateKey = getBangkokDateKey(trade.buyTime);
        const isHighlighted = !selectedDateKey || selectedDateKey === tradeDateKey;
        const alpha = isHighlighted ? 1 : 0.25;

        const bx = idxToX(Math.max(start, trade.buyIndex));
        const by = priceToY(trade.buyPrice);
        const sx = idxToX(Math.min(end - 1, trade.sellIndex));
        const sy = priceToY(trade.sellPrice);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Profit vector dashed line
        if (trade.buyIndex >= start && trade.sellIndex < end) {
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = isHighlighted ? 1.8 : 1;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Buy Pin below candle low
        if (trade.buyIndex >= start && trade.buyIndex < end) {
          const pinY = Math.min(padTop + mainHeight - 12, priceToY(candles[trade.buyIndex].low) + 14);
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.arc(bx, pinY, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#062419';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('B', bx, pinY + 3.5);
        }

        // Sell Pin above candle high + Profit badge
        if (trade.sellIndex >= start && trade.sellIndex < end) {
          const pinY = Math.max(padTop + 14, priceToY(candles[trade.sellIndex].high) - 14);
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(sx, pinY, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1F1300';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('S', sx, pinY + 3.5);

          if (isHighlighted) {
            ctx.fillStyle = '#FDE047';
            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.fillText(`+$${trade.netProfitUsd.toFixed(1)}`, sx, pinY - 12);
          }
        }

        ctx.restore();
      });
    }

    // 8. Live Price Line
    const lastCandle = candles[candles.length - 1];
    if (lastCandle) {
      const ly = Math.round(priceToY(lastCandle.close)) + 0.5;
      ctx.save();
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, ly);
      ctx.lineTo(width - padRight, ly);
      ctx.stroke();

      ctx.fillStyle = '#EAB308';
      ctx.fillRect(width - padRight + 2, ly - 9, 68, 18);
      ctx.fillStyle = '#0B0F17';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(lastCandle.close.toFixed(2), width - padRight + 6, ly + 4);
      ctx.restore();
    }

    // 9. Lower Sub-Indicator Panel (RSI 14 or MACD)
    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    if (subIndicator === 'rsi') {
      const rsiToY = (val: number) => subTop + subHeight - (val / 100) * subHeight;

      // Overbought 70 / Oversold 30 shaded bands
      const y70 = rsiToY(70);
      const y30 = rsiToY(30);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.fillRect(padLeft, y70, plotWidth, y30 - y70);

      [70, 50, 30].forEach((lvl) => {
        const y = Math.round(rsiToY(lvl)) + 0.5;
        ctx.strokeStyle = lvl === 50 ? 'rgba(148,163,184,0.1)' : 'rgba(148,163,184,0.22)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.fillText(String(lvl), width - padRight + 8, y + 3);
      });
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.5;
      let started = false;
      for (let i = start; i < end; i++) {
        const r = indicators.rsi14[i];
        if (r == null) continue;
        const x = idxToX(i);
        const y = rsiToY(r);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      const latestRsi = indicators.rsi14[end - 1];
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(
        `RSI (14): ${latestRsi != null ? latestRsi.toFixed(1) : '--'}`,
        padLeft + 4,
        subTop + 10
      );
    } else {
      // MACD Panel
      let maxAbs = 0.5;
      for (let i = start; i < end; i++) {
        const m = indicators.macdLine[i];
        const s = indicators.macdSignal[i];
        const h = indicators.macdHist[i];
        if (m != null) maxAbs = Math.max(maxAbs, Math.abs(m));
        if (s != null) maxAbs = Math.max(maxAbs, Math.abs(s));
        if (h != null) maxAbs = Math.max(maxAbs, Math.abs(h));
      }
      const macdToY = (v: number) => subTop + subHeight / 2 - (v / (maxAbs * 1.15)) * (subHeight / 2);
      const zeroY = Math.round(macdToY(0)) + 0.5;

      ctx.strokeStyle = 'rgba(148,163,184,0.2)';
      ctx.beginPath();
      ctx.moveTo(padLeft, zeroY);
      ctx.lineTo(width - padRight, zeroY);
      ctx.stroke();

      // Histogram bars
      for (let i = start; i < end; i++) {
        const h = indicators.macdHist[i];
        if (h == null) continue;
        const x = idxToX(i);
        const y = macdToY(h);
        ctx.fillStyle = h >= 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(239, 68, 68, 0.55)';
        ctx.fillRect(x - candleWidth / 2, Math.min(y, zeroY), candleWidth, Math.abs(y - zeroY));
      }

      const drawMacdCurve = (arr: Array<number | null>, color: string) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        let on = false;
        for (let i = start; i < end; i++) {
          const val = arr[i];
          if (val == null) continue;
          const x = idxToX(i);
          const y = macdToY(val);
          if (!on) {
            ctx.moveTo(x, y);
            on = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };
      drawMacdCurve(indicators.macdLine, '#38BDF8');
      drawMacdCurve(indicators.macdSignal, '#F59E0B');

      const latestHist = indicators.macdHist[end - 1];
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(
        `MACD (12,26,9): ${latestHist != null ? latestHist.toFixed(2) : '--'}`,
        padLeft + 4,
        subTop + 10
      );
    }
    ctx.restore();

    // 10. Crosshair on Hover
    if (hoverIdx != null && hoverIdx >= start && hoverIdx < end) {
      const cx = Math.round(idxToX(hoverIdx)) + 0.5;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, padTop);
      ctx.lineTo(cx, subTop + subHeight);
      ctx.stroke();

      if (hoverY != null && hoverY >= padTop && hoverY <= padTop + mainHeight) {
        const cy = Math.round(hoverY) + 0.5;
        ctx.beginPath();
        ctx.moveTo(padLeft, cy);
        ctx.lineTo(width - padRight, cy);
        ctx.stroke();

        const hoverPrice = minPrice + ((padTop + mainHeight - hoverY) / mainHeight) * priceRange;
        ctx.fillStyle = '#334155';
        ctx.fillRect(width - padRight + 2, cy - 9, 68, 18);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(hoverPrice.toFixed(2), width - padRight + 6, cy + 3.5);
      }
      ctx.restore();
    }
  }, [
    candles,
    dimensions,
    hoverIdx,
    hoverY,
    indicators,
    levels,
    liveSignal,
    optimalTrades,
    selectedDateKey,
    showBB,
    showEMA,
    showOptimalPins,
    showSR,
    showSignalLines,
    subIndicator,
    timeframe,
    viewEndOffset,
    windowSlice,
  ]);

  const activeCandle = useMemo(() => {
    if (candles.length === 0) return null;
    const idx = hoverIdx != null && candles[hoverIdx] ? hoverIdx : candles.length - 1;
    return {
      candle: candles[idx],
      idx,
      rsi: indicators.rsi14[idx],
      ema9: indicators.ema9[idx],
      ema21: indicators.ema21[idx],
    };
  }, [candles, hoverIdx, indicators]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || candles.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (dragStateRef.current.active) {
      const dx = e.clientX - dragStateRef.current.startX;
      const plotWidth = dimensions.width - 88;
      const candlesPerPx = visibleCount / Math.max(100, plotWidth);
      const deltaCandles = Math.round(dx * candlesPerPx);
      const maxOffset = Math.max(0, candles.length - visibleCount);
      const nextOffset = Math.min(maxOffset, Math.max(0, dragStateRef.current.startOffset + deltaCandles));
      setViewEndOffset(nextOffset);
      return;
    }

    const padLeft = 14;
    const padRight = 74;
    const plotWidth = dimensions.width - padLeft - padRight;
    if (x < padLeft || x > dimensions.width - padRight) {
      setHoverIdx(null);
      setHoverY(null);
      return;
    }

    const { start, end } = windowSlice;
    const count = end - start;
    const rel = (x - padLeft) / plotWidth;
    const idx = Math.min(end - 1, Math.max(start, start + Math.floor(rel * count)));
    setHoverIdx(idx);
    setHoverY(y);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startOffset: viewEndOffset,
    };
  };

  const handleMouseUpOrLeave = () => {
    dragStateRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 12 : -12;
    setVisibleCount((prev) => Math.max(36, Math.min(220, prev + delta)));
  };

  return (
    <div ref={containerRef} className="relative w-full select-none">
      {/* Top Floating OHLCV Inspector & Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2 pb-1 text-xs border-b border-slate-800/70 bg-[#0D131F]">
        {activeCandle ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-slate-300">
            <span className="text-slate-400">
              {getBangkokDateKey(activeCandle.candle.time)} {formatBangkokTime(activeCandle.candle.time)}
            </span>
            <span>
              O <strong className="text-slate-100">{activeCandle.candle.open.toFixed(2)}</strong>
            </span>
            <span>
              H <strong className="text-emerald-400">{activeCandle.candle.high.toFixed(2)}</strong>
            </span>
            <span>
              L <strong className="text-rose-400">{activeCandle.candle.low.toFixed(2)}</strong>
            </span>
            <span>
              C{' '}
              <strong
                className={
                  activeCandle.candle.close >= activeCandle.candle.open
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }
              >
                {activeCandle.candle.close.toFixed(2)}
              </strong>
            </span>
            {showEMA && activeCandle.ema9 != null && activeCandle.ema21 != null && (
              <span className="hidden sm:inline text-slate-400">
                EMA9 <span className="text-amber-400">{activeCandle.ema9.toFixed(1)}</span> · EMA21{' '}
                <span className="text-sky-400">{activeCandle.ema21.toFixed(1)}</span>
              </span>
            )}
          </div>
        ) : (
          <div className="text-slate-500">กำลังโหลดข้อมูลกราฟ...</div>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => Math.max(36, prev - 16))}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
            title="ขยายกราฟ"
            aria-label="ขยายกราฟ"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => Math.min(220, prev + 16))}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
            title="ย่อกราฟ"
            aria-label="ย่อกราฟ"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setVisibleCount(96);
              setViewEndOffset(0);
            }}
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
            title="กลับสู่ล่าสุด"
            aria-label="กลับสู่ล่าสุด"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        style={{ width: `${dimensions.width}px`, height: `${dimensions.height}px` }}
        className="block cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={() => {
          handleMouseUpOrLeave();
          setHoverIdx(null);
          setHoverY(null);
        }}
        onWheel={handleWheel}
      />

      {/* Legend Bar under chart */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px] text-slate-400 border-t border-slate-800/70 bg-[#0B0F17]">
        <div className="flex flex-wrap items-center gap-4">
          {showEMA && (
            <span>
              เส้นค่าเฉลี่ย: <span className="text-amber-400">EMA 9</span> ·{' '}
              <span className="text-sky-400">EMA 21</span> ·{' '}
              <span className="text-violet-400">EMA 50</span>
            </span>
          )}
          {showOptimalPins && (
            <span>
              หมุดทำกำไรสูงสุด: <span className="text-emerald-400 font-semibold">B = จุดซื้อ</span> ·{' '}
              <span className="text-amber-400 font-semibold">S = จุดขาย</span>
            </span>
          )}
        </div>
        <div className="text-slate-500">ลากเมาส์เพื่อเลื่อนดูย้อนหลัง · เลื่อนลูกกลิ้งเพื่อซูม</div>
      </div>
    </div>
  );
};
