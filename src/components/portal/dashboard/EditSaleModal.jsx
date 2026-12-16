import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useForgeLedgerContext } from '../../../context/ForgeContext';

export default function EditSaleModal({ sale, onClose }) {
  const { updateSale } = useForgeLedgerContext();
  const [draft, setDraft] = useState(() => ({
    ...sale,
    totalRevenue:
      sale.totalRevenue !== undefined && sale.totalRevenue !== null
        ? Math.round(Number(sale.totalRevenue) || 0)
        : Math.round((Number(sale.unitSell) || 0) * Math.max(1, Number(sale.qty) || 1))
  }));

  const parsedQty = Math.max(1, Number(draft.qty) || 1);
  const parsedTotal = Math.max(0, Math.round(Number(draft.totalRevenue) || 0));
  const parsedCost = Math.max(0, Number(draft.unitCost) || 0);
  const liveProfit = Math.round(parsedTotal - parsedCost * parsedQty);

  const handleQtyChange = (rawQty) => {
    const q = Math.max(1, Number(rawQty) || 1);
    const unit = Math.max(0, Number(draft.unitSell) || 0);
    setDraft((prev) => ({
      ...prev,
      qty: rawQty,
      totalRevenue: Math.round(unit * q)
    }));
  };

  const handleUnitSellChange = (rawUnit) => {
    const unit = Math.max(0, Number(rawUnit) || 0);
    setDraft((prev) => ({
      ...prev,
      unitSell: rawUnit,
      totalRevenue: Math.round(unit * parsedQty)
    }));
  };

  const handleTotalRevenueChange = (rawTotal) => {
    const total = Math.max(0, Number(rawTotal) || 0);
    const unit = Math.round((total / parsedQty) * 100) / 100;
    setDraft((prev) => ({
      ...prev,
      totalRevenue: rawTotal,
      unitSell: unit
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateSale(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="bg-[#18181b] border border-zinc-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-base font-serif font-bold text-amber-200">Edit Sale Entry</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded bg-zinc-900 text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Item Sold</label>
            <input
              type="text"
              value={draft.itemName}
              onChange={(e) => setDraft({ ...draft, itemName: e.target.value })}
              className="w-full px-3 py-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-zinc-400 mb-1">Quantity</label>
              <input
                type="number"
                min="1"
                value={draft.qty}
                onChange={(e) => handleQtyChange(e.target.value)}
                className="w-full px-2.5 py-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Unit Sell (g)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={draft.unitSell}
                onChange={(e) => handleUnitSellChange(e.target.value)}
                className="w-full px-2.5 py-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-200 font-semibold focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Total Sale (g)</label>
              <input
                type="number"
                min="0"
                value={draft.totalRevenue}
                onChange={(e) => handleTotalRevenueChange(e.target.value)}
                className="w-full px-2.5 py-2 rounded bg-zinc-950 border border-amber-500/45 text-amber-300 font-bold focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Unit Cost (g)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={draft.unitCost}
                onChange={(e) => setDraft({ ...draft, unitCost: e.target.value })}
                className="w-full px-2.5 py-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-200 focus:outline-none"
              />
            </div>
          </div>

          <div className="px-3 py-2 rounded-lg bg-zinc-950/80 border border-zinc-800 flex items-center justify-between text-[11px] tabular-nums">
            <span className="text-zinc-400">Net Profit Preview</span>
            <span className={`font-bold ${liveProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {liveProfit >= 0 ? '+' : ''}
              {liveProfit.toLocaleString()}g
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-zinc-400 mb-1">Buyer Name</label>
              <input
                type="text"
                value={draft.customer}
                onChange={(e) => setDraft({ ...draft, customer: e.target.value })}
                className="w-full px-3 py-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Date</label>
              <input
                type="date"
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className="w-full px-3 py-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-100 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-zinc-900 text-xs text-zinc-400 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
