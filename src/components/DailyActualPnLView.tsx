import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Import,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  ActualTradeEntry,
  DailyOptimalSummary,
  DailyPnLSummaryRow,
  PaperPosition,
  TradeMarketType,
} from '../types/trading';
import {
  convertXauToThaiGold,
  formatBangkokTime,
  formatThaiDate,
  getBangkokDateKey,
} from '../lib/goldAnalysis';

interface DailyActualPnLViewProps {
  entries: ActualTradeEntry[];
  onAddEntry: (entry: ActualTradeEntry) => void;
  onImportPaperTrades: (entries: ActualTradeEntry[]) => void;
  onDeleteEntry: (id: string) => void;
  onClearAllEntries: () => void;
  closedPaperPositions: PaperPosition[];
  optimalSummaries: DailyOptimalSummary[];
  currentPrice: number;
  usdThb: number;
}

export const DailyActualPnLView: React.FC<DailyActualPnLViewProps> = ({
  entries,
  onAddEntry,
  onImportPaperTrades,
  onDeleteEntry,
  onClearAllEntries,
  closedPaperPositions,
  optimalSummaries,
  currentPrice,
  usdThb,
}) => {
  const todayKey = getBangkokDateKey(Math.floor(Date.now() / 1000));

  const [showAddForm, setShowAddForm] = useState<boolean>(entries.length === 0);
  const [expandedDateKey, setExpandedDateKey] = useState<string | null>(null);
  const [hoveredBarDate, setHoveredBarDate] = useState<string | null>(null);

  // Form states
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [timeStr, setTimeStr] = useState<string>('14:30');
  const [marketType, setMarketType] = useState<TradeMarketType>('XAUUSD');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [entryPriceStr, setEntryPriceStr] = useState<string>(
    currentPrice > 0 ? currentPrice.toFixed(2) : '3650.00'
  );
  const [exitPriceStr, setExitPriceStr] = useState<string>(
    currentPrice > 0 ? (currentPrice + 12).toFixed(2) : '3662.00'
  );
  const [quantityStr, setQuantityStr] = useState<string>('0.10');
  const [thaiUnitMode, setThaiUnitMode] = useState<'baht' | 'kg' | 'gram'>('baht');
  const [feeThbStr, setFeeThbStr] = useState<string>('0');
  const [note, setNote] = useState<string>('');

  const handleMarketTypeChange = (nextType: TradeMarketType) => {
    setMarketType(nextType);
    if (nextType === 'XAUUSD') {
      setEntryPriceStr(currentPrice > 0 ? currentPrice.toFixed(2) : '3650.00');
      setExitPriceStr(currentPrice > 0 ? (currentPrice + 12).toFixed(2) : '3662.00');
      setQuantityStr('0.10');
      setFeeThbStr('0');
    } else if (nextType === 'THAI_965') {
      const base = convertXauToThaiGold(currentPrice || 3650, usdThb, '96.5', 'baht');
      setThaiUnitMode('baht');
      setEntryPriceStr(String(base));
      setExitPriceStr(String(base + 350));
      setQuantityStr('5');
      setFeeThbStr('0');
    } else {
      const baseKg = convertXauToThaiGold(currentPrice || 3650, usdThb, '99.99', 'kg');
      setThaiUnitMode('kg');
      setEntryPriceStr(String(baseKg));
      setExitPriceStr(String(baseKg + 15000));
      setQuantityStr('1');
      setFeeThbStr('0');
    }
  };

  // Live preview calculation
  const previewCalc = useMemo(() => {
    const entry = parseFloat(entryPriceStr) || 0;
    const exit = parseFloat(exitPriceStr) || 0;
    const qty = parseFloat(quantityStr) || 0;
    const feeThb = parseFloat(feeThbStr) || 0;
    const diff = side === 'BUY' ? exit - entry : entry - exit;

    if (marketType === 'XAUUSD') {
      const grossUsd = diff * qty * 100; // 1 Lot = 100 oz
      const netUsd = grossUsd - feeThb / usdThb;
      const netThb = netUsd * usdThb;
      return {
        pnlUsd: Number(netUsd.toFixed(2)),
        pnlThb: Math.round(netThb),
        unitLabel: 'Lot',
      };
    } else {
      const grossThb = diff * qty;
      const netThb = grossThb - feeThb;
      const netUsd = netThb / usdThb;
      const unitLabel =
        thaiUnitMode === 'kg' ? 'กก.' : thaiUnitMode === 'gram' ? 'กรัม' : 'บาททอง';
      return {
        pnlUsd: Number(netUsd.toFixed(2)),
        pnlThb: Math.round(netThb),
        unitLabel,
      };
    }
  }, [entryPriceStr, exitPriceStr, feeThbStr, marketType, quantityStr, side, thaiUnitMode, usdThb]);

  const handleSubmitTrade = (e: React.FormEvent) => {
    e.preventDefault();
    const entryPrice = parseFloat(entryPriceStr);
    const exitPrice = parseFloat(exitPriceStr);
    const quantity = parseFloat(quantityStr);
    const feeThb = parseFloat(feeThbStr) || 0;

    if (!Number.isFinite(entryPrice) || !Number.isFinite(exitPrice) || !Number.isFinite(quantity) || quantity <= 0) {
      return;
    }

    onAddEntry({
      id: `actual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateKey,
      timeStr,
      marketType,
      side,
      entryPrice,
      exitPrice,
      quantity,
      unitLabel: previewCalc.unitLabel,
      feeThb,
      pnlUsd: previewCalc.pnlUsd,
      pnlThb: previewCalc.pnlThb,
      note: note.trim() || undefined,
      source: 'manual',
    });

    setNote('');
  };

  // Import closed paper positions that aren't already imported
  const importablePaperPositions = useMemo(() => {
    const existingIds = new Set(entries.map((e) => e.id));
    return closedPaperPositions.filter((p) => !existingIds.has(`paper-${p.id}`));
  }, [closedPaperPositions, entries]);

  const handleImportFromPaper = () => {
    const mapped: ActualTradeEntry[] = importablePaperPositions.map((pos) => {
      const tsSec = Math.floor((pos.closedAt ?? pos.openedAt) / 1000);
      const pnlUsd = Number((pos.pnlUsd ?? 0).toFixed(2));
      return {
        id: `paper-${pos.id}`,
        dateKey: getBangkokDateKey(tsSec),
        timeStr: formatBangkokTime(tsSec),
        marketType: 'XAUUSD',
        side: pos.side,
        entryPrice: pos.entryPrice,
        exitPrice: pos.exitPrice ?? pos.entryPrice,
        quantity: pos.lots,
        unitLabel: 'Lot',
        feeThb: 0,
        pnlUsd,
        pnlThb: Math.round(pnlUsd * usdThb),
        note: pos.note ?? 'นำเข้าจากพอร์ตจำลอง',
        source: 'paper',
      };
    });
    if (mapped.length > 0) {
      onImportPaperTrades(mapped);
    }
  };

  // Group trades chronologically by dateKey and compute cumulative P&L
  const dailyRows: DailyPnLSummaryRow[] = useMemo(() => {
    const groups = new Map<string, ActualTradeEntry[]>();
    for (const item of entries) {
      const arr = groups.get(item.dateKey);
      if (arr) arr.push(item);
      else groups.set(item.dateKey, [item]);
    }

    const sortedDates = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));
    let runningThb = 0;
    const chronological: DailyPnLSummaryRow[] = sortedDates.map((dk) => {
      const dayTrades = (groups.get(dk) ?? []).slice().sort((a, b) => a.timeStr.localeCompare(b.timeStr));
      const winCount = dayTrades.filter((t) => t.pnlThb > 0).length;
      const lossCount = dayTrades.filter((t) => t.pnlThb < 0).length;
      const netPnlUsd = Number(dayTrades.reduce((s, t) => s + t.pnlUsd, 0).toFixed(2));
      const netPnlThb = Math.round(dayTrades.reduce((s, t) => s + t.pnlThb, 0));
      runningThb += netPnlThb;

      return {
        dateKey: dk,
        displayDate: formatThaiDate(dk),
        trades: dayTrades,
        tradeCount: dayTrades.length,
        winCount,
        lossCount,
        winRate: dayTrades.length > 0 ? Number(((winCount / dayTrades.length) * 100).toFixed(1)) : 0,
        netPnlUsd,
        netPnlThb,
        cumulativePnlThb: runningThb,
      };
    });

    return chronological;
  }, [entries]);

  const newestFirstRows = useMemo(() => dailyRows.slice().reverse(), [dailyRows]);

  // Overall KPI Metrics
  const kpiStats = useMemo(() => {
    const totalThb = dailyRows.reduce((s, r) => s + r.netPnlThb, 0);
    const totalUsd = Number(dailyRows.reduce((s, r) => s + r.netPnlUsd, 0).toFixed(2));
    const totalTrades = entries.length;
    const winTrades = entries.filter((e) => e.pnlThb > 0).length;
    const winDays = dailyRows.filter((r) => r.netPnlThb > 0).length;
    const lossDays = dailyRows.filter((r) => r.netPnlThb < 0).length;
    const tradeWinRate = totalTrades > 0 ? (winTrades / totalTrades) * 100 : 0;
    const avgDailyThb = dailyRows.length > 0 ? Math.round(totalThb / dailyRows.length) : 0;

    let bestDay: DailyPnLSummaryRow | null = null;
    let worstDay: DailyPnLSummaryRow | null = null;
    for (const r of dailyRows) {
      if (!bestDay || r.netPnlThb > bestDay.netPnlThb) bestDay = r;
      if (!worstDay || r.netPnlThb < worstDay.netPnlThb) worstDay = r;
    }

    return {
      totalThb,
      totalUsd,
      totalTrades,
      winTrades,
      winDays,
      lossDays,
      tradeWinRate,
      avgDailyThb,
      bestDay,
      worstDay,
    };
  }, [dailyRows, entries]);

  // Map market optimal max profit by dateKey for comparison
  const optimalByDate = useMemo(() => {
    const map = new Map<string, DailyOptimalSummary>();
    optimalSummaries.forEach((d) => map.set(d.dateKey, d));
    return map;
  }, [optimalSummaries]);

  const handleExportCsv = () => {
    if (newestFirstRows.length === 0) return;
    const headers = [
      'วันที่',
      'จำนวนรายการ',
      'ชนะ',
      'แพ้',
      'WinRate(%)',
      'กำไรขาดทุนสุทธิ(USD)',
      'กำไรขาดทุนสุทธิ(THB)',
      'สะสม(THB)',
    ];
    const rows = newestFirstRows.map((r) => [
      r.dateKey,
      r.tradeCount,
      r.winCount,
      r.lossCount,
      r.winRate.toFixed(1),
      r.netPnlUsd.toFixed(2),
      r.netPnlThb,
      r.cumulativePnlThb,
    ]);
    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aurumpulse-daily-pnl-${todayKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Chart calculations for Daily Bar + Cumulative Line
  const chartData = useMemo(() => {
    const slice = dailyRows.slice(-14); // last 14 active days
    if (slice.length === 0) return null;
    const maxAbsBar = Math.max(
      100,
      ...slice.map((d) => Math.abs(d.netPnlThb))
    );
    const minCum = Math.min(0, ...slice.map((d) => d.cumulativePnlThb));
    const maxCum = Math.max(100, ...slice.map((d) => d.cumulativePnlThb));
    return { slice, maxAbsBar, minCum, maxCum };
  }, [dailyRows]);

  const hoveredRow = useMemo(
    () => (hoveredBarDate ? dailyRows.find((r) => r.dateKey === hoveredBarDate) ?? null : null),
    [dailyRows, hoveredBarDate]
  );

  return (
    <div className="space-y-6">
      {/* 1. Overall Realized Performance KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-[#111827] border border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
        <div className="p-4">
          <div className="text-xs text-slate-400">กำไร/ขาดทุนสุทธิตามจริงสะสม</div>
          <div className="flex items-center gap-2 mt-1">
            {kpiStats.totalThb >= 0 ? (
              <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <TrendingDown className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            <span
              className={`text-2xl font-bold font-mono-num ${
                kpiStats.totalThb >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {kpiStats.totalThb >= 0 ? '+' : ''}
              {kpiStats.totalThb.toLocaleString()} บ.
            </span>
          </div>
          <div className="text-xs text-slate-400 font-mono-num mt-1">
            {kpiStats.totalUsd >= 0 ? '+' : ''}${kpiStats.totalUsd.toFixed(2)} USD ·{' '}
            {kpiStats.totalThb >= 0 ? 'สถานะกำไรสุทธิ' : 'สถานะขาดทุนสุทธิ'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">อัตราชนะ (Win Rate)</div>
          <div className="text-2xl font-bold font-mono-num text-slate-100 mt-1">
            {kpiStats.tradeWinRate.toFixed(1)}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num mt-1">
            ชนะ {kpiStats.winTrades} / ทั้งหมด {kpiStats.totalTrades} ไม้ · ชนะ {kpiStats.winDays} วัน / แพ้{' '}
            {kpiStats.lossDays} วัน
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">วันที่ดีที่สุด vs วันที่ขาดทุนมากสุด</div>
          <div className="mt-1.5 space-y-1 text-xs font-mono-num">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">กำไรสูงสุด:</span>
              <span className="text-emerald-400 font-semibold">
                {kpiStats.bestDay
                  ? `${kpiStats.bestDay.netPnlThb >= 0 ? '+' : ''}${kpiStats.bestDay.netPnlThb.toLocaleString()} บ. (${kpiStats.bestDay.displayDate})`
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">ต่ำสุด:</span>
              <span className="text-rose-400 font-semibold">
                {kpiStats.worstDay
                  ? `${kpiStats.worstDay.netPnlThb >= 0 ? '+' : ''}${kpiStats.worstDay.netPnlThb.toLocaleString()} บ. (${kpiStats.worstDay.displayDate})`
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">กำไร/ขาดทุนเฉลี่ยต่อวัน</div>
          <div
            className={`text-2xl font-bold font-mono-num mt-1 ${
              kpiStats.avgDailyThb >= 0 ? 'text-amber-400' : 'text-rose-400'
            }`}
          >
            {kpiStats.avgDailyThb >= 0 ? '+' : ''}
            {kpiStats.avgDailyThb.toLocaleString()} บ.
          </div>
          <div className="text-xs text-slate-400 font-mono-num mt-1">
            จากข้อมูล {dailyRows.length} วันที่มีการเทรดจริง
          </div>
        </div>
      </section>

      {/* 2. Action Toolbar + Add Trade Form */}
      <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              บันทึกและสรุปกำไร-ขาดทุนรายวันตามจริง
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              บันทึกรายการซื้อ-ขายจริงรายวัน หรือดึงผลจากพอร์ตจำลอง เพื่อดูภาพรวมกำไร/ขาดทุนรายวันและสะสม
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {importablePaperPositions.length > 0 && (
              <button
                type="button"
                onClick={handleImportFromPaper}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Import className="w-3.5 h-3.5 text-amber-400" />
                ดึงจากพอร์ตจำลอง ({importablePaperPositions.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={newestFirstRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออก CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'ซ่อนฟอร์มบันทึก' : 'บันทึกรายการเทรด'}
            </button>
          </div>
        </div>

        {/* Inline Add Actual Trade Form */}
        {showAddForm && (
          <form
            onSubmit={handleSubmitTrade}
            className="p-5 bg-[#0D131F] border-b border-slate-800 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">วันที่เทรด</label>
                <input
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">เวลา</label>
                <input
                  type="time"
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">ประเภทตลาดทองคำ</label>
                <select
                  value={marketType}
                  onChange={(e) => handleMarketTypeChange(e.target.value as TradeMarketType)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="XAUUSD">XAU/USD (Lot · $/oz)</option>
                  <option value="THAI_965">ทองคำแท่ง 96.5% (บาทไทย)</option>
                  <option value="THAI_9999">ทองคำแท่ง 99.99% (บาทไทย)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">ฝั่งเทรด</label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0F17] border border-slate-700 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSide('BUY')}
                    className={`py-1 text-xs font-semibold rounded transition-colors ${
                      side === 'BUY'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    ซื้อ (BUY)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSide('SELL')}
                    className={`py-1 text-xs font-semibold rounded transition-colors ${
                      side === 'SELL'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    ขาย (SELL)
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  ราคาเข้า ({marketType === 'XAUUSD' ? '$/oz' : 'บาท'})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={entryPriceStr}
                  onChange={(e) => setEntryPriceStr(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  ราคาออก ({marketType === 'XAUUSD' ? '$/oz' : 'บาท'})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={exitPriceStr}
                  onChange={(e) => setExitPriceStr(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {marketType === 'XAUUSD' ? 'ขนาด (Lot)' : 'จำนวนน้ำหนัก'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={quantityStr}
                    onChange={(e) => setQuantityStr(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  {marketType !== 'XAUUSD' && (
                    <select
                      value={thaiUnitMode}
                      onChange={(e) =>
                        setThaiUnitMode(e.target.value as 'baht' | 'kg' | 'gram')
                      }
                      className="px-2 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                    >
                      <option value="baht">บาท</option>
                      <option value="gram">กรัม</option>
                      <option value="kg">กก.</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  ค่าธรรมเนียม/ส่วนต่าง (บาท)
                </label>
                <input
                  type="number"
                  step="10"
                  value={feeThbStr}
                  onChange={(e) => setFeeThbStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">หมายเหตุ (ไม่บังคับ)</label>
                <input
                  type="text"
                  placeholder="เช่น เข้าตาม EMA + RSI"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
              <div className="text-xs font-mono-num text-slate-300">
                ผลลัพธ์สุทธิรายการนี้:{' '}
                <strong
                  className={
                    previewCalc.pnlThb >= 0 ? 'text-emerald-400 text-sm' : 'text-rose-400 text-sm'
                  }
                >
                  {previewCalc.pnlThb >= 0 ? '+' : ''}
                  {previewCalc.pnlThb.toLocaleString()} บาท
                </strong>{' '}
                <span className="text-slate-400">
                  ({previewCalc.pnlUsd >= 0 ? '+' : ''}${previewCalc.pnlUsd.toFixed(2)} USD)
                </span>
              </div>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                บันทึกผลเทรดเข้าสรุปรายวัน
              </button>
            </div>
          </form>
        )}

        {/* 3. Daily P&L Bar Chart (Last 14 Active Days) */}
        {chartData && (
          <div className="p-5 border-b border-slate-800 bg-[#0B0F17]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs font-medium text-slate-300">
                กราฟแท่งกำไร-ขาดทุนรายวัน (บาท) และเส้นกำไรสะสม
              </div>
              {hoveredRow ? (
                <div className="text-xs font-mono-num text-slate-200">
                  {hoveredRow.displayDate}:{' '}
                  <strong
                    className={
                      hoveredRow.netPnlThb >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    {hoveredRow.netPnlThb >= 0 ? '+' : ''}
                    {hoveredRow.netPnlThb.toLocaleString()} บ.
                  </strong>{' '}
                  · สะสม {hoveredRow.cumulativePnlThb >= 0 ? '+' : ''}
                  {hoveredRow.cumulativePnlThb.toLocaleString()} บ. ({hoveredRow.tradeCount} ไม้)
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  เขียว = กำไร · แดง = ขาดทุน · เส้นทอง = ยอดสะสม
                </div>
              )}
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 720 190"
                className="w-full h-44 min-w-[520px] select-none"
                role="img"
                aria-label="กราฟกำไรขาดทุนรายวัน"
              >
                {/* Zero baseline */}
                <line
                  x1="40"
                  y1="95"
                  x2="700"
                  y2="95"
                  stroke="rgba(148,163,184,0.28)"
                  strokeDasharray="3 3"
                />
                <text x="6" y="99" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono">
                  0
                </text>

                {(() => {
                  const { slice, maxAbsBar, minCum, maxCum } = chartData;
                  const plotW = 650;
                  const startX = 45;
                  const slotW = plotW / slice.length;
                  const barW = Math.min(34, Math.max(12, slotW * 0.55));
                  const cumRange = Math.max(100, maxCum - minCum);

                  const cumPoints = slice
                    .map((d, idx) => {
                      const cx = startX + (idx + 0.5) * slotW;
                      const cy = 165 - ((d.cumulativePnlThb - minCum) / cumRange) * 140;
                      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
                    })
                    .join(' ');

                  return (
                    <>
                      {slice.map((d, idx) => {
                        const cx = startX + (idx + 0.5) * slotW;
                        const barH = Math.max(3, (Math.abs(d.netPnlThb) / maxAbsBar) * 72);
                        const isPositive = d.netPnlThb >= 0;
                        const y = isPositive ? 95 - barH : 95;
                        const isHovered = hoveredBarDate === d.dateKey;

                        return (
                          <g
                            key={d.dateKey}
                            onMouseEnter={() => setHoveredBarDate(d.dateKey)}
                            onMouseLeave={() => setHoveredBarDate(null)}
                            className="cursor-pointer"
                          >
                            <rect
                              x={cx - barW / 2}
                              y={y}
                              width={barW}
                              height={barH}
                              rx={2}
                              fill={isPositive ? '#10B981' : '#EF4444'}
                              opacity={isHovered ? 1 : 0.8}
                            />
                            <text
                              x={cx}
                              y={182}
                              textAnchor="middle"
                              fill={isHovered ? '#F8FAFC' : '#64748B'}
                              fontSize="9.5"
                              fontFamily="JetBrains Mono"
                            >
                              {d.dateKey.slice(5)}
                            </text>
                          </g>
                        );
                      })}

                      {/* Cumulative P&L Line */}
                      {slice.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth="2"
                          points={cumPoints}
                        />
                      )}
                      {slice.map((d, idx) => {
                        const cx = startX + (idx + 0.5) * slotW;
                        const cy = 165 - ((d.cumulativePnlThb - minCum) / cumRange) * 140;
                        return (
                          <circle
                            key={`dot-${d.dateKey}`}
                            cx={cx}
                            cy={cy}
                            r={3}
                            fill="#FBBF24"
                          />
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>
          </div>
        )}

        {/* 4. Daily Actual P&L Summary Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 bg-[#0D131F]">
                <th className="py-2.5 px-4 font-medium">วันที่</th>
                <th className="py-2.5 px-4 font-medium text-right">จำนวนเทรด</th>
                <th className="py-2.5 px-4 font-medium text-right">Win Rate</th>
                <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน ($)</th>
                <th className="py-2.5 px-4 font-medium text-right">กำไร/ขาดทุน (บาท)</th>
                <th className="py-2.5 px-4 font-medium text-right">ยอดสะสม (บาท)</th>
                <th className="py-2.5 px-4 font-medium text-right">ศักยภาพกราฟวันนั้น</th>
                <th className="py-2.5 px-4 font-medium text-right">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {newestFirstRows.map((row) => {
                const isExpanded = expandedDateKey === row.dateKey;
                const opt = optimalByDate.get(row.dateKey);
                const isProfit = row.netPnlThb >= 0;

                return (
                  <React.Fragment key={row.dateKey}>
                    <tr className="h-11 hover:bg-slate-800/35 transition-colors">
                      <td className="px-4 font-medium text-slate-100 whitespace-nowrap">
                        {row.displayDate}
                      </td>
                      <td className="px-4 text-right font-mono-num text-slate-300 whitespace-nowrap">
                        {row.tradeCount} ไม้{' '}
                        <span className="text-slate-500">
                          (ชนะ {row.winCount} / แพ้ {row.lossCount})
                        </span>
                      </td>
                      <td className="px-4 text-right font-mono-num text-slate-200">
                        {row.winRate.toFixed(1)}%
                      </td>
                      <td
                        className={`px-4 text-right font-mono-num font-medium whitespace-nowrap ${
                          row.netPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {row.netPnlUsd >= 0 ? '+' : ''}${row.netPnlUsd.toFixed(2)}
                      </td>
                      <td
                        className={`px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                          isProfit ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isProfit ? 'กำไร +' : 'ขาดทุน '}
                        {row.netPnlThb.toLocaleString()} บ.
                      </td>
                      <td
                        className={`px-4 text-right font-mono-num whitespace-nowrap ${
                          row.cumulativePnlThb >= 0 ? 'text-amber-300' : 'text-rose-300'
                        }`}
                      >
                        {row.cumulativePnlThb >= 0 ? '+' : ''}
                        {row.cumulativePnlThb.toLocaleString()} บ.
                      </td>
                      <td className="px-4 text-right font-mono-num text-slate-400 whitespace-nowrap">
                        {opt ? `สูงสุด +$${opt.maxMultiProfitUsd.toFixed(2)}/oz` : '—'}
                      </td>
                      <td className="px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDateKey(isExpanded ? null : row.dateKey)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          {isExpanded ? 'ซ่อน' : 'ดูรายการ'}
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-[#0B0F17]">
                        <td colSpan={8} className="px-6 py-3">
                          <div className="space-y-1.5">
                            {row.trades.map((trade) => (
                              <div
                                key={trade.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-1.5 px-3 rounded-lg bg-[#111827] border border-slate-800/80 text-xs"
                              >
                                <div className="flex flex-wrap items-center gap-3 font-mono-num">
                                  <span className="text-slate-400">{trade.timeStr}</span>
                                  <span
                                    className={`font-semibold ${
                                      trade.side === 'BUY'
                                        ? 'text-emerald-400'
                                        : 'text-rose-400'
                                    }`}
                                  >
                                    {trade.side === 'BUY' ? 'ซื้อ (BUY)' : 'ขาย (SELL)'}
                                  </span>
                                  <span className="text-slate-300">
                                    {trade.marketType === 'XAUUSD'
                                      ? 'XAU/USD'
                                      : trade.marketType === 'THAI_965'
                                        ? 'ทอง 96.5%'
                                        : 'ทอง 99.99%'}
                                  </span>
                                  <span className="text-slate-400">
                                    {trade.quantity} {trade.unitLabel} · เข้า{' '}
                                    {trade.entryPrice.toLocaleString()} → ออก{' '}
                                    {trade.exitPrice.toLocaleString()}
                                  </span>
                                  {trade.note && (
                                    <span className="text-slate-500 font-sans">
                                      ({trade.note})
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3 font-mono-num">
                                  <span
                                    className={`font-semibold ${
                                      trade.pnlThb >= 0
                                        ? 'text-emerald-400'
                                        : 'text-rose-400'
                                    }`}
                                  >
                                    {trade.pnlThb >= 0 ? '+' : ''}
                                    {trade.pnlThb.toLocaleString()} บ. (
                                    {trade.pnlUsd >= 0 ? '+' : ''}${trade.pnlUsd.toFixed(2)})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteEntry(trade.id)}
                                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                                    title="ลบรายการนี้"
                                    aria-label="ลบรายการนี้"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {newestFirstRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <div className="text-sm text-slate-400 mb-3">
                      ยังไม่มีบันทึกการเทรดจริงรายวัน
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      บันทึกรายการเทรดแรก
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {entries.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-800 bg-[#0D131F] flex justify-end">
            <button
              type="button"
              onClick={onClearAllEntries}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-400 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              ล้างบันทึกทั้งหมด
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
