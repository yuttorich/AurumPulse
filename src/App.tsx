import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Calculator,
  CandlestickChart,
  ClipboardList,
  Menu,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ActualTradeEntry,
  Candle,
  GoldPurity,
  MarketResponse,
  PaperPosition,
  ThaiGoldUnit,
  Timeframe,
} from './types/trading';
import {
  computeAllIndicators,
  computeDailyMaxProfitBreakdown,
  computeLiveTradeSignal,
  convertUsdDiffToThaiGold,
  convertXauToThaiGold,
  detectSupportResistance,
  getThaiUnitLabel,
} from './lib/goldAnalysis';
import { GoldChart } from './components/GoldChart';
import { TradeSignalPanel } from './components/TradeSignalPanel';
import { DailyOptimalTable } from './components/DailyOptimalTable';
import { PaperTradingView } from './components/PaperTradingView';
import { ThaiGoldCalculator } from './components/ThaiGoldCalculator';
import { DailyActualPnLView } from './components/DailyActualPnLView';

type ActiveTab = 'overview' | 'daily' | 'pnl' | 'paper' | 'calculator';

const STORAGE_KEY_POSITIONS = 'aurumpulse_paper_positions_v1';
const STORAGE_KEY_ACTUAL_PNL = 'aurumpulse_actual_pnl_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [marketData, setMarketData] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Chart Display Options
  const [showEMA, setShowEMA] = useState(true);
  const [showBB, setShowBB] = useState(false);
  const [showSR, setShowSR] = useState(true);
  const [showOptimalPins, setShowOptimalPins] = useState(true);
  const [showSignalLines, setShowSignalLines] = useState(true);
  const [subIndicator, setSubIndicator] = useState<'rsi' | 'macd'>('rsi');

  // Optimizer & Thai Gold Settings
  const [goldPurity, setGoldPurity] = useState<GoldPurity>('96.5');
  const [goldUnit, setGoldUnit] = useState<ThaiGoldUnit>('baht');
  const [optimalMode, setOptimalMode] = useState<'multi' | 'single'>('multi');
  const [spreadUsd, setSpreadUsd] = useState<number>(0.35);
  const [minSwingUsd, setMinSwingUsd] = useState<number>(1.5);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  const handleSelectPurity = (nextPurity: GoldPurity) => {
    setGoldPurity(nextPurity);
    if (nextPurity === '99.99' && goldUnit === 'baht') {
      setGoldUnit('kg');
    } else if (nextPurity === '96.5' && goldUnit === 'kg') {
      setGoldUnit('baht');
    }
  };

  // Paper Trading Positions
  const [positions, setPositions] = useState<PaperPosition[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_POSITIONS);
      return saved ? (JSON.parse(saved) as PaperPosition[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_POSITIONS, JSON.stringify(positions));
    } catch {
      // Ignore storage errors
    }
  }, [positions]);

  // Actual Realized Daily P&L Entries
  const [actualEntries, setActualEntries] = useState<ActualTradeEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTUAL_PNL);
      return saved ? (JSON.parse(saved) as ActualTradeEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTUAL_PNL, JSON.stringify(actualEntries));
    } catch {
      // Ignore storage errors
    }
  }, [actualEntries]);

  const fetchMarketData = useCallback(
    async (tf: Timeframe, silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/gold/candles?timeframe=${tf}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as MarketResponse;
        setMarketData(data);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? `ไม่สามารถดึงข้อมูลราคาทองคำได้ (${err.message})`
            : 'ไม่สามารถดึงข้อมูลราคาทองคำได้'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchMarketData(timeframe, false);
  }, [timeframe, fetchMarketData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchMarketData(timeframe, true);
    }, 20000);
    return () => clearInterval(id);
  }, [autoRefresh, timeframe, fetchMarketData]);

  const candles: Candle[] = marketData?.candles ?? [];
  const usdThb = marketData?.usdThb ?? 34.45;
  const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;

  const indicators = useMemo(() => computeAllIndicators(candles), [candles]);
  const levels = useMemo(() => detectSupportResistance(candles), [candles]);
  const liveSignal = useMemo(
    () => computeLiveTradeSignal(candles, indicators, levels),
    [candles, indicators, levels]
  );

  const dailySummaries = useMemo(
    () => computeDailyMaxProfitBreakdown(candles, spreadUsd, usdThb, minSwingUsd),
    [candles, spreadUsd, usdThb, minSwingUsd]
  );

  // Flatten optimal trades to draw on the chart based on selected mode
  const optimalTradesForChart = useMemo(() => {
    return dailySummaries.flatMap((day) => {
      if (optimalMode === 'multi') return day.multiSwingTrades;
      return day.bestSingleTrade ? [day.bestSingleTrade] : [];
    });
  }, [dailySummaries, optimalMode]);

  const todaySummary = dailySummaries[0] ?? null;
  const todayChangeUsd = todaySummary
    ? Number((todaySummary.closePrice - todaySummary.openPrice).toFixed(2))
    : 0;
  const todayChangePct = todaySummary ? todaySummary.dayChangePercent : 0;

  const todayMaxProfitUsd = todaySummary
    ? optimalMode === 'multi'
      ? todaySummary.maxMultiProfitUsd
      : todaySummary.maxSingleProfitUsd
    : 0;
  const todayMaxProfitThb = convertUsdDiffToThaiGold(
    todayMaxProfitUsd,
    usdThb,
    goldPurity,
    goldUnit
  );
  const unitLabel = getThaiUnitLabel(goldUnit);

  const suggestedTodayBuy =
    todaySummary?.bestSingleTrade?.buyPrice ??
    liveSignal?.entryPrice ??
    currentPrice;
  const suggestedTodaySell =
    todaySummary?.bestSingleTrade?.sellPrice ??
    liveSignal?.takeProfit1 ??
    currentPrice + 10;

  const handleExecutePaperOrder = (params: {
    side: 'BUY' | 'SELL';
    lots: number;
    stopLoss: number;
    takeProfit: number;
    note: string;
  }) => {
    if (!currentPrice) return;
    const newPos: PaperPosition = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      side: params.side,
      entryPrice: currentPrice,
      lots: params.lots,
      stopLoss: params.stopLoss,
      takeProfit: params.takeProfit,
      openedAt: Date.now(),
      status: 'OPEN',
      note: params.note,
    };
    setPositions((prev) => [newPos, ...prev]);
  };

  const handleClosePosition = (id: string) => {
    setPositions((prev) =>
      prev.map((pos) => {
        if (pos.id !== id || pos.status === 'CLOSED') return pos;
        const oz = pos.lots * 100;
        const diff =
          pos.side === 'BUY' ? currentPrice - pos.entryPrice : pos.entryPrice - currentPrice;
        return {
          ...pos,
          status: 'CLOSED',
          exitPrice: currentPrice,
          closedAt: Date.now(),
          pnlUsd: Number((diff * oz).toFixed(2)),
        };
      })
    );
  };

  const handleResetPortfolio = () => {
    setPositions([]);
  };

  const openPositionsCount = positions.filter((p) => p.status === 'OPEN').length;
  const closedPaperPositions = useMemo(
    () => positions.filter((p) => p.status === 'CLOSED'),
    [positions]
  );

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'overview',
      label: 'กราฟและสัญญาณเทรด',
      icon: <CandlestickChart className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'daily',
      label: 'จุดกำไรสูงสุดรายวัน',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'pnl',
      label: `สรุปกำไร-ขาดทุนจริง${actualEntries.length > 0 ? ` (${actualEntries.length})` : ''}`,
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'paper',
      label: `พอร์ตจำลองเทรด${openPositionsCount > 0 ? ` (${openPositionsCount})` : ''}`,
      icon: <Briefcase className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'calculator',
      label: 'คำนวณทอง 96.5% / 99.99%',
      icon: <Calculator className="w-4 h-4 shrink-0" />,
    },
  ];

  const sourceLabel =
    marketData?.source === 'yahoo'
      ? 'อ้างอิงตลาด Gold Futures (Yahoo Finance)'
      : marketData?.source === 'binance'
        ? 'อ้างอิงราคาทอง PAXG/USDT (Binance)'
        : 'ข้อมูลจำลองความผันผวนตลาดทองคำ';

  const pageTitleMap: Record<ActiveTab, string> = {
    overview: 'ตลาดทองคำ XAU/USD · วิเคราะห์กราฟและจุดทำกำไร',
    daily: 'วิเคราะห์จุดเข้าซื้อ-จุดขายที่ทำกำไรสูงสุดแต่ละวัน',
    pnl: 'สรุปผลกำไร-ขาดทุนตามจริงในแต่ละวัน',
    paper: 'พอร์ตจำลองการเทรดทองคำ (Paper Trading)',
    calculator: 'เครื่องคำนวณราคาทองคำแท่ง 96.5% / 99.99% และกำไรสุทธิ',
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation (240px) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-60 shrink-0 bg-[#0D131F] border-r border-slate-800 flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Wordmark */}
          <div className="h-14 px-5 border-b border-slate-800 flex items-center justify-between">
            <span className="font-display text-lg font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0">
              AurumPulse
            </span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-slate-100"
              aria-label="ปิดเมนู"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Nav Links */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Thai Bullion Purity & Unit Controls */}
          <div className="mx-3 mt-4 pt-4 border-t border-slate-800 space-y-3">
            <div className="px-2 text-xs font-medium text-slate-400">มาตรฐานทองไทย</div>
            <div className="px-2 grid grid-cols-2 gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              {(['96.5', '99.99'] as GoldPurity[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSelectPurity(p)}
                  className={`py-1.5 text-xs font-mono-num rounded transition-colors whitespace-nowrap ${
                    goldPurity === p
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
            <div className="px-2">
              <select
                value={goldUnit}
                onChange={(e) => setGoldUnit(e.target.value as ThaiGoldUnit)}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0F17] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="baht">หน่วย: บาททองคำ (15.244 กรัม)</option>
                <option value="gram">หน่วย: กรัม (1 กรัม)</option>
                <option value="kg">หน่วย: กิโลกรัม (1,000 กรัม)</option>
              </select>
            </div>
          </div>

          {/* Optimizer Parameters */}
          <div className="mx-3 mt-4 pt-4 border-t border-slate-800 space-y-4">
            <div className="px-2 text-xs font-medium text-slate-400">ตั้งค่าการคำนวณกำไร</div>

            <div className="px-2">
              <label className="block text-[11px] text-slate-400 mb-1">
                ต้นทุน Spread ($/oz)
              </label>
              <select
                value={spreadUsd}
                onChange={(e) => setSpreadUsd(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0F17] border border-slate-800 text-xs font-mono-num text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value={0.2}>$0.20 (ECN / Raw)</option>
                <option value={0.35}>$0.35 (Standard)</option>
                <option value={0.6}>$0.60 (ทั่วไป)</option>
                <option value={1.2}>$1.20 (รวมค่าคอม)</option>
              </select>
            </div>

            <div className="px-2">
              <label className="block text-[11px] text-slate-400 mb-1">
                ระยะแกว่งขั้นต่ำต่อรอบ ($/oz)
              </label>
              <select
                value={minSwingUsd}
                onChange={(e) => setMinSwingUsd(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0F17] border border-slate-800 text-xs font-mono-num text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value={0.8}>$0.80 (Scalping ถี่)</option>
                <option value={1.5}>$1.50 (สมดุลแนะนำ)</option>
                <option value={3.0}>$3.00 (รอบใหญ่ชัดเจน)</option>
                <option value={5.0}>$5.00 (Swing หลัก)</option>
              </select>
            </div>

            <div className="px-2 flex items-center justify-between">
              <span className="text-xs text-slate-400">อัปเดตอัตโนมัติ</span>
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  autoRefresh
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {autoRefresh ? 'เปิด' : 'ปิด'}
              </button>
            </div>
          </div>
        </div>

        {/* Quiet Metadata Footer */}
        <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500 space-y-1">
          <div>{sourceLabel}</div>
          <div className="font-mono-num">USD/THB: {usdThb.toFixed(2)} บาท</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: clean single-row breadcrumb + 1 primary action */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-800 bg-[#0D131F] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-medium text-slate-200 truncate">
              {pageTitleMap[activeTab]}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => fetchMarketData(timeframe, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            อัปเดตราคาล่าสุด
          </button>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1440px] w-full mx-auto">
          {errorMsg && (
            <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300 flex items-center justify-between gap-4">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => fetchMarketData(timeframe, false)}
                className="px-3 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-xs font-medium whitespace-nowrap"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {/* Top 4-Column KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-[#111827] border border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
            <div className="p-4">
              <div className="text-xs text-slate-400">ราคาทองคำโลก (XAU/USD)</div>
              {loading ? (
                <div className="h-7 w-32 bg-slate-800 rounded animate-pulse mt-1.5" />
              ) : (
                <>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <span className="text-2xl font-bold font-mono-num text-slate-100">
                      ${currentPrice.toFixed(2)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-xs font-mono-num font-semibold ${
                        todayChangeUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {todayChangeUsd >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      {todayChangeUsd >= 0 ? '+' : ''}
                      {todayChangeUsd.toFixed(2)} ({todayChangePct >= 0 ? '+' : ''}
                      {todayChangePct.toFixed(2)}%)
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num mt-1">
                    กรอบวันนี้ ${todaySummary?.lowPrice.toFixed(1) ?? '--'} – $
                    {todaySummary?.highPrice.toFixed(1) ?? '--'}
                  </div>
                </>
              )}
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">ทองคำแท่ง {goldPurity}% ประมาณการ</span>
                <div className="flex items-center gap-0.5 p-0.5 bg-[#0B0F17] border border-slate-800 rounded">
                  {(['96.5', '99.99'] as GoldPurity[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSelectPurity(p)}
                      className={`px-1.5 py-0.5 text-[10px] font-mono-num rounded transition-colors ${
                        goldPurity === p
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>
              {loading ? (
                <div className="h-7 w-36 bg-slate-800 rounded animate-pulse mt-1.5" />
              ) : (
                <>
                  <div className="text-2xl font-bold font-mono-num text-amber-400 mt-1">
                    {convertXauToThaiGold(currentPrice, usdThb, goldPurity, goldUnit).toLocaleString()} บ.
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num mt-1">
                    ต่อ 1 {unitLabel} · อัตรา {usdThb.toFixed(2)} บ./USD
                  </div>
                </>
              )}
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-400">ทิศทางและสัญญาณปัจจุบัน</div>
              {loading || !liveSignal ? (
                <div className="h-7 w-36 bg-slate-800 rounded animate-pulse mt-1.5" />
              ) : (
                <>
                  <div
                    className={`text-base font-semibold mt-1.5 truncate ${
                      liveSignal.action.includes('BUY')
                        ? 'text-emerald-400'
                        : liveSignal.action.includes('SELL')
                          ? 'text-rose-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {liveSignal.actionLabelThai}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num mt-1">
                    TP1 ${liveSignal.takeProfit1.toFixed(1)} · SL ${liveSignal.stopLoss.toFixed(1)}
                  </div>
                </>
              )}
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-400">
                กำไรสูงสุดที่เป็นไปได้วันนี้ ({optimalMode === 'multi' ? 'หลายรอบ' : 'รอบเดียว'})
              </div>
              {loading ? (
                <div className="h-7 w-32 bg-slate-800 rounded animate-pulse mt-1.5" />
              ) : (
                <>
                  <div className="text-2xl font-bold font-mono-num text-emerald-400 mt-1">
                    +${todayMaxProfitUsd.toFixed(2)}/oz
                  </div>
                  <div className="text-xs text-slate-300 font-mono-num mt-1">
                    ทอง {goldPurity}% ≈ +{todayMaxProfitThb.toLocaleString()} บ./{unitLabel}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Overview Tab: Main Chart + Live Signal + Daily Optimal Table */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
                {/* Main Candlestick Chart Container */}
                <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
                  {/* Workspace Chart Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0D131F]">
                    {/* Timeframes */}
                    <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
                      {(['15m', '1h', '4h', '1d'] as Timeframe[]).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setTimeframe(tf)}
                          className={`px-2.5 py-1 text-xs font-mono-num rounded transition-colors whitespace-nowrap ${
                            timeframe === tf
                              ? 'bg-amber-500 text-slate-950 font-semibold'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {tf.toUpperCase()}
                        </button>
                      ))}
                    </div>

                    {/* Indicator & Overlay Toggles */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowOptimalPins((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                          showOptimalPins
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        จุดซื้อ-ขายสูงสุด (B/S)
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowEMA((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                          showEMA
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        EMA 9/21/50
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBB((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                          showBB
                            ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                            : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Bollinger
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSR((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                          showSR
                            ? 'bg-slate-700/60 border-slate-600 text-slate-100'
                            : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        แนวรับ-แนวต้าน
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSignalLines((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                          showSignalLines
                            ? 'bg-slate-700/60 border-slate-600 text-slate-100'
                            : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        เส้น TP/SL
                      </button>

                      {/* Sub-panel Switch */}
                      <div className="flex items-center gap-0.5 p-0.5 bg-[#0B0F17] border border-slate-800 rounded-md ml-1">
                        <button
                          type="button"
                          onClick={() => setSubIndicator('rsi')}
                          className={`px-2 py-1 text-[11px] font-mono-num rounded transition-colors ${
                            subIndicator === 'rsi'
                              ? 'bg-slate-800 text-amber-300 font-semibold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          RSI
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubIndicator('macd')}
                          className={`px-2 py-1 text-[11px] font-mono-num rounded transition-colors ${
                            subIndicator === 'macd'
                              ? 'bg-slate-800 text-amber-300 font-semibold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          MACD
                        </button>
                      </div>
                    </div>
                  </div>

                  {loading && candles.length === 0 ? (
                    <div className="h-[460px] flex items-center justify-center text-sm text-slate-400">
                      กำลังโหลดกราฟราคาทองคำ...
                    </div>
                  ) : (
                    <GoldChart
                      candles={candles}
                      indicators={indicators}
                      levels={levels}
                      optimalTrades={optimalTradesForChart}
                      selectedDateKey={selectedDateKey}
                      liveSignal={liveSignal}
                      timeframe={timeframe}
                      showEMA={showEMA}
                      showBB={showBB}
                      showSR={showSR}
                      showOptimalPins={showOptimalPins}
                      showSignalLines={showSignalLines}
                      subIndicator={subIndicator}
                    />
                  )}
                </div>

                {/* Right Live Trade Signal & Quick Paper Order Panel */}
                <TradeSignalPanel
                  signal={liveSignal}
                  usdThb={usdThb}
                  currentPrice={currentPrice}
                  goldPurity={goldPurity}
                  goldUnit={goldUnit}
                  onExecutePaperOrder={handleExecutePaperOrder}
                />
              </div>

              {/* Daily Optimal Buy & Sell Table */}
              <DailyOptimalTable
                summaries={dailySummaries}
                mode={optimalMode}
                onModeChange={setOptimalMode}
                selectedDateKey={selectedDateKey}
                onSelectDate={(key) => {
                  setSelectedDateKey(key);
                  if (key) setShowOptimalPins(true);
                }}
                spreadUsd={spreadUsd}
                usdThb={usdThb}
                goldPurity={goldPurity}
                goldUnit={goldUnit}
              />
            </>
          )}

          {/* Dedicated Daily Optimal Tab */}
          {activeTab === 'daily' && (
            <DailyOptimalTable
              summaries={dailySummaries}
              mode={optimalMode}
              onModeChange={setOptimalMode}
              selectedDateKey={selectedDateKey}
              onSelectDate={(key) => {
                setSelectedDateKey(key);
                if (key) {
                  setShowOptimalPins(true);
                  setActiveTab('overview');
                }
              }}
              spreadUsd={spreadUsd}
              usdThb={usdThb}
              goldPurity={goldPurity}
              goldUnit={goldUnit}
            />
          )}

          {/* Daily Actual Profit & Loss Tab */}
          {activeTab === 'pnl' && (
            <DailyActualPnLView
              entries={actualEntries}
              onAddEntry={(entry) => setActualEntries((prev) => [entry, ...prev])}
              onImportPaperTrades={(imported) =>
                setActualEntries((prev) => [...imported, ...prev])
              }
              onDeleteEntry={(id) =>
                setActualEntries((prev) => prev.filter((item) => item.id !== id))
              }
              onClearAllEntries={() => setActualEntries([])}
              closedPaperPositions={closedPaperPositions}
              optimalSummaries={dailySummaries}
              currentPrice={currentPrice}
              usdThb={usdThb}
            />
          )}

          {/* Paper Trading Portfolio Tab */}
          {activeTab === 'paper' && (
            <PaperTradingView
              positions={positions}
              currentPrice={currentPrice}
              usdThb={usdThb}
              onClosePosition={handleClosePosition}
              onResetPortfolio={handleResetPortfolio}
            />
          )}

          {/* Thai Gold 96.5% / 99.99% Calculator Tab */}
          {activeTab === 'calculator' && (
            <ThaiGoldCalculator
              currentPrice={currentPrice}
              usdThb={usdThb}
              suggestedBuyPrice={suggestedTodayBuy}
              suggestedSellPrice={suggestedTodaySell}
              defaultPurity={goldPurity}
              defaultUnit={goldUnit}
            />
          )}
        </main>
      </div>
    </div>
  );
}
