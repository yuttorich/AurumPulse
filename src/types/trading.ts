export type Timeframe = '15m' | '1h' | '4h' | '1d';
export type GoldPurity = '96.5' | '99.99';
export type ThaiGoldUnit = 'baht' | 'gram' | 'kg';

export interface Candle {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketResponse {
  symbol: string;
  timeframe: Timeframe;
  source: 'yahoo' | 'binance' | 'simulated';
  usdThb: number;
  updatedAt: number;
  candles: Candle[];
}

export interface IndicatorSeries {
  ema9: Array<number | null>;
  ema21: Array<number | null>;
  ema50: Array<number | null>;
  bbUpper: Array<number | null>;
  bbMiddle: Array<number | null>;
  bbLower: Array<number | null>;
  rsi14: Array<number | null>;
  macdLine: Array<number | null>;
  macdSignal: Array<number | null>;
  macdHist: Array<number | null>;
  atr14: Array<number | null>;
}

export interface SupportResistanceLevel {
  price: number;
  type: 'support' | 'resistance';
  touches: number;
}

export interface OptimalTradePair {
  id: string;
  buyIndex: number; // index in full candles array
  sellIndex: number; // index in full candles array
  buyTime: number;
  sellTime: number;
  buyPrice: number;
  sellPrice: number;
  grossProfitUsd: number;
  netProfitUsd: number;
  profitPercent: number;
  netProfitThbPerBaht: number;
}

export interface DailyOptimalSummary {
  dateKey: string;
  displayDate: string;
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  closePrice: number;
  dayChangePercent: number;
  bestSingleTrade: OptimalTradePair | null;
  multiSwingTrades: OptimalTradePair[];
  maxSingleProfitUsd: number;
  maxMultiProfitUsd: number;
  maxMultiProfitThbPerBaht: number;
  candleCount: number;
}

export type SignalAction = 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL';
export type TrendDirection = 'UP' | 'DOWN' | 'SIDEWAYS';

export interface LiveTradeSignal {
  action: SignalAction;
  actionLabelThai: string;
  trendDirection: TrendDirection;
  trendLabelThai: string;
  currentPrice: number;
  entryPrice: number;
  entryZoneLow: number;
  entryZoneHigh: number;
  takeProfit1: number;
  takeProfit2: number;
  stopLoss: number;
  riskRewardRatio: number;
  rsi: number;
  macdHist: number;
  ema9: number;
  ema21: number;
  ema50: number;
  atr: number;
  reasons: string[];
}

export interface PaperPosition {
  id: string;
  side: 'BUY' | 'SELL';
  entryPrice: number;
  lots: number;
  stopLoss: number;
  takeProfit: number;
  openedAt: number;
  closedAt?: number;
  exitPrice?: number;
  status: 'OPEN' | 'CLOSED';
  pnlUsd?: number;
  note?: string;
}

export type TradeMarketType = 'XAUUSD' | 'THAI_965' | 'THAI_9999';

export interface ActualTradeEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD in Asia/Bangkok
  timeStr: string; // HH:mm
  marketType: TradeMarketType;
  side: 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  unitLabel: string;
  feeThb: number;
  pnlUsd: number;
  pnlThb: number;
  note?: string;
  source?: 'manual' | 'paper';
}

export interface DailyPnLSummaryRow {
  dateKey: string;
  displayDate: string;
  trades: ActualTradeEntry[];
  tradeCount: number;
  winCount: number;
  lossCount: number;
  winRate: number;
  netPnlUsd: number;
  netPnlThb: number;
  cumulativePnlThb: number;
}

