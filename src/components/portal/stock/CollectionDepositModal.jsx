import React, { useState, useMemo } from 'react';
import {
  Anvil,
  Axe,
  Crosshair,
  PackagePlus,
  Pickaxe,
  Scissors,
  Shield,
  Sparkles,
  X
} from 'lucide-react';
import {
  COLLECTION_PROFESSION_IDS,
  PROFESSION_BY_ID,
  PROFESSION_COLLECTION_MAP,
  getHeldCollectionProfessions,
  getMaterialsForProfessions
} from '../../../data/professions';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';
import Modal from '../../common/Modal';

const PROF_ICON_MAP = {
  Pickaxe,
  Axe,
  Crosshair,
  Anvil,
  Scissors,
  Shield
};

function ProfessionIcon({ iconName, className = 'w-4 h-4' }) {
  const Icon = PROF_ICON_MAP[iconName] || Sparkles;
  return <Icon className={className} />;
}

export default function CollectionDepositModal({
  initialMemberKey = '',
  initialProfessionId = '',
  onClose
}) {
  const {
    managedUsers,
    smithProfiles,
    resolvedMaterials,
    depositCollectionBatch
  } = useForgeLedgerContext();
  const { activeUserRecord, workerProfile } = useForgeAuth();

  // Build list of guild members who hold at least one collection profession
  const collectorMembers = useMemo(() => {
    const list = [];
    (managedUsers || []).forEach((u) => {
      const held = getHeldCollectionProfessions(u.professions);
      if (held.length > 0) {
        list.push({
          key: `user:${u.id}`,
          name: u.displayName || u.username || 'Guild Member',
          held
        });
      }
    });
    (smithProfiles || []).forEach((p) => {
      const held = getHeldCollectionProfessions(p.professions);
      if (held.length > 0) {
        list.push({
          key: `roster:${p.id}`,
          name: p.name,
          held
        });
      }
    });
    return list;
  }, [managedUsers, smithProfiles]);

  const defaultMemberKey = useMemo(() => {
    if (initialMemberKey && collectorMembers.some((m) => m.key === initialMemberKey)) {
      return initialMemberKey;
    }
    if (activeUserRecord) {
      const own = collectorMembers.find((m) => m.key === `user:${activeUserRecord.id}`);
      if (own) return own.key;
    }
    return collectorMembers[0]?.key || '';
  }, [initialMemberKey, activeUserRecord, collectorMembers]);

  const [selectedMemberKey, setSelectedMemberKey] = useState(defaultMemberKey);
  const selectedMember = useMemo(
    () => collectorMembers.find((m) => m.key === selectedMemberKey) || null,
    [collectorMembers, selectedMemberKey]
  );

  // Active profession filter: 'all_held' | '<professionId>'
  const [selectedProfFilter, setSelectedProfFilter] = useState(() => {
    if (initialProfessionId && PROFESSION_COLLECTION_MAP[initialProfessionId]) {
      return initialProfessionId;
    }
    return 'all_held';
  });

  // Quantities map: matId -> number
  const [quantities, setQuantities] = useState({});

  const activeProfessionIds = useMemo(() => {
    if (selectedProfFilter !== 'all_held' && PROFESSION_COLLECTION_MAP[selectedProfFilter]) {
      return [selectedProfFilter];
    }
    if (selectedMember && selectedMember.held.length > 0) {
      return selectedMember.held.map((p) => p.id);
    }
    return ['miner'];
  }, [selectedProfFilter, selectedMember]);

  const visibleMaterials = useMemo(
    () => getMaterialsForProfessions(activeProfessionIds, resolvedMaterials),
    [activeProfessionIds, resolvedMaterials]
  );

  const groupedMaterials = useMemo(() => {
    const groups = [];
    const map = {};
    visibleMaterials.forEach((m) => {
      if (!map[m.category]) {
        map[m.category] = { category: m.category, items: [] };
        groups.push(map[m.category]);
      }
      map[m.category].items.push(m);
    });
    return groups;
  }, [visibleMaterials]);

  const activeProfessionMeta = useMemo(() => {
    if (activeProfessionIds.length === 1) {
      return PROFESSION_BY_ID[activeProfessionIds[0]] || null;
    }
    return selectedMember?.held?.[0] || PROFESSION_BY_ID.miner;
  }, [activeProfessionIds, selectedMember]);

  const depositSummary = useMemo(() => {
    const entries = Object.entries(quantities)
      .map(([matId, qty]) => ({ matId, qty: Math.max(0, Math.floor(Number(qty) || 0)) }))
      .filter((e) => e.qty > 0);
    const totalUnits = entries.reduce((s, e) => s + e.qty, 0);
    return { entries, totalUnits, itemCount: entries.length };
  }, [quantities]);

  const bumpQty = (matId, delta) => {
    setQuantities((prev) => {
      const next = Math.max(0, (Number(prev[matId]) || 0) + delta);
      if (next === 0) {
        const { [matId]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [matId]: next };
    });
  };

  const setQtyDirect = (matId, rawVal) => {
    const val = Math.max(0, Math.floor(Number(rawVal) || 0));
    setQuantities((prev) => {
      if (val === 0) {
        const { [matId]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [matId]: val };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (depositSummary.itemCount === 0) return;

    const collectorName =
      selectedMember?.name || activeUserRecord?.displayName || workerProfile?.name || '';
    const professionLabel =
      activeProfessionIds.length === 1
        ? PROFESSION_BY_ID[activeProfessionIds[0]]?.name || ''
        : activeProfessionIds
            .map((id) => PROFESSION_BY_ID[id]?.name)
            .filter(Boolean)
            .join(' & ');

    const ok = depositCollectionBatch({
      entries: depositSummary.entries,
      collectorName,
      professionLabel
    });
    if (ok) onClose();
  };

  const headerTitle =
    activeProfessionIds.length === 1 && activeProfessionMeta
      ? `${activeProfessionMeta.name} Collection Haul`
      : 'Deposit Collection Haul';

  const headerSubtitle = activeProfessionIds
    .map((id) => {
      const p = PROFESSION_BY_ID[id];
      const c = PROFESSION_COLLECTION_MAP[id];
      return p && c ? `${p.name} (${c.shortLabel})` : null;
    })
    .filter(Boolean)
    .join('  •  ');

  return (
    <Modal
      title={headerTitle}
      subtitle={headerSubtitle || 'Add gathered resources straight into the Skyforge Vault.'}
      icon={
        <ProfessionIcon
          iconName={activeProfessionMeta?.icon || 'Pickaxe'}
          className="w-4 h-4 text-amber-400"
        />
      }
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        {/* Top Controls: Collector + Profession Filter */}
        <div className="px-4 sm:px-5 py-3 bg-zinc-950/75 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedMember && selectedMember.held.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedProfFilter('all_held')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  selectedProfFilter === 'all_held'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100'
                }`}
              >
                All Held ({selectedMember.held.length})
              </button>
            )}

            {(selectedMember ? selectedMember.held : COLLECTION_PROFESSION_IDS.map((id) => ({
              ...PROFESSION_BY_ID[id],
              collection: PROFESSION_COLLECTION_MAP[id]
            }))).map((prof) => {
              const isActive =
                selectedProfFilter === prof.id ||
                (selectedProfFilter === 'all_held' &&
                  selectedMember?.held.length === 1 &&
                  selectedMember.held[0].id === prof.id);
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => setSelectedProfFilter(prof.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100'
                  }`}
                >
                  <ProfessionIcon iconName={prof.icon} className="w-3 h-3" />
                  <span>{prof.name}</span>
                  {prof.rank ? (
                    <span className="opacity-75 text-[10px]">R{prof.rank}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {collectorMembers.length > 1 && (
            <select
              aria-label="Collector profile"
              value={selectedMember?.key || ''}
              onChange={(e) => {
                setSelectedMemberKey(e.target.value);
                setSelectedProfFilter('all_held');
              }}
              className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-200 focus:outline-none focus:border-amber-500/60 cursor-pointer"
            >
              {collectorMembers.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Scrollable Resource Entry List */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {groupedMaterials.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
              No matching vault materials found for this profession.
            </div>
          ) : (
            groupedMaterials.map(({ category, items }) => (
              <div
                key={category}
                className="rounded-xl border border-zinc-800/90 bg-zinc-950/50 overflow-hidden"
              >
                <div className="px-3.5 py-2 bg-zinc-900/75 border-b border-zinc-800/80 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  {category}
                </div>
                <div className="divide-y divide-zinc-800/60">
                  {items.map((mat) => {
                    const addQty = Number(quantities[mat.id]) || 0;
                    const curStock = Number(mat.stock) || 0;
                    return (
                      <div
                        key={mat.id}
                        className={`px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 transition-colors ${
                          addQty > 0 ? 'bg-emerald-500/[0.06]' : 'hover:bg-zinc-900/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-100 truncate">
                            {mat.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 tabular-nums">
                            In vault: <span className="text-zinc-300">{curStock}</span>
                            {addQty > 0 && (
                              <span className="text-emerald-400 font-semibold">
                                {' '}
                                → {curStock + addQty}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {[1, 10, 50].map((step) => (
                            <button
                              key={step}
                              type="button"
                              onClick={() => bumpQty(mat.id, step)}
                              className="px-2 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-amber-200 cursor-pointer tabular-nums"
                            >
                              +{step}
                            </button>
                          ))}
                          <input
                            type="number"
                            min="0"
                            value={addQty === 0 ? '' : addQty}
                            placeholder="0"
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setQtyDirect(mat.id, e.target.value)}
                            className={`w-16 py-1 px-2 rounded-md border text-center text-xs font-bold tabular-nums focus:outline-none ${
                              addQty > 0
                                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                                : 'bg-zinc-900 border-zinc-800 focus:border-amber-500 text-zinc-100'
                            }`}
                          />
                          {addQty > 0 && (
                            <button
                              type="button"
                              onClick={() => setQtyDirect(mat.id, 0)}
                              title="Clear"
                              className="p-1 text-zinc-500 hover:text-red-300 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/70 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-zinc-400 tabular-nums">
            {depositSummary.itemCount > 0 ? (
              <>
                Ready to add{' '}
                <strong className="text-emerald-300">
                  +{depositSummary.totalUnits.toLocaleString()} units
                </strong>{' '}
                ({depositSummary.itemCount}{' '}
                {depositSummary.itemCount === 1 ? 'resource' : 'resources'}) — no gold spent
              </>
            ) : (
              'Tap +1 / +10 / +50 or type how much you collected.'
            )}
          </div>

          <div className="flex items-center gap-2">
            {depositSummary.itemCount > 0 && (
              <button
                type="button"
                onClick={() => setQuantities({})}
                className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="submit"
              disabled={depositSummary.itemCount === 0}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                depositSummary.itemCount > 0
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer shadow-sm shadow-emerald-500/20'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>Deposit to Vault</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
