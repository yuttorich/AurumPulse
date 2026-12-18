import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

type Timeframe = '15m' | '1h' | '4h' | '1d';

const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
};

function generateRealisticGoldCandles(timeframe: Timeframe, count: number): Candle[] {
  const stepSec = TIMEFRAME_SECONDS[timeframe];
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = nowSec - (nowSec % stepSec);
  const candles: Candle[] = [];

  // Deterministic-seeded pseudo-random generator based on candle timestamp
  // so refreshing yields consistent historical candles while extending cleanly to live time.
  const pseudoRand = (seed: number) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  let price = 2664.5;
  const startSec = alignedEnd - count * stepSec;

  for (let i = 0; i <= count; i++) {
    const t = startSec + i * stepSec;
    const date = new Date(t * 1000);
    const utcHour = date.getUTCHours();

    // Realistic intraday gold volatility: Asian session quiet, London/NY overlap volatile
    const isLondonOrNY = utcHour >= 7 && utcHour <= 20;
    const baseVol =
      timeframe === '15m' ? 2.4 : timeframe === '1h' ? 5.2 : timeframe === '4h' ? 11.5 : 22.0;
    const sessionMultiplier = isLondonOrNY ? 1.35 : 0.72;
    const vol = baseVol * sessionMultiplier;

    // Multi-day wave + intraday mean-reversion + trend cycles
    const macroWave = Math.sin(t / 172800) * 1.15 + Math.cos(t / 43200) * 0.75;
    const r1 = pseudoRand(t + 1);
    const r2 = pseudoRand(t + 2);
    const r3 = pseudoRand(t + 3);
    const r4 = pseudoRand(t + 4);

    const drift = (r1 - 0.485) * vol * 1.45 + macroWave * (vol * 0.12);
    const open = Number(price.toFixed(2));
    const close = Number(Math.max(2450, Math.min(2950, open + drift)).toFixed(2));

    const bodyTop = Math.max(open, close);
    const bodyBottom = Math.min(open, close);
    const upperWick = r2 * vol * 0.65;
    const lowerWick = r3 * vol * 0.65;

    const high = Number((bodyTop + upperWick).toFixed(2));
    const low = Number((bodyBottom - lowerWick).toFixed(2));
    const volume = Math.round((1200 + r4 * 3400) * sessionMultiplier);

    candles.push({ time: t, open, high, low, close, volume });
    price = close;
  }

  return candles;
}

async function fetchUsdThbRate(): Promise<number> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/THB=X?interval=1d&range=5d',
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        chart?: { result?: Array<{ meta?: { regularMarketPrice?: number } }> };
      };
      const rate = json.chart?.result?.[0]?.meta?.regularMarketPrice;
      if (typeof rate === 'number' && rate > 25 && rate < 45) {
        return Number(rate.toFixed(2));
      }
    }
  } catch {
    // Fallback below
  }
  return 34.45;
}

async function fetchExternalGoldCandles(
  timeframe: Timeframe
): Promise<{ candles: Candle[]; source: 'yahoo' | 'binance' | 'simulated' }> {
  const yahooIntervalMap: Record<Timeframe, { interval: string; range: string }> = {
    '15m': { interval: '15m', range: '14d' },
    '1h': { interval: '1h', range: '30d' },
    '4h': { interval: '1h', range: '60d' }, // aggregated to 4h if needed
    '1d': { interval: '1d', range: '6mo' },
  };

  // 1. Try Yahoo Finance GC=F (Gold Futures) or XAUUSD=X
  try {
    const { interval, range } = yahooIntervalMap[timeframe];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=${interval}&range=${range}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        chart?: {
          result?: Array<{
            timestamp?: number[];
            indicators?: {
              quote?: Array<{
                open?: Array<number | null>;
                high?: Array<number | null>;
                low?: Array<number | null>;
                close?: Array<number | null>;
                volume?: Array<number | null>;
              }>;
            };
          }>;
        };
      };
      const result = json.chart?.result?.[0];
      const timestamps = result?.timestamp ?? [];
      const quote = result?.indicators?.quote?.[0];
      if (timestamps.length > 30 && quote) {
        const rawCandles: Candle[] = [];
        for (let i = 0; i < timestamps.length; i++) {
          const o = quote.open?.[i];
          const h = quote.high?.[i];
          const l = quote.low?.[i];
          const c = quote.close?.[i];
          const v = quote.volume?.[i] ?? 1000;
          if (o != null && h != null && l != null && c != null) {
            rawCandles.push({
              time: timestamps[i],
              open: Number(o.toFixed(2)),
              high: Number(h.toFixed(2)),
              low: Number(l.toFixed(2)),
              close: Number(c.toFixed(2)),
              volume: Math.round(v),
            });
          }
        }
        if (rawCandles.length > 30) {
          if (timeframe === '4h') {
            const agg: Candle[] = [];
            for (let i = 0; i < rawCandles.length; i += 4) {
              const slice = rawCandles.slice(i, i + 4);
              if (slice.length === 0) continue;
              agg.push({
                time: slice[0].time,
                open: slice[0].open,
                high: Math.max(...slice.map((x) => x.high)),
                low: Math.min(...slice.map((x) => x.low)),
                close: slice[slice.length - 1].close,
                volume: slice.reduce((acc, x) => acc + x.volume, 0),
              });
            }
            return { candles: agg.slice(-300), source: 'yahoo' };
          }
          return { candles: rawCandles.slice(-450), source: 'yahoo' };
        }
      }
    }
  } catch {
    // Try Binance PAXGUSDT next
  }

  // 2. Try Binance PAXGUSDT (1 PAXG = 1 troy oz physical gold)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${timeframe}&limit=450`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const rows = (await res.json()) as Array<Array<string | number>>;
      if (Array.isArray(rows) && rows.length > 30) {
        const candles: Candle[] = rows.map((row) => ({
          time: Math.floor(Number(row[0]) / 1000),
          open: Number(Number(row[1]).toFixed(2)),
          high: Number(Number(row[2]).toFixed(2)),
          low: Number(Number(row[3]).toFixed(2)),
          close: Number(Number(row[4]).toFixed(2)),
          volume: Math.round(Number(row[5])),
        }));
        return { candles, source: 'binance' };
      }
    }
  } catch {
    // Fall back to deterministic high-precision gold generator
  }

  const countMap: Record<Timeframe, number> = {
    '15m': 480, // ~5 days of 15m candles
    '1h': 336, // 14 days of 1h candles
    '4h': 180, // 30 days of 4h candles
    '1d': 120, // 120 days of daily candles
  };

  return {
    candles: generateRealisticGoldCandles(timeframe, countMap[timeframe]),
    source: 'simulated',
  };
}

// Simple in-memory cache (15 seconds) so rapid timeframe switches or polling stay snappy
const marketCache = new Map<string, { expiresAt: number; payload: unknown }>();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/gold/candles', async (req, res) => {
    const rawTf = String(req.query.timeframe || '15m');
    const timeframe: Timeframe =
      rawTf === '15m' || rawTf === '1h' || rawTf === '4h' || rawTf === '1d' ? rawTf : '15m';

    const cached = marketCache.get(timeframe);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const [{ candles, source }, usdThb] = await Promise.all([
      fetchExternalGoldCandles(timeframe),
      fetchUsdThbRate(),
    ]);

    const payload = {
      symbol: 'XAU/USD',
      timeframe,
      source,
      usdThb,
      updatedAt: Date.now(),
      candles,
    };

    marketCache.set(timeframe, {
      expiresAt: Date.now() + 15000,
      payload,
    });

    res.json(payload);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
