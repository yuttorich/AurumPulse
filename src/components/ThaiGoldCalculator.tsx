import React, { useState } from 'react';
import { Calculator } from 'lucide-react';
import { GoldPurity, ThaiGoldUnit } from '../types/trading';
import { convertXauToThaiGold, getThaiUnitLabel } from '../lib/goldAnalysis';

interface ThaiGoldCalculatorProps {
  currentPrice: number;
  usdThb: number;
  suggestedBuyPrice: number;
  suggestedSellPrice: number;
  defaultPurity: GoldPurity;
  defaultUnit: ThaiGoldUnit;
}

export const ThaiGoldCalculator: React.FC<ThaiGoldCalculatorProps> = ({
  currentPrice,
  usdThb,
  suggestedBuyPrice,
  suggestedSellPrice,
  defaultPurity,
  defaultUnit,
}) => {
  const [purity, setPurity] = useState<GoldPurity>(defaultPurity);
  const [unit, setUnit] = useState<ThaiGoldUnit>(defaultUnit);
  const [buyXau, setBuyXau] = useState<string>(suggestedBuyPrice.toFixed(2));
  const [sellXau, setSellXau] = useState<string>(suggestedSellPrice.toFixed(2));
  const [qtyInput, setQtyInput] = useState<string>(defaultUnit === 'kg' ? '1' : defaultUnit === 'gram' ? '100' : '5');
  const [exchangeRate, setExchangeRate] = useState<string>(usdThb.toFixed(2));
  const [localSpreadThb, setLocalSpreadThb] = useState<string>(defaultPurity === '99.99' ? '50' : '100');

  const buyVal = parseFloat(buyXau) || 0;
  const sellVal = parseFloat(sellXau) || 0;
  const qty = parseFloat(qtyInput) || 0;
  const fx = parseFloat(exchangeRate) || usdThb;
  const spread = parseFloat(localSpreadThb) || 0;

  const unitLabel = getThaiUnitLabel(unit);
  const thaiBuyPerUnit = convertXauToThaiGold(buyVal, fx, purity, unit);
  const thaiSellPerUnit = convertXauToThaiGold(sellVal, fx, purity, unit);

  // Also calculate side-by-side comparison for 1 Baht weight of 96.5% vs 99.99%
  const compare965 = convertXauToThaiGold(currentPrice, fx, '96.5', 'baht');
  const compare9999Baht = convertXauToThaiGold(currentPrice, fx, '99.99', 'baht');
  const compare9999Kg = convertXauToThaiGold(currentPrice, fx, '99.99', 'kg');

  const netProfitPerUnit = thaiSellPerUnit - thaiBuyPerUnit - spread;
  const totalProfitThb = Math.round(netProfitPerUnit * qty);
  const totalCapitalThb = Math.round(thaiBuyPerUnit * qty);
  const roiPercent = totalCapitalThb > 0 ? (totalProfitThb / totalCapitalThb) * 100 : 0;

  const handlePurityChange = (nextPurity: GoldPurity) => {
    setPurity(nextPurity);
    if (nextPurity === '99.99') {
      setUnit('kg');
      setQtyInput('1');
      setLocalSpreadThb('2500');
    } else {
      setUnit('baht');
      setQtyInput('5');
      setLocalSpreadThb('100');
    }
  };

  const handleUnitChange = (nextUnit: ThaiGoldUnit) => {
    setUnit(nextUnit);
    if (nextUnit === 'kg') {
      setQtyInput('1');
      setLocalSpreadThb('2500');
    } else if (nextUnit === 'gram') {
      setQtyInput('50');
      setLocalSpreadThb('5');
    } else {
      setQtyInput('5');
      setLocalSpreadThb(purity === '99.99' ? '80' : '100');
    }
  };

  const fillTodayOptimal = () => {
    setBuyXau(suggestedBuyPrice.toFixed(2));
    setSellXau(suggestedSellPrice.toFixed(2));
    setExchangeRate(usdThb.toFixed(2));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <section className="bg-[#111827] border border-slate-800 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Calculator className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                เครื่องคำนวณกำไรทองคำแท่ง 96.5% และ 99.99% (LBMA)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                แปลงราคา XAU/USD เป็นราคาทองไทยทั้งหน่วยบาททอง (15.244 กรัม), กรัม และกิโลกรัม
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={fillTodayOptimal}
            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            ดึงจุดซื้อ-ขายสูงสุดวันนี้
          </button>
        </div>

        {/* Purity & Unit Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">ความบริสุทธิ์:</span>
            <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              {(['96.5', '99.99'] as GoldPurity[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePurityChange(p)}
                  className={`px-3 py-1 text-xs font-mono-num rounded transition-colors whitespace-nowrap ${
                    purity === p
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  ทอง {p}%
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">หน่วยน้ำหนัก:</span>
            <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'baht', label: 'บาททองคำ' },
                  { id: 'gram', label: 'กรัม' },
                  { id: 'kg', label: 'กิโลกรัม' },
                ] as Array<{ id: ThaiGoldUnit; label: string }>
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleUnitChange(u.id)}
                  className={`px-3 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                    unit === u.id
                      ? 'bg-slate-800 text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5">
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                ราคาเข้าซื้อ XAU/USD ($/oz) · ปัจจุบัน ${currentPrice.toFixed(2)}
              </label>
              <input
                type="number"
                step="0.1"
                value={buyXau}
                onChange={(e) => setBuyXau(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                ราคาขายทำกำไร XAU/USD ($/oz)
              </label>
              <input
                type="number"
                step="0.1"
                value={sellXau}
                onChange={(e) => setSellXau(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  จำนวน ({unitLabel})
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">USD/THB</label>
                <input
                  type="number"
                  step="0.05"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  ส่วนต่าง (บ./{unitLabel})
                </label>
                <input
                  type="number"
                  step="10"
                  value={localSpreadThb}
                  onChange={(e) => setLocalSpreadThb(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm font-mono-num text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div className="bg-[#0D131F] border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">ราคาทอง {purity}% ณ จุดซื้อ</span>
                <span className="font-mono-num font-semibold text-emerald-400">
                  {thaiBuyPerUnit.toLocaleString()} บ./{unitLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ราคาทอง {purity}% ณ จุดขาย</span>
                <span className="font-mono-num font-semibold text-amber-400">
                  {thaiSellPerUnit.toLocaleString()} บ./{unitLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">
                  เงินลงทุนรวม ({qty} {unitLabel})
                </span>
                <span className="font-mono-num text-slate-200">
                  {totalCapitalThb.toLocaleString()} บาท
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800">
              <div className="text-xs text-slate-400">
                กำไรสุทธิคาดการณ์ (หลังหักส่วนต่างซื้อ-ขาย)
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <div
                  className={`text-2xl font-bold font-mono-num ${
                    totalProfitThb >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {totalProfitThb >= 0 ? '+' : ''}
                  {totalProfitThb.toLocaleString()} บาท
                </div>
                <div className="text-sm font-mono-num text-slate-300">
                  ({roiPercent >= 0 ? '+' : ''}
                  {roiPercent.toFixed(2)}%)
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Side-by-Side 96.5% vs 99.99% Reference Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-[#111827] border border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
        <div className="p-4">
          <div className="text-xs text-slate-400">ทองคำแท่ง 96.5% (ต่อ 1 บาท)</div>
          <div className="text-lg font-semibold font-mono-num text-slate-100 mt-1">
            {compare965.toLocaleString()} บาท
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">เนื้อทองบริสุทธิ์ 14.71 กรัม</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-400">ทองคำแท่ง 99.99% (ต่อ 1 บาท)</div>
          <div className="text-lg font-semibold font-mono-num text-amber-400 mt-1">
            {compare9999Baht.toLocaleString()} บาท
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">สูงกว่า 96.5% ประมาณ +3.62%</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-400">ทองคำแท่ง 99.99% (ต่อ 1 กิโลกรัม)</div>
          <div className="text-lg font-semibold font-mono-num text-amber-300 mt-1">
            {compare9999Kg.toLocaleString()} บาท
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">มาตรฐานเทรดออนไลน์สากล (32.15 oz)</div>
        </div>
      </section>
    </div>
  );
};
