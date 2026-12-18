import React, { useMemo } from 'react';
import { Trash2, XCircle } from 'lucide-react';
import { PaperPosition } from '../types/trading';
import { formatBangkokTime, formatThaiDate, getBangkokDateKey } from '../lib/goldAnalysis';

interface PaperTradingViewProps {
  positions: PaperPosition[];
  currentPrice: number;
  usdThb: number;
  onClosePosition: (id: string) => void;
  onResetPortfolio: () => void;
}

export const PaperTradingView: React.FC<PaperTradingViewProps> = ({
  positions,
  currentPrice,
  usdThb,
  onClosePosition,
  onResetPortfolio,
}) => {
  const openPositions = positions.filter((p) => p.status === 'OPEN');
  const closedPositions = positions.filter((p) => p.status === 'CLOSED');

  const calcUnrealizedUsd = (pos: PaperPosition) => {
    const oz = pos.lots * 100;
    const diff = pos.side === 'BUY' ? currentPrice - pos.entryPrice : pos.entryPrice - currentPrice;
    return diff * oz;
  };

  const totalUnrealizedUsd = openPositions.reduce((s, p) => s + calcUnrealizedUsd(p), 0);
  const totalRealizedUsd = closedPositions.reduce((s, p) => s + (p.pnlUsd ?? 0), 0);
  const totalEquityUsd = 10000 + totalRealizedUsd + totalUnrealizedUsd;

  const dailyClosedSummary = useMemo(() => {
    const map = new Map<
      string,
      { count: number; wins: number; losses: number; netUsd: number }
    >();
    closedPositions.forEach((pos) => {
      const tsSec = Math.floor((pos.closedAt ?? pos.openedAt) / 1000);
      const dk = getBangkokDateKey(tsSec);
      const curr = map.get(dk) ?? { count: 0, wins: 0, losses: 0, netUsd: 0 };
      const pnl = pos.pnlUsd ?? 0;
      curr.count += 1;
      if (pnl > 0) curr.wins += 1;
      else if (pnl < 0) curr.losses += 1;
      curr.netUsd += pnl;
      map.set(dk, curr);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, stat]) => ({
        dateKey,
        displayDate: formatThaiDate(dateKey),
        ...stat,
        netThb: Math.round(stat.netUsd * usdThb),
      }));
  }, [closedPositions, usdThb]);

  return (
    <div className="space-y-6">
      {/* Portfolio Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-[#111827] border border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
        <div className="p-4">
          <div className="text-xs text-slate-400">มูลค่าพอร์ตจำลอง (Equity)</div>
          <div className="text-xl font-semibold font-mono-num text-slate-100 mt-1">
            ${totalEquityUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-slate-400 font-mono-num mt-0.5">
            ≈ {Math.round(totalEquityUsd * usdThb).toLocaleString()} บาท
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">กำไร/ขาดทุนลอยตัว (Floating P&L)</div>
          <div
            className={`text-xl font-semibold font-mono-num mt-1 ${
              totalUnrealizedUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {totalUnrealizedUsd >= 0 ? '+' : ''}${totalUnrealizedUsd.toFixed(2)}
          </div>
          <div className="text-xs text-slate-400 font-mono-num mt-0.5">
            ออเดอร์เปิดอยู่ {openPositions.length} รายการ
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">กำไร/ขาดทุนที่ปิดแล้ว (Realized)</div>
          <div
            className={`text-xl font-semibold font-mono-num mt-1 ${
              totalRealizedUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {totalRealizedUsd >= 0 ? '+' : ''}${totalRealizedUsd.toFixed(2)}
          </div>
          <div className="text-xs text-slate-400 font-mono-num mt-0.5">
            ปิดไปแล้ว {closedPositions.length} รายการ
          </div>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400">ทุนเริ่มต้นจำลอง</div>
            <div className="text-base font-semibold font-mono-num text-slate-200 mt-1">$10,000.00</div>
          </div>
          <button
            type="button"
            onClick={onResetPortfolio}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-rose-500/50 text-xs text-slate-300 hover:text-rose-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            รีเซ็ตพอร์ต
          </button>
        </div>
      </div>

      {/* Open Positions Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">
            ออเดอร์ที่เปิดอยู่ (Open Positions)
          </h3>
          <span className="text-xs text-slate-400 font-mono-num">
            ราคาตลาดปัจจุบัน ${currentPrice.toFixed(2)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 bg-[#0D131F]">
                <th className="py-2.5 px-4 font-medium">ฝั่ง</th>
                <th className="py-2.5 px-4 font-medium text-right">ขนาด (Lot)</th>
                <th className="py-2.5 px-4 font-medium text-right">ราคาเข้า</th>
                <th className="py-2.5 px-4 font-medium text-right">TP / SL</th>
                <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน ($)</th>
                <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน (บาท)</th>
                <th className="py-2.5 px-4 font-medium text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {openPositions.map((pos) => {
                const pnl = calcUnrealizedUsd(pos);
                const pnlThb = Math.round(pnl * usdThb);
                return (
                  <tr key={pos.id} className="h-11 hover:bg-slate-800/30">
                    <td className="px-4 font-semibold">
                      <span className={pos.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>
                        {pos.side === 'BUY' ? 'ซื้อ (BUY)' : 'ขาย (SELL)'}
                      </span>
                    </td>
                    <td className="px-4 text-right font-mono-num text-slate-200">{pos.lots}</td>
                    <td className="px-4 text-right font-mono-num text-slate-200">
                      ${pos.entryPrice.toFixed(2)}
                    </td>
                    <td className="px-4 text-right font-mono-num text-slate-400">
                      <span className="text-emerald-400">${pos.takeProfit.toFixed(1)}</span> /{' '}
                      <span className="text-rose-400">${pos.stopLoss.toFixed(1)}</span>
                    </td>
                    <td
                      className={`px-4 text-right font-mono-num font-semibold ${
                        pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}
                    </td>
                    <td
                      className={`px-4 text-right font-mono-num ${
                        pnlThb >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {pnlThb >= 0 ? '+' : ''}
                      {pnlThb.toLocaleString()} บ.
                    </td>
                    <td className="px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onClosePosition(pos.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        ปิดออเดอร์
                      </button>
                    </td>
                  </tr>
                );
              })}
              {openPositions.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    ยังไม่มีออเดอร์ที่เปิดอยู่ กดปุ่ม Buy หรือ Sell ที่แผงสัญญาณเพื่อจำลองการเทรด
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Closed Paper P&L Summary */}
      {dailyClosedSummary.length > 0 && (
        <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-slate-100">
              สรุปกำไร-ขาดทุนรายวัน (พอร์ตจำลอง)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-[#0D131F]">
                  <th className="py-2.5 px-4 font-medium">วันที่</th>
                  <th className="py-2.5 px-4 font-medium text-right">จำนวนปิดออเดอร์</th>
                  <th className="py-2.5 px-4 font-medium text-right">ชนะ / แพ้</th>
                  <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน ($)</th>
                  <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน (บาท)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {dailyClosedSummary.map((row) => (
                  <tr key={row.dateKey} className="h-10 hover:bg-slate-800/30">
                    <td className="px-4 font-medium text-slate-100">{row.displayDate}</td>
                    <td className="px-4 text-right font-mono-num text-slate-300">
                      {row.count} ออเดอร์
                    </td>
                    <td className="px-4 text-right font-mono-num text-slate-300">
                      ชนะ {row.wins} / แพ้ {row.losses}
                    </td>
                    <td
                      className={`px-4 text-right font-mono-num font-semibold ${
                        row.netUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {row.netUsd >= 0 ? '+' : ''}${row.netUsd.toFixed(2)}
                    </td>
                    <td
                      className={`px-4 text-right font-mono-num font-semibold ${
                        row.netThb >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {row.netThb >= 0 ? 'กำไร +' : 'ขาดทุน '}
                      {row.netThb.toLocaleString()} บ.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Closed History */}
      {closedPositions.length > 0 && (
        <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-slate-100">ประวัติการปิดออเดอร์</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-[#0D131F]">
                  <th className="py-2.5 px-4 font-medium">เวลาปิด</th>
                  <th className="py-2.5 px-4 font-medium">ฝั่ง</th>
                  <th className="py-2.5 px-4 font-medium text-right">Lot</th>
                  <th className="py-2.5 px-4 font-medium text-right">ราคาเข้า → ออก</th>
                  <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน ($)</th>
                  <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน (บาท)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {closedPositions.map((pos) => {
                  const pnl = pos.pnlUsd ?? 0;
                  const pnlThb = Math.round(pnl * usdThb);
                  return (
                    <tr key={pos.id} className="h-10 hover:bg-slate-800/30">
                      <td className="px-4 font-mono-num text-slate-400">
                        {pos.closedAt
                          ? `${getBangkokDateKey(Math.floor(pos.closedAt / 1000))} ${formatBangkokTime(
                              Math.floor(pos.closedAt / 1000)
                            )}`
                          : '—'}
                      </td>
                      <td className="px-4 font-semibold">
                        <span className={pos.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>
                          {pos.side}
                        </span>
                      </td>
                      <td className="px-4 text-right font-mono-num text-slate-200">{pos.lots}</td>
                      <td className="px-4 text-right font-mono-num text-slate-300">
                        ${pos.entryPrice.toFixed(2)} → ${(pos.exitPrice ?? pos.entryPrice).toFixed(2)}
                      </td>
                      <td
                        className={`px-4 text-right font-mono-num font-semibold ${
                          pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}
                      </td>
                      <td
                        className={`px-4 text-right font-mono-num ${
                          pnlThb >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {pnlThb >= 0 ? '+' : ''}
                        {pnlThb.toLocaleString()} บ.
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
