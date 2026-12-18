import {
  Candle,
  DailyOptimalSummary,
  GoldPurity,
  IndicatorSeries,
  LiveTradeSignal,
  OptimalTradePair,
  SignalAction,
  SupportResistanceLevel,
  ThaiGoldUnit,
  TrendDirection,
} from '../types/trading';

const TROY_OZ_GRAMS = 31.1034768;
const BAHT_GOLD_GRAMS = 15.244;

// 1 Baht weight of 96.5% Thai gold = 15.244g * 0.965 / 31.1034768g = 0.472952 troy oz pure gold
export const THAI_BAHT_GOLD_OZ_FACTOR = 0.472952;

export function getGoldOzFactor(purity: GoldPurity, unit: ThaiGoldUnit): number {
  const purityRatio = purity === '99.99' ? 0.9999 : 0.965;
  const grams = unit === 'baht' ? BAHT_GOLD_GRAMS : unit === 'kg' ? 1000 : 1;
  return (grams * purityRatio) / TROY_OZ_GRAMS;
}

export function getThaiUnitLabel(unit: ThaiGoldUnit): string {
  if (unit === 'baht') return 'บาททอง';
  if (unit === 'kg') return 'กก.';
  return 'กรัม';
}

export function convertXauToThaiGold(
  xauUsd: number,
  usdThb: number,
  purity: GoldPurity = '96.5',
  unit: ThaiGoldUnit = 'baht'
): number {
  return Math.round(xauUsd * usdThb * getGoldOzFactor(purity, unit));
}

export function convertUsdDiffToThaiGold(
  diffUsd: number,
  usdThb: number,
  purity: GoldPurity = '96.5',
  unit: ThaiGoldUnit = 'baht'
): number {
  return Math.round(diffUsd * usdThb * getGoldOzFactor(purity, unit));
}

export function convertXauToThaiBahtGold(xauUsd: number, usdThb: number): number {
  return convertXauToThaiGold(xauUsd, usdThb, '96.5', 'baht');
}

export function convertUsdDiffToThaiBahtGold(diffUsd: number, usdThb: number): number {
  return convertUsdDiffToThaiGold(diffUsd, usdThb, '96.5', 'baht');
}

export function computeEMA(values: number[], period: number): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let ema = sum / period;
  result[period - 1] = Number(ema.toFixed(2));

  const k = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    result[i] = Number(ema.toFixed(2));
  }
  return result;
}

export function computeBollingerBands(
  values: number[],
  period = 20,
  mult = 2
): {
  upper: Array<number | null>;
  middle: Array<number | null>;
  lower: Array<number | null>;
} {
  const upper: Array<number | null> = new Array(values.length).fill(null);
  const middle: Array<number | null> = new Array(values.length).fill(null);
  const lower: Array<number | null> = new Array(values.length).fill(null);

  for (let i = period - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += values[j];
    }
    const mean = sum / period;
    let sqDiffSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = values[j] - mean;
      sqDiffSum += diff * diff;
    }
    const std = Math.sqrt(sqDiffSum / period);
    middle[i] = Number(mean.toFixed(2));
    upper[i] = Number((mean + mult * std).toFixed(2));
    lower[i] = Number((mean - mult * std).toFixed(2));
  }

  return { upper, middle, lower };
}

export function computeRSI(values: number[], period = 14): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const firstRs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  result[period] = Number((100 - 100 / (1 + firstRs)).toFixed(2));

  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = Number((100 - 100 / (1 + rs)).toFixed(2));
    }
  }
  return result;
}

