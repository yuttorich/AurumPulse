import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, ShieldAlert, Target } from 'lucide-react';
import { GoldPurity, LiveTradeSignal, ThaiGoldUnit } from '../types/trading';
import {
  convertXauToThaiGold,
  getGoldOzFactor,
  getThaiUnitLabel,
} from '../lib/goldAnalysis';

interface TradeSignalPanelProps {
  signal: LiveTradeSignal | null;
  usdThb: number;
  currentPrice: number;
  goldPurity: GoldPurity;
  goldUnit: ThaiGoldUnit;
  onExecutePaperOrder: (params: {
    side: 'BUY' | 'SELL';
    lots: number;
    stopLoss: number;
    takeProfit: number;
    note: string;
  }) => void;
}

export const TradeSignalPanel: React.FC<TradeSignalPanelProps> = ({
  signal,
  usdThb,
  currentPrice,
  goldPurity,
  goldUnit,
  onExecutePaperOrder,
}) => {
  const [lots, setLots] = useState<number>(0.1);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  if (!signal) {
    return (
      <div className="p-5 bg-[#111827] border border-slate-800 rounded-xl text-sm text-slate-400">
        กำลังคำนวณสัญญาณวิเคราะห์ทางเทคนิค...
      </div>
    );
  }

  const isBuy = signal.action === 'BUY' || signal.action === 'STRONG_BUY';
  const isSell = signal.action === 'SELL' || signal.action === 'STRONG_SELL';

  const statusTone = isBuy
    ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
    : isSell
      ? 'text-rose-400 border-rose-500/30 bg-rose-500/10'
      : 'text-amber-300 border-amber-500/30 bg-amber-500/10';

  const handleOrder = (side: 'BUY' | 'SELL') => {
    const sl =
      side === 'BUY'
        ? Number((currentPrice - signal.atr * 1.3).toFixed(2))
        : Number((currentPrice + signal.atr * 1.3).toFixed(2));
    const tp =
      side === 'BUY'
        ? Number((currentPrice + signal.atr * 2.2).toFixed(2))
        : Number((currentPrice - signal.atr * 2.2).toFixed(2));

    onExecutePaperOrder({
      side,
      lots,
      stopLoss: sl,
      takeProfit: tp,
      note: `เปิดตามสัญญาณ ${signal.actionLabelThai}`,
    });
    setOrderNotice(
      `เปิดออเดอร์ ${side === 'BUY' ? 'ซื้อ (Buy)' : 'ขาย (Sell)'} ${lots} Lot ที่ $${currentPrice.toFixed(2)} สำเร็จ`
    );
    setTimeout(() => setOrderNotice(null), 3500);
  };

  // 1 Lot = 100 oz; convert to selected purity & unit
  const unitFactor = getGoldOzFactor(goldPurity, goldUnit);
  const equivalentGoldQty = Number(((lots * 100) / unitFactor).toFixed(goldUnit === 'kg' ? 2 : 1));
  const unitLabel = getThaiUnitLabel(goldUnit);

  return (
    <aside className="bg-[#111827] border border-slate-800 rounded-xl flex flex-col divide-y divide-slate-800/80">
      {/* Signal Header */}
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-slate-400">สัญญาณวิเคราะห์เทคนิค</span>
          <span className="text-xs text-slate-400 tabular-nums">
            R:R <strong className="text-slate-100">1 : {signal.riskRewardRatio}</strong>
          </span>
        </div>

        <div className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border ${statusTone}`}>
          {isBuy ? (
            <ArrowUpRight className="w-5 h-5 shrink-0" />
          ) : isSell ? (
            <ArrowDownRight className="w-5 h-5 shrink-0" />
          ) : (
            <Minus className="w-5 h-5 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{signal.actionLabelThai}</div>
            <div className="text-xs opacity-85 truncate">{signal.trendLabelThai}</div>
          </div>
        </div>
      </div>

      {/* Key Trade Price Levels */}
      <div className="p-4 space-y-2.5 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">โซนเข้าแนะนำ (Entry)</span>
          <div className="text-right font-mono-num">
            <div className="font-semibold text-slate-100">
              ${signal.entryZoneLow.toFixed(2)} – ${signal.entryZoneHigh.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-400">
              {goldPurity}% ≈ {convertXauToThaiGold(signal.entryPrice, usdThb, goldPurity, goldUnit).toLocaleString()} บ./{unitLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            เป้าหมายทำกำไร (TP1 / TP2)
          </span>
          <div className="text-right font-mono-num">
            <div className="font-semibold text-emerald-400">
              ${signal.takeProfit1.toFixed(2)} / ${signal.takeProfit2.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-400">
              TP1 ≈ {convertXauToThaiGold(signal.takeProfit1, usdThb, goldPurity, goldUnit).toLocaleString()} บ.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            จุดตัดขาดทุน (Stop Loss)
          </span>
          <div className="text-right font-mono-num">
            <div className="font-semibold text-rose-400">${signal.stopLoss.toFixed(2)}</div>
            <div className="text-[11px] text-slate-400">
              ATR(14): ±${signal.atr.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Indicator Snapshot */}
      <div className="grid grid-cols-3 divide-x divide-slate-800/80 text-center py-3 px-2">
        <div>
          <div className="text-[11px] text-slate-400">RSI (14)</div>
          <div
            className={`text-sm font-semibold font-mono-num mt-0.5 ${
              signal.rsi >= 70
                ? 'text-rose-400'
                : signal.rsi <= 30
                  ? 'text-emerald-400'
                  : 'text-slate-100'
            }`}
          >
            {signal.rsi.toFixed(1)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">MACD Hist</div>
          <div
            className={`text-sm font-semibold font-mono-num mt-0.5 ${
              signal.macdHist >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {signal.macdHist >= 0 ? `+${signal.macdHist.toFixed(2)}` : signal.macdHist.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">EMA 9 / 21</div>
          <div className="text-xs font-semibold font-mono-num text-slate-200 mt-1">
            {signal.ema9.toFixed(0)} / {signal.ema21.toFixed(0)}
          </div>
        </div>
      </div>

      {/* Technical Reasons */}
      <div className="p-4">
        <div className="text-xs font-medium text-slate-400 mb-2">เหตุผลทางเทคนิค</div>
        <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
          {signal.reasons.map((reason, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="text-amber-400 mt-0.5">•</span>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Quick Paper Order Ticket */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">เปิดออเดอร์จำลอง (Paper Trade)</span>
          <span className="text-[11px] text-slate-400 font-mono-num">
            ≈ {equivalentGoldQty.toLocaleString()} {unitLabel} ({goldPurity}%)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {[0.01, 0.05, 0.1, 0.5, 1.0].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setLots(preset)}
              className={`flex-1 py-1.5 text-xs font-mono-num rounded-md border transition-colors whitespace-nowrap ${
                lots === preset
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 font-semibold'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleOrder('BUY')}
            className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            ซื้อ Buy ({lots} Lot)
          </button>
          <button
            type="button"
            onClick={() => handleOrder('SELL')}
            className="py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            ขาย Sell ({lots} Lot)
          </button>
        </div>

        {orderNotice && (
          <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
            {orderNotice}
          </div>
        )}
      </div>
    </aside>
  );
};
