import React from 'react';
import { Eye, TrendingUp } from 'lucide-react';
import { DailyOptimalSummary, GoldPurity, ThaiGoldUnit } from '../types/trading';
import {
  convertUsdDiffToThaiGold,
  formatBangkokTime,
  getThaiUnitLabel,
} from '../lib/goldAnalysis';

interface DailyOptimalTableProps {
  summaries: DailyOptimalSummary[];
  mode: 'multi' | 'single';
  onModeChange: (mode: 'multi' | 'single') => void;
  selectedDateKey: string | null;
  onSelectDate: (dateKey: string | null) => void;
  spreadUsd: number;
  usdThb: number;
  goldPurity: GoldPurity;
  goldUnit: ThaiGoldUnit;
}

export const DailyOptimalTable: React.FC<DailyOptimalTableProps> = ({
  summaries,
  mode,
  onModeChange,
  selectedDateKey,
  onSelectDate,
  spreadUsd,
  usdThb,
  goldPurity,
  goldUnit,
}) => {
  const selectedDay = summaries.find((d) => d.dateKey === selectedDateKey) ?? summaries[0] ?? null;
  const unitLabel = getThaiUnitLabel(goldUnit);

  return (
    <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            จุดเข้าซื้อและจุดขายที่ทำกำไรสูงสุดในแต่ละวัน
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            คำนวณจุดเข้าซื้อ-ขายที่ให้ผลตอบแทนสุทธิสูงสุดรายวัน (หักค่า Spread ${spreadUsd.toFixed(2)}/oz แล้ว)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => onModeChange('multi')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'multi'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            หลายรอบสูงสุด (Multi-Swing)
          </button>
          <button
            type="button"
            onClick={() => onModeChange('single')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'single'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            รอบเดียวใหญ่สุด (Best 1-Trade)
          </button>
        </div>
      </div>

      {/* Selected Day Detailed Swing Breakdown */}
      {selectedDay && (
        <div className="px-5 py-3 bg-[#0D131F] border-b border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-xs">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              <span className="font-semibold text-slate-100">
                รายละเอียดรอบเทรดสูงสุดวันที่ {selectedDay.displayDate}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400 font-mono-num">
                กำไรรวม{' '}
                <strong className="text-emerald-400">
                  +$
                  {(mode === 'multi'
                    ? selectedDay.maxMultiProfitUsd
                    : selectedDay.maxSingleProfitUsd
                  ).toFixed(2)}
                  /oz
                </strong>
              </span>
            </div>
            {selectedDateKey && (
              <button
                type="button"
                onClick={() => onSelectDate(null)}
                className="text-xs text-amber-400 hover:text-amber-300 transition-colors"
              >
                แสดงหมุดทุกวันบนกราฟ
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(mode === 'multi'
              ? selectedDay.multiSwingTrades
              : selectedDay.bestSingleTrade
                ? [selectedDay.bestSingleTrade]
                : []
            ).map((trade, index) => (
              <div
                key={trade.id}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#111827] border border-slate-800/90 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-slate-400 font-mono-num">
                    รอบที่ {index + 1} · {formatBangkokTime(trade.buyTime)} →{' '}
                    {formatBangkokTime(trade.sellTime)}
                  </div>
                  <div className="text-slate-200 font-mono-num mt-0.5">
                    ซื้อ <span className="text-emerald-400">${trade.buyPrice.toFixed(2)}</span> · ขาย{' '}
                    <span className="text-amber-400">${trade.sellPrice.toFixed(2)}</span>
                  </div>
                </div>
                <div className="text-right font-mono-num shrink-0">
                  <div className="font-semibold text-emerald-400">
                    +${trade.netProfitUsd.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    +{convertUsdDiffToThaiGold(trade.netProfitUsd, usdThb, goldPurity, goldUnit).toLocaleString()} บ./{unitLabel}
                  </div>
                </div>
              </div>
            ))}
            {mode === 'multi' && selectedDay.multiSwingTrades.length === 0 && (
              <div className="text-xs text-slate-500 py-1">
                ยังไม่มีรอบแกว่งตัวที่เกินต้นทุนค่า Spread ในกรอบเวลานี้
              </div>
            )}
          </div>
        </div>
      )}

      {/* Daily Summary Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 bg-[#0D131F]">
              <th className="py-2.5 px-4 font-medium">วันที่</th>
              <th className="py-2.5 px-4 font-medium text-right">กรอบราคา (Low–High)</th>
              <th className="py-2.5 px-4 font-medium">จุดเข้าซื้อดีที่สุด</th>
              <th className="py-2.5 px-4 font-medium">จุดขายดีที่สุด</th>
              <th className="py-2.5 px-4 font-medium text-right">จำนวนรอบ</th>
              <th className="py-2.5 px-4 font-medium text-right">กำไรสูงสุด ($/oz)</th>
              <th className="py-2.5 px-4 font-medium text-right">
                กำไรทอง {goldPurity}% (บ./{unitLabel})
              </th>
              <th className="py-2.5 px-4 font-medium text-right">ดูบนกราฟ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {summaries.map((day) => {
              const trades =
                mode === 'multi'
                  ? day.multiSwingTrades
                  : day.bestSingleTrade
                    ? [day.bestSingleTrade]
                    : [];
              const profitUsd =
                mode === 'multi' ? day.maxMultiProfitUsd : day.maxSingleProfitUsd;
              const profitThb = convertUsdDiffToThaiGold(
                profitUsd,
                usdThb,
                goldPurity,
                goldUnit
              );
              const firstBuy = trades[0];
              const bestSell = trades[trades.length - 1];
              const isSelected = selectedDateKey === day.dateKey;

              return (
                <tr
                  key={day.dateKey}
                  className={`h-11 transition-colors ${
                    isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <td className="px-4 font-medium text-slate-100 whitespace-nowrap">
                    {day.displayDate}
                  </td>
                  <td className="px-4 text-right font-mono-num text-slate-300 whitespace-nowrap">
                    ${day.lowPrice.toFixed(1)} – ${day.highPrice.toFixed(1)}
                  </td>
                  <td className="px-4 font-mono-num whitespace-nowrap">
                    {firstBuy ? (
                      <span className="text-emerald-400">
                        ${firstBuy.buyPrice.toFixed(2)}{' '}
                        <span className="text-slate-500">({formatBangkokTime(firstBuy.buyTime)})</span>
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 font-mono-num whitespace-nowrap">
                    {bestSell ? (
                      <span className="text-amber-400">
                        ${bestSell.sellPrice.toFixed(2)}{' '}
                        <span className="text-slate-500">({formatBangkokTime(bestSell.sellTime)})</span>
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 text-right font-mono-num text-slate-300">
                    {trades.length} รอบ
                  </td>
                  <td className="px-4 text-right font-mono-num font-semibold text-emerald-400 whitespace-nowrap">
                    +${profitUsd.toFixed(2)}
                  </td>
                  <td className="px-4 text-right font-mono-num text-slate-200 whitespace-nowrap">
                    +{profitThb.toLocaleString()} บ.
                  </td>
                  <td className="px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectDate(isSelected ? null : day.dateKey)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {isSelected ? 'กำลังโฟกัส' : 'โฟกัสกราฟ'}
                    </button>
                  </td>
                </tr>
              );
            })}
            {summaries.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  ไม่พบข้อมูลรายวันสำหรับกรอบเวลานี้
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