export function computeMACD(
  values: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): {
  macdLine: Array<number | null>;
  signalLine: Array<number | null>;
  histogram: Array<number | null>;
} {
  const emaFast = computeEMA(values, fast);
  const emaSlow = computeEMA(values, slow);
  const macdLine: Array<number | null> = values.map((_, i) => {
    const f = emaFast[i];
    const s = emaSlow[i];
    return f != null && s != null ? Number((f - s).toFixed(2)) : null;
  });

  const validMacd: number[] = [];
  const validIndices: number[] = [];
  macdLine.forEach((v, idx) => {
    if (v != null) {
      validMacd.push(v);
      validIndices.push(idx);
    }
  });

  const emaSignal = computeEMA(validMacd, signalPeriod);
  const signalLine: Array<number | null> = new Array(values.length).fill(null);
  const histogram: Array<number | null> = new Array(values.length).fill(null);

  validIndices.forEach((origIdx, k) => {
    const sig = emaSignal[k];
    const macdVal = macdLine[origIdx];
    if (sig != null && macdVal != null) {
      signalLine[origIdx] = Number(sig.toFixed(2));
      histogram[origIdx] = Number((macdVal - sig).toFixed(2));
    }
  });

  return { macdLine, signalLine, histogram };
}

export function computeATR(candles: Candle[], period = 14): Array<number | null> {
  const result: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length <= period) return result;

  const trs: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose)
    );
    trs.push(tr);
  }

  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  result[period - 1] = Number(atr.toFixed(2));

  for (let i = period; i < candles.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    result[i] = Number(atr.toFixed(2));
  }
  return result;
}

export function computeAllIndicators(candles: Candle[]): IndicatorSeries {
  const closes = candles.map((c) => c.close);
  const bb = computeBollingerBands(closes, 20, 2);
  const macd = computeMACD(closes, 12, 26, 9);

  return {
    ema9: computeEMA(closes, 9),
    ema21: computeEMA(closes, 21),
    ema50: computeEMA(closes, 50),
    bbUpper: bb.upper,
    bbMiddle: bb.middle,
    bbLower: bb.lower,
    rsi14: computeRSI(closes, 14),
    macdLine: macd.macdLine,
    macdSignal: macd.signalLine,
    macdHist: macd.histogram,
    atr14: computeATR(candles, 14),
  };
}

export function detectSupportResistance(
  candles: Candle[],
  lookback = 140
): SupportResistanceLevel[] {
  if (candles.length < 15) return [];
  const slice = candles.slice(-lookback);
  const currentPrice = slice[slice.length - 1].close;

  const pivots: Array<{ price: number; kind: 'high' | 'low' }> = [];
  for (let i = 3; i < slice.length - 3; i++) {
    const h = slice[i].high;
    const l = slice[i].low;
    const isSwingHigh =
      h >= slice[i - 1].high &&
      h >= slice[i - 2].high &&
      h >= slice[i + 1].high &&
      h >= slice[i + 2].high;
    const isSwingLow =
      l <= slice[i - 1].low &&
      l <= slice[i - 2].low &&
      l <= slice[i + 1].low &&
      l <= slice[i + 2].low;

    if (isSwingHigh) pivots.push({ price: h, kind: 'high' });
    if (isSwingLow) pivots.push({ price: l, kind: 'low' });
  }

  // Cluster nearby levels within ~0.22% of price
  const tolerance = currentPrice * 0.0022;
  const clusters: Array<{ prices: number[]; touches: number }> = [];

  for (const p of pivots) {
    const match = clusters.find(
      (c) => Math.abs(c.prices.reduce((a, b) => a + b, 0) / c.prices.length - p.price) <= tolerance
    );
    if (match) {
      match.prices.push(p.price);
      match.touches += 1;
    } else {
      clusters.push({ prices: [p.price], touches: 1 });
    }
  }

  const levels: SupportResistanceLevel[] = clusters
    .map((c) => {
      const avg = Number((c.prices.reduce((a, b) => a + b, 0) / c.prices.length).toFixed(2));
      return {
        price: avg,
        type: avg >= currentPrice ? ('resistance' as const) : ('support' as const),
        touches: c.touches,
      };
    })
    .sort((a, b) => b.touches - a.touches);

  // Pick top 2 supports and top 2 resistances
  const supports = levels.filter((l) => l.type === 'support').slice(0, 2);
  const resistances = levels.filter((l) => l.type === 'resistance').slice(0, 2);
  return [...resistances, ...supports];
}

/**
 * Formats unix seconds to YYYY-MM-DD in Asia/Bangkok timezone
 */
