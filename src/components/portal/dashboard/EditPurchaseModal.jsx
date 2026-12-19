import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useForgeLedgerContext } from '../../../context/ForgeContext';

export default function EditPurchaseModal({ purchase, onClose }) {
  const { managedUsers, updatePurchase } = useForgeLedgerContext();
  const [draft, setDraft] = useState({
    ...purchase,
    recordedByUserId: purchase.recordedByUserId || '',
    recordedByName: purchase.recordedByName || ''
  });

  const handleMemberChange = (nextUserId) => {
    if (!nextUserId) {
      setDraft((prev) => ({ ...prev, recordedByUserId: '', recordedByName: '' }));
      return;
    }
    const matched = managedUsers.find((u) => u.id === nextUserId);
    setDraft((prev) => ({
      ...prev,
      recordedByUserId: nextUserId,
      recordedByName: matched?.displayName || prev.recordedByName || ''
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updatePurchase(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="bg-[#0f0f12] border border-white/[0.09] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl shadow-black/80"
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
          <h3 className="text-base font-semibold tracking-tight text-zinc-50">
            Edit Purchase Entry
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Item Purchased</label>
            <input
              type="text"
              value={draft.itemName}
              onChange={(e) => setDraft({ ...draft, itemName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-zinc-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-zinc-400 mb-1">Quantity</label>
              <input
                type="number"
                min="1"
                value={draft.qty}
                onChange={(e) => setDraft({ ...draft, qty: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-zinc-100 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Unit Cost Paid (g)</label>
              <input
                type="number"
                min="0"
                value={draft.unitCost}
                onChange={(e) => setDraft({ ...draft, unitCost: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-rose-300 font-semibold focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-zinc-400 mb-1">Seller / Supplier</label>
              <input
                type="text"
                value={draft.supplier}
                onChange={(e) => setDraft({ ...draft, supplier: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-zinc-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Date</label>
              <input
                type="date"
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-zinc-100 focus:outline-none"
              />
            </div>
          </div>

          {managedUsers.length > 0 && (
            <div>
              <label className="block text-zinc-400 mb-1">Logged By Member</label>
              <select
                value={draft.recordedByUserId}
                onChange={(e) => handleMemberChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-zinc-100 focus:outline-none"
              >
                <option value="" className="bg-[#0f0f12]">
                  Unassigned{draft.recordedByName && !draft.recordedByUserId ? ` (${draft.recordedByName})` : ''}
                </option>
                {managedUsers.map((u) => (
                  <option key={u.id} value={u.id} className="bg-[#0f0f12]">
                    {u.displayName} (@{u.username})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-zinc-300 cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer transition-colors"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