export function getBangkokDateKey(unixSeconds: number): string {
  const dt = new Date(unixSeconds * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function formatThaiDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(dt);
}

export function formatBangkokTime(unixSeconds: number): string {
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(unixSeconds * 1000));
}

/**
 * Computes both:
 * 1) Best Single Buy->Sell trade in the day (maximum 1-round profit)
 * 2) Optimal Multi-Swing non-overlapping Buy->Sell trades in the day (DP with transaction cost + minimum meaningful swing)
 */
export function computeDailyMaxProfitBreakdown(
  candles: Candle[],
  spreadUsd = 0.35,
  usdThb = 34.45,
  minSwingFilterUsd = 1.5
): DailyOptimalSummary[] {
  if (candles.length === 0) return [];

  // Group candle global indices by Bangkok calendar date
  const dayGroups = new Map<string, number[]>();
  candles.forEach((c, idx) => {
    const key = getBangkokDateKey(c.time);
    const arr = dayGroups.get(key);
    if (arr) arr.push(idx);
    else dayGroups.set(key, [idx]);
  });

  const summaries: DailyOptimalSummary[] = [];

  for (const [dateKey, indices] of dayGroups.entries()) {
    if (indices.length < 2) continue;

    const first = candles[indices[0]];
    const last = candles[indices[indices.length - 1]];
    let highPrice = -Infinity;
    let lowPrice = Infinity;
    for (const idx of indices) {
      if (candles[idx].high > highPrice) highPrice = candles[idx].high;
      if (candles[idx].low < lowPrice) lowPrice = candles[idx].low;
    }

    // 1. Best Single Trade (O(N) buy-low sell-high chronologically)
    let minIdx = indices[0];
    let bestSingleProfit = -Infinity;
    let bestSingleBuyIdx = indices[0];
    let bestSingleSellIdx = indices[0];

    for (let k = 1; k < indices.length; k++) {
      const currIdx = indices[k];
      const potentialProfit = candles[currIdx].close - candles[minIdx].close - spreadUsd;
      if (potentialProfit > bestSingleProfit) {
        bestSingleProfit = potentialProfit;
        bestSingleBuyIdx = minIdx;
        bestSingleSellIdx = currIdx;
      }
      if (candles[currIdx].close < candles[minIdx].close) {
        minIdx = currIdx;
      }
    }

    let bestSingleTrade: OptimalTradePair | null = null;
    if (bestSingleProfit > 0) {
      const bp = candles[bestSingleBuyIdx].close;
      const sp = candles[bestSingleSellIdx].close;
      const gross = Number((sp - bp).toFixed(2));
      const net = Number((gross - spreadUsd).toFixed(2));
      bestSingleTrade = {
        id: `${dateKey}-single`,
        buyIndex: bestSingleBuyIdx,
        sellIndex: bestSingleSellIdx,
        buyTime: candles[bestSingleBuyIdx].time,
        sellTime: candles[bestSingleSellIdx].time,
        buyPrice: bp,
        sellPrice: sp,
        grossProfitUsd: gross,
        netProfitUsd: net,
        profitPercent: Number(((net / bp) * 100).toFixed(2)),
        netProfitThbPerBaht: convertUsdDiffToThaiBahtGold(net, usdThb),
      };
    }

    // 2. Optimal Multi-Swing Trades (Dynamic Programming with effective filter fee)
    const effectiveFee = spreadUsd + minSwingFilterUsd;
    const n = indices.length;
    const cash: number[] = new Array(n).fill(0);
    const hold: number[] = new Array(n).fill(0);
    const holdBuyLocalIdx: number[] = new Array(n).fill(0);
    const cashPrevAction: Array<'keep' | { sellAtLocal: number; buyAtLocal: number }> = new Array(
      n
    ).fill('keep');

    cash[0] = 0;
    hold[0] = -candles[indices[0]].close;
    holdBuyLocalIdx[0] = 0;

    for (let i = 1; i < n; i++) {
      const price = candles[indices[i]].close;

      // Transition for cash[i]: either keep previous cash, or sell position held at i-1
      const sellValue = hold[i - 1] + price - effectiveFee;
      if (sellValue > cash[i - 1]) {
        cash[i] = sellValue;
        cashPrevAction[i] = {
          buyAtLocal: holdBuyLocalIdx[i - 1],
          sellAtLocal: i,
        };
      } else {
        cash[i] = cash[i - 1];
        cashPrevAction[i] = 'keep';
      }

      // Transition for hold[i]: either keep holding, or buy at i from cash[i-1]
      const buyValue = cash[i - 1] - price;
      if (buyValue > hold[i - 1]) {
        hold[i] = buyValue;
        holdBuyLocalIdx[i] = i;
      } else {
        hold[i] = hold[i - 1];
        holdBuyLocalIdx[i] = holdBuyLocalIdx[i - 1];
      }
    }

    // Backtrack reconstructed trades
    const multiSwingTrades: OptimalTradePair[] = [];
    let cursor = n - 1;
    while (cursor > 0) {
      const action = cashPrevAction[cursor];
      if (action === 'keep') {
        cursor -= 1;
      } else {
        const gBuyIdx = indices[action.buyAtLocal];
        const gSellIdx = indices[action.sellAtLocal];
        const bp = candles[gBuyIdx].close;
        const sp = candles[gSellIdx].close;
        const gross = Number((sp - bp).toFixed(2));
        const net = Number((gross - spreadUsd).toFixed(2));
        if (net > 0) {
          multiSwingTrades.push({
            id: `${dateKey}-swing-${gBuyIdx}-${gSellIdx}`,
            buyIndex: gBuyIdx,
            sellIndex: gSellIdx,
            buyTime: candles[gBuyIdx].time,
            sellTime: candles[gSellIdx].time,
            buyPrice: bp,
            sellPrice: sp,
            grossProfitUsd: gross,
            netProfitUsd: net,
            profitPercent: Number(((net / bp) * 100).toFixed(2)),
            netProfitThbPerBaht: convertUsdDiffToThaiBahtGold(net, usdThb),
          });
        }
        cursor = action.buyAtLocal - 1;
      }
    }
    multiSwingTrades.reverse();

    const maxMultiProfitUsd = Number(
      multiSwingTrades.reduce((sum, t) => sum + t.netProfitUsd, 0).toFixed(2)
    );
    const maxSingleProfitUsd = bestSingleTrade ? bestSingleTrade.netProfitUsd : 0;

    summaries.push({
      dateKey,
      displayDate: formatThaiDate(dateKey),
      openPrice: first.open,
      highPrice: Number(highPrice.toFixed(2)),
      lowPrice: Number(lowPrice.toFixed(2)),
      closePrice: last.close,
      dayChangePercent: Number((((last.close - first.open) / first.open) * 100).toFixed(2)),
      bestSingleTrade,
      multiSwingTrades,
      maxSingleProfitUsd,
      maxMultiProfitUsd,
      maxMultiProfitThbPerBaht: convertUsdDiffToThaiBahtGold(maxMultiProfitUsd, usdThb),
      candleCount: indices.length,
    });
  }

  // Sort newest day first
  return summaries.reverse();
}

/**
 * Evaluates live chart confluence (EMA + RSI + MACD + Bollinger + Support/Resistance)
 * to produce actionable Buy/Sell Entry Zone, Take Profit 1 & 2, Stop Loss, and Risk:Reward.
 */
export function computeLiveTradeSignal(
  candles: Candle[],
  indicators: IndicatorSeries,
  levels: SupportResistanceLevel[]
): LiveTradeSignal | null {
  if (candles.length < 30) return null;
  const lastIdx = candles.length - 1;
  const currentPrice = candles[lastIdx].close;
  const ema9 = indicators.ema9[lastIdx] ?? currentPrice;
  const ema21 = indicators.ema21[lastIdx] ?? currentPrice;
  const ema50 = indicators.ema50[lastIdx] ?? currentPrice;
  const rsi = indicators.rsi14[lastIdx] ?? 50;
  const macdHist = indicators.macdHist[lastIdx] ?? 0;
  const prevMacdHist = indicators.macdHist[lastIdx - 1] ?? 0;
  const atr = indicators.atr14[lastIdx] ?? Math.max(4.5, currentPrice * 0.0025);
  const bbLower = indicators.bbLower[lastIdx] ?? currentPrice - atr;
  const bbUpper = indicators.bbUpper[lastIdx] ?? currentPrice + atr;

  let score = 0;
  const reasons: string[] = [];

  // 1. EMA Trend Alignment
  if (ema9 > ema21 && currentPrice > ema21) {
    score += 2;
    reasons.push(`เส้น EMA 9 (${ema9.toFixed(1)}) ตัดขึ้นเหนือ EMA 21 (${ema21.toFixed(1)}) สะท้อนแรงซื้อระยะสั้น`);
  } else if (ema9 < ema21 && currentPrice < ema21) {
    score -= 2;
    reasons.push(`เส้น EMA 9 (${ema9.toFixed(1)}) อยู่ต่ำกว่า EMA 21 (${ema21.toFixed(1)}) แรงขายระยะสั้นกดดัน`);
  } else {
    reasons.push(`ราคาเคลื่อนไหวใกล้เส้น EMA 21 (${ema21.toFixed(1)}) รอการเลือกทิศทางชัดเจน`);
  }

  if (currentPrice > ema50) {
    score += 1;
    reasons.push(`ราคาทรงตัวเหนือแนวโน้มหลัก EMA 50 ($${ema50.toFixed(1)})`);
  } else {
    score -= 1;
    reasons.push(`ราคาอยู่ต่ำกว่าแนวโน้มหลัก EMA 50 ($${ema50.toFixed(1)})`);
  }

  // 2. RSI Momentum & Oversold/Overbought
  if (rsi <= 35) {
    score += 2;
    reasons.push(`RSI อยู่ที่ ${rsi.toFixed(1)} เข้าเขตขายมากเกินไป (Oversold) มีโอกาสดีดตัวขึ้น`);
  } else if (rsi >= 68) {
    score -= 2;
    reasons.push(`RSI อยู่ที่ ${rsi.toFixed(1)} เข้าเขตซื้อมากเกินไป (Overbought) เสี่ยงต่อการย่อตัว`);
  } else if (rsi > 52) {
    score += 1;
    reasons.push(`RSI อยู่ที่ ${rsi.toFixed(1)} โมเมนตัมฝั่งขาขึ้นแข็งแกร่ง`);
  } else if (rsi < 48) {
    score -= 1;
    reasons.push(`RSI อยู่ที่ ${rsi.toFixed(1)} โมเมนตัมอ่อนแรงลง`);
  }

  // 3. MACD Histogram Momentum
  if (macdHist > 0 && macdHist > prevMacdHist) {
    score += 1;
    reasons.push(`MACD Histogram ขยายตัวฝั่งบวก (+${macdHist.toFixed(2)}) ยืนยันโมเมนตัมขึ้น`);
  } else if (macdHist < 0 && macdHist < prevMacdHist) {
    score -= 1;
    reasons.push(`MACD Histogram ขยายตัวฝั่งลบ (${macdHist.toFixed(2)}) แรงส่งขาลงเพิ่มขึ้น`);
  }

  // 4. Bollinger & Support/Resistance proximity
  const nearestSupport = levels
    .filter((l) => l.type === 'support')
    .sort((a, b) => b.price - a.price)[0];
  const nearestResistance = levels
    .filter((l) => l.type === 'resistance')
    .sort((a, b) => a.price - b.price)[0];

  if (currentPrice <= bbLower * 1.0015 || (nearestSupport && Math.abs(currentPrice - nearestSupport.price) <= atr * 0.7)) {
    score += 1;
    reasons.push(`ราคาลงมาทดสอบโซนแนวรับสำคัญใกล้ $${(nearestSupport?.price ?? bbLower).toFixed(2)}`);
  }
  if (currentPrice >= bbUpper * 0.9985 || (nearestResistance && Math.abs(currentPrice - nearestResistance.price) <= atr * 0.7)) {
    score -= 1;
    reasons.push(`ราคาเข้าใกล้โซนแนวต้านสำคัญบริเวณ $${(nearestResistance?.price ?? bbUpper).toFixed(2)}`);
  }

  let action: SignalAction = 'NEUTRAL';
  let actionLabelThai = 'รอดูจังหวะ (Wait)';
  if (score >= 4) {
    action = 'STRONG_BUY';
    actionLabelThai = 'สัญญาณเข้าซื้อแข็งแกร่ง (Strong Buy)';
  } else if (score >= 2) {
    action = 'BUY';
    actionLabelThai = 'แนะนำเข้าซื้อ (Buy Setup)';
  } else if (score <= -4) {
    action = 'STRONG_SELL';
    actionLabelThai = 'สัญญาณขายทำกำไร/Short (Strong Sell)';
  } else if (score <= -2) {
    action = 'SELL';
    actionLabelThai = 'แนะนำขาย / Short (Sell Setup)';
  }

  let trendDirection: TrendDirection = 'SIDEWAYS';
  let trendLabelThai = 'พักตัว / แกว่งออกข้าง (Sideways)';
  if (ema9 > ema21 && ema21 > ema50 * 0.999) {
    trendDirection = 'UP';
    trendLabelThai = 'แนวโน้มขาขึ้น (Bullish)';
  } else if (ema9 < ema21 && ema21 < ema50 * 1.001) {
    trendDirection = 'DOWN';
    trendLabelThai = 'แนวโน้มขาลง (Bearish)';
  }

  const isBearishSetup = action === 'SELL' || action === 'STRONG_SELL';
  const entryPrice = Number(currentPrice.toFixed(2));
  const entryZoneLow = Number((currentPrice - atr * 0.35).toFixed(2));
  const entryZoneHigh = Number((currentPrice + atr * 0.35).toFixed(2));

  let stopLoss: number;
  let takeProfit1: number;
  let takeProfit2: number;

  if (!isBearishSetup) {
    const slAnchor = nearestSupport ? Math.min(currentPrice - atr * 1.1, nearestSupport.price - atr * 0.4) : currentPrice - atr * 1.3;
    stopLoss = Number(Math.max(currentPrice - atr * 2.2, slAnchor).toFixed(2));
    const risk = Math.max(2, currentPrice - stopLoss);
    takeProfit1 = Number((currentPrice + risk * 1.6).toFixed(2));
    takeProfit2 = Number((currentPrice + risk * 2.6).toFixed(2));
  } else {
    const slAnchor = nearestResistance ? Math.max(currentPrice + atr * 1.1, nearestResistance.price + atr * 0.4) : currentPrice + atr * 1.3;
    stopLoss = Number(Math.min(currentPrice + atr * 2.2, slAnchor).toFixed(2));
    const risk = Math.max(2, stopLoss - currentPrice);
    takeProfit1 = Number((currentPrice - risk * 1.6).toFixed(2));
    takeProfit2 = Number((currentPrice - risk * 2.6).toFixed(2));
  }

  const riskDist = Math.abs(entryPrice - stopLoss);
  const rewardDist = Math.abs(takeProfit2 - entryPrice);
  const riskRewardRatio = riskDist > 0 ? Number((rewardDist / riskDist).toFixed(2)) : 2.0;

  return {
    action,
    actionLabelThai,
    trendDirection,
    trendLabelThai,
    currentPrice,
    entryPrice,
    entryZoneLow,
    entryZoneHigh,
    takeProfit1,
    takeProfit2,
    stopLoss,
    riskRewardRatio,
    rsi: Number(rsi.toFixed(1)),
    macdHist: Number(macdHist.toFixed(2)),
    ema9: Number(ema9.toFixed(2)),
    ema21: Number(ema21.toFixed(2)),
    ema50: Number(ema50.toFixed(2)),
    atr: Number(atr.toFixed(2)),
    reasons: reasons.slice(0, 4),
  };
}
