import React, { useState, useMemo, useEffect } from 'react';
import {
  Anvil,
  Axe,
  BicepsFlexed,
  CookingPot,
  Crosshair,
  FlaskConical,
  Leaf,
  Pickaxe,
  Plus,
  Scissors,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Target,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import {
  COMBAT_SKILLS,
  PROFESSIONS,
  COMBAT_SKILL_BY_ID,
  PROFESSION_BY_ID,
  MAX_PROFESSION_RANK,
  getHeldCollectionProfessions,
  normalizeMemberProfessions
} from '../../../data/professions';
import { useForgeAuth, useForgeLedgerContext } from '../../../context/ForgeContext';

const ICON_MAP = {
  Sword,
  Swords,
  Target,
  BicepsFlexed,
  Shield,
  Pickaxe,
  Anvil,
  CookingPot,
  Leaf,
  FlaskConical,
  Axe,
  Scissors,
  Crosshair,
  Sparkles
};

function DiamondMedallion({ iconName, active = false, size = 'md' }) {
  const Icon = ICON_MAP[iconName] || Sparkles;
  const boxCls = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div
      className={`${boxCls} rotate-45 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
        active
          ? 'bg-amber-500/20 border-amber-400/75 text-amber-200 shadow-sm shadow-amber-500/20'
          : 'bg-zinc-900/90 border-zinc-700/80 text-zinc-400'
      }`}
    >
      <Icon className={`${iconCls} -rotate-45`} />
    </div>
  );
}

export default function ProfessionsPanel({ onOpenCollectionHaul }) {
  const {
    managedUsers,
    smithProfiles,
    addSmithProfile,
    updateMemberProfessions
  } = useForgeLedgerContext();
  const {
    activeUserRecord,
    canEditStock,
    effectiveAdminUnlocked
  } = useForgeAuth();

  // Unified member directory combining Guild Accounts & Smith Roster
  const allMembers = useMemo(() => {
    const users = (managedUsers || []).map((u) => ({
      key: `user:${u.id}`,
      memberType: 'user',
      id: u.id,
      name: u.displayName || u.username || 'Guild Member',
      subtitle: `@${u.username} • ${u.role || 'smith'}`,
      isOnline: u.isOnline !== false,
      professions: normalizeMemberProfessions(u.professions)
    }));
    const roster = (smithProfiles || []).map((p) => ({
      key: `roster:${p.id}`,
      memberType: 'roster',
      id: p.id,
      name: p.name,
      subtitle: p.title || 'Skyforge Smith',
      isOnline: p.isOnline !== false,
      professions: normalizeMemberProfessions(p.professions)
    }));
    return [...users, ...roster];
  }, [managedUsers, smithProfiles]);

  const defaultSelectedKey = useMemo(() => {
    if (activeUserRecord) return `user:${activeUserRecord.id}`;
    return allMembers[0]?.key || '';
  }, [activeUserRecord, allMembers]);

  const [selectedMemberKey, setSelectedMemberKey] = useState(defaultSelectedKey);
  const [focusedEntry, setFocusedEntry] = useState({ kind: 'profession', id: 'blacksmith' });
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberTitle, setNewMemberTitle] = useState('Companion Smith');

  useEffect(() => {
    if (!selectedMemberKey && defaultSelectedKey) {
      setSelectedMemberKey(defaultSelectedKey);
    } else if (
      selectedMemberKey &&
      allMembers.length > 0 &&
      !allMembers.some((m) => m.key === selectedMemberKey)
    ) {
      setSelectedMemberKey(defaultSelectedKey || allMembers[0].key);
    }
  }, [selectedMemberKey, defaultSelectedKey, allMembers]);

  const selectedMember = useMemo(
    () => allMembers.find((m) => m.key === selectedMemberKey) || null,
    [allMembers, selectedMemberKey]
  );

  const canEditSelectedMember = useMemo(() => {
    if (!selectedMember) return false;
    if (effectiveAdminUnlocked || canEditStock) return true;
    return Boolean(
      activeUserRecord &&
        selectedMember.memberType === 'user' &&
        selectedMember.id === activeUserRecord.id
    );
  }, [selectedMember, effectiveAdminUnlocked, canEditStock, activeUserRecord]);

  const canAddRosterMember = effectiveAdminUnlocked || canEditStock;

  const currentHeld = selectedMember?.professions?.held || {};
  const currentCombat = selectedMember?.professions?.combat || {};
  const heldList = Object.entries(currentHeld);
  const selectedCollectionProfs = useMemo(
    () => getHeldCollectionProfessions(selectedMember?.professions),
    [selectedMember]
  );

  const setSkillRank = (kind, id, rank) => {
    if (!selectedMember || !canEditSelectedMember) return;
    const next = {
      held: { ...currentHeld },
      combat: { ...currentCombat }
    };
    const bucket = kind === 'combat' ? next.combat : next.held;
    if (!rank || rank <= 0) {
      delete bucket[id];
    } else {
      bucket[id] = Math.min(MAX_PROFESSION_RANK, Math.max(1, rank));
    }
    updateMemberProfessions(selectedMember.memberType, selectedMember.id, next);
  };

  const handleCardClick = (kind, id) => {
    setFocusedEntry({ kind, id });
    if (!selectedMember || !canEditSelectedMember) return;
    const bucket = kind === 'combat' ? currentCombat : currentHeld;
    if (!bucket[id]) {
      setSkillRank(kind, id, 1);
    }
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!canAddRosterMember) return;
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    if (addSmithProfile({ name: trimmed, title: newMemberTitle })) {
      setNewMemberName('');
      setShowAddMember(false);
    }
  };

  // Auto-select newly added member if none was selected
  useEffect(() => {
    if (!selectedMember && allMembers.length > 0) {
      setSelectedMemberKey(allMembers[allMembers.length - 1].key);
    }
  }, [selectedMember, allMembers]);

  // Guild-wide profession directory: professionId -> [{ member, rank }]
  const guildCoverageByProfession = useMemo(() => {
    const map = {};
    PROFESSIONS.forEach((p) => {
      map[p.id] = [];
    });
    allMembers.forEach((member) => {
      Object.entries(member.professions.held).forEach(([profId, rank]) => {
        if (map[profId]) {
          map[profId].push({ member, rank });
        }
      });
    });
    Object.values(map).forEach((list) => list.sort((a, b) => b.rank - a.rank));
    return map;
  }, [allMembers]);

  const focusedMeta =
    focusedEntry.kind === 'combat'
      ? COMBAT_SKILL_BY_ID[focusedEntry.id]
      : PROFESSION_BY_ID[focusedEntry.id];
  const focusedRank =
    focusedEntry.kind === 'combat'
      ? currentCombat[focusedEntry.id] || 0
      : currentHeld[focusedEntry.id] || 0;

  return (
    <div className="space-y-4">
      {/* Top Member Selector Bar */}
      <div className="bg-[#18181b] border border-zinc-800/90 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200">
              Companion Professions &amp; Combat Skills
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Track each member&apos;s held professions and combat skill ranks across Jorrvaskr.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allMembers.length > 0 && (
              <select
                aria-label="Select member profile"
                value={selectedMember?.key || ''}
                onChange={(e) => setSelectedMemberKey(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-amber-500/60 cursor-pointer"
              >
                {managedUsers.length > 0 && (
                  <optgroup label="Guild Accounts">
                    {allMembers
                      .filter((m) => m.memberType === 'user')
                      .map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.name} ({Object.keys(m.professions.held).length} held)
                        </option>
                      ))}
                  </optgroup>
                )}
                {smithProfiles.length > 0 && (
                  <optgroup label="Skyforge Roster">
                    {allMembers
                      .filter((m) => m.memberType === 'roster')
                      .map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.name} ({Object.keys(m.professions.held).length} held)
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            )}

            {canEditStock && selectedMember && selectedCollectionProfs.length > 0 && onOpenCollectionHaul && (
              <button
                type="button"
                onClick={() => onOpenCollectionHaul({ memberKey: selectedMember.key })}
                title={`Deposit resources gathered by ${selectedMember.name}`}
                className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/45 text-sky-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {(() => {
                  const Icon = ICON_MAP[selectedCollectionProfs[0].icon] || Pickaxe;
                  return <Icon className="w-3.5 h-3.5 text-sky-300" />;
                })()}
                <span>
                  Log {selectedCollectionProfs.length === 1 ? selectedCollectionProfs[0].name : ''} Haul
                </span>
              </button>
            )}

            {canAddRosterMember && (
              <button
                type="button"
                onClick={() => setShowAddMember((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showAddMember
                    ? 'bg-zinc-900 border border-zinc-700 text-zinc-200'
                    : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                }`}
              >
                {showAddMember ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Member</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Inline Quick-Add Member Form */}
        {(showAddMember || allMembers.length === 0) && canAddRosterMember && (
          <form
            onSubmit={handleAddMember}
            className="p-3 rounded-lg bg-zinc-950/85 border border-zinc-800 grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="Character / Companion name (e.g. Vilkas, Eorlund)..."
              className="sm:col-span-5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
            <input
              type="text"
              value={newMemberTitle}
              onChange={(e) => setNewMemberTitle(e.target.value)}
              placeholder="Rank / Title"
              className="sm:col-span-4 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
            <button
              type="submit"
              disabled={!newMemberName.trim()}
              className={`sm:col-span-3 px-3 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
                newMemberName.trim()
                  ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add to Roster</span>
            </button>
          </form>
        )}

        {/* Quick Member Chips when multiple members exist */}
        {allMembers.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {allMembers.map((member) => {
              const active = member.key === selectedMember?.key;
              const heldNames = Object.keys(member.professions.held)
                .map((id) => PROFESSION_BY_ID[id]?.name)
                .filter(Boolean);
              return (
                <button
                  key={member.key}
                  type="button"
                  onClick={() => setSelectedMemberKey(member.key)}
                  className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/55 text-amber-200 font-semibold'
                      : 'bg-zinc-950/75 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      member.isOnline ? 'bg-emerald-400' : 'bg-zinc-600'
                    }`}
                  />
                  <span>{member.name}</span>
                  {heldNames.length > 0 && (
                    <span className="text-[10px] text-zinc-400">
                      ({heldNames.slice(0, 2).join(' / ')})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Skyrim-Inspired Professions Window */}
      <div className="bg-[#14161c] border border-zinc-800 rounded-xl overflow-hidden shadow-xl shadow-black/30">
        {/* Top Window Bar (matching screenshot header + HELD diamond badges) */}
        <div className="px-5 py-3.5 bg-[#101218] border-b border-zinc-800/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <DiamondMedallion iconName="Anvil" active size="sm" />
            <div>
              <div className="text-base font-serif font-bold text-zinc-100 leading-tight">
                Professions
              </div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                {selectedMember ? (
                  <>
                    <span className="text-amber-200 font-semibold">{selectedMember.name}</span>
                    {' • '}
                    <span>{selectedMember.subtitle}</span>
                  </>
                ) : (
                  'Add a guild member above to assign professions'
                )}
              </div>
            </div>
          </div>

          {/* HELD Diamond Medallions */}
          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Held
            </span>
            {heldList.length === 0 ? (
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rotate-45 rounded-[4px] border border-dashed border-zinc-700/80 bg-zinc-900/50" />
                <span className="w-7 h-7 rotate-45 rounded-[4px] border border-dashed border-zinc-700/80 bg-zinc-900/50" />
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                {heldList.map(([profId, rank]) => {
                  const meta = PROFESSION_BY_ID[profId];
                  if (!meta) return null;
                  return (
                    <button
                      key={profId}
                      type="button"
                      onClick={() => setFocusedEntry({ kind: 'profession', id: profId })}
                      title={`${meta.name} — Rank ${rank}/${MAX_PROFESSION_RANK}`}
                      className="cursor-pointer hover:scale-105 transition-transform"
                    >
                      <DiamondMedallion iconName={meta.icon} active size="sm" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Body: Left Skills & Professions Grid | Right Inspector + Guild Coverage */}
        <div className="grid grid-cols-1 xl:grid-cols-12">
          {/* Left: Combat Skills + Professions Cards */}
          <div className="xl:col-span-8 p-5 space-y-5 border-b xl:border-b-0 xl:border-r border-zinc-800/80">
            {/* COMBAT SKILLS */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  ◆ Combat Skills
                </span>
                <div className="flex-1 h-px bg-zinc-800/90" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {COMBAT_SKILLS.map((skill) => {
                  const rank = currentCombat[skill.id] || 0;
                  const isActive = rank > 0;
                  const isFocused =
                    focusedEntry.kind === 'combat' && focusedEntry.id === skill.id;

                  return (
                    <div
                      key={skill.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleCardClick('combat', skill.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleCardClick('combat', skill.id);
                        }
                      }}
                      className={`relative p-3 rounded-lg border flex flex-col items-center text-center gap-2 transition-all cursor-pointer select-none ${
                        isActive
                          ? 'bg-amber-500/[0.11] border-amber-500/60 shadow-inner shadow-amber-500/10'
                          : isFocused
                          ? 'bg-zinc-900/90 border-zinc-600'
                          : 'bg-[#191c24]/85 border-zinc-800/90 hover:border-zinc-700 hover:bg-zinc-900/80'
                      }`}
                    >
                      {/* Top-right corner triangle notch when active (matches screenshot) */}
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute top-0 right-0 w-0 h-0 border-t-[14px] border-l-[14px] border-t-amber-300 border-l-transparent rounded-tr-[6px]"
                        />
                      )}

                      <div className="mt-1">
                        <DiamondMedallion iconName={skill.icon} active={isActive} />
                      </div>

                      <div>
                        <div
                          className={`text-xs font-serif font-bold ${
                            isActive ? 'text-amber-100' : 'text-zinc-200'
                          }`}
                        >
                          {skill.name}
                        </div>
                        <div
                          className={`text-[10px] uppercase tracking-wider mt-0.5 tabular-nums ${
                            isActive ? 'text-amber-300 font-semibold' : 'text-zinc-500'
                          }`}
                        >
                          {isActive ? `Rank ${rank} / ${skill.maxRank}` : `${skill.maxRank} Ranks`}
                        </div>
                      </div>

                      {isActive && canEditSelectedMember && (
                        <div
                          className="flex items-center gap-1 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {[1, 2, 3, 4, 5].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setSkillRank('combat', skill.id, r)}
                              title={`Set ${skill.name} to Rank ${r}`}
                              className={`w-4 h-4 rounded text-[9px] font-bold cursor-pointer transition-colors ${
                                r <= rank
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'bg-zinc-900 border border-zinc-700 text-zinc-500 hover:text-zinc-200'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PROFESSIONS */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  ◆ Professions
                </span>
                <div className="flex-1 h-px bg-zinc-800/90" />
                <span className="text-[10px] text-zinc-500 tabular-nums">
                  {heldList.length} held
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PROFESSIONS.map((prof) => {
                  const rank = currentHeld[prof.id] || 0;
                  const isHeld = rank > 0;
                  const isFocused =
                    focusedEntry.kind === 'profession' && focusedEntry.id === prof.id;

                  return (
                    <div
                      key={prof.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleCardClick('profession', prof.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleCardClick('profession', prof.id);
                        }
                      }}
                      className={`relative p-3 rounded-lg border flex flex-col items-center text-center gap-2 transition-all cursor-pointer select-none ${
                        isHeld
                          ? 'bg-amber-500/[0.12] border-amber-500/65 shadow-inner shadow-amber-500/10'
                          : isFocused
                          ? 'bg-zinc-900/90 border-zinc-600'
                          : 'bg-[#191c24]/85 border-zinc-800/90 hover:border-zinc-700 hover:bg-zinc-900/80'
                      }`}
                    >
                      {isHeld && (
                        <span
                          aria-hidden="true"
                          className="absolute top-0 right-0 w-0 h-0 border-t-[14px] border-l-[14px] border-t-amber-300 border-l-transparent rounded-tr-[6px]"
                        />
                      )}

                      <div className="mt-1">
                        <DiamondMedallion iconName={prof.icon} active={isHeld} />
                      </div>

                      <div>
                        <div
                          className={`text-xs font-serif font-bold ${
                            isHeld ? 'text-amber-100' : 'text-zinc-200'
                          }`}
                        >
                          {prof.name}
                        </div>
                        <div
                          className={`text-[10px] uppercase tracking-wider mt-0.5 tabular-nums ${
                            isHeld ? 'text-amber-300 font-semibold' : 'text-zinc-500'
                          }`}
                        >
                          {isHeld ? `Yours • R${rank}` : `${prof.maxRank} Ranks`}
                        </div>
                      </div>

                      {isHeld && canEditSelectedMember && (
                        <div
                          className="flex items-center gap-1 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {[1, 2, 3, 4, 5].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setSkillRank('profession', prof.id, r)}
                              title={`Set ${prof.name} to Rank ${r}`}
                              className={`w-4 h-4 rounded text-[9px] font-bold cursor-pointer transition-colors ${
                                r <= rank
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'bg-zinc-900 border border-zinc-700 text-zinc-500 hover:text-zinc-200'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 pt-1">
              ◆ Click any profession or combat skill to assign it to{' '}
              <strong className="text-zinc-300">
                {selectedMember ? selectedMember.name : 'a member'}
              </strong>{' '}
              and set its rank (1–5). Changes save and sync automatically.
            </p>
          </div>

          {/* Right: Detail Inspector + Guild Craft Directory */}
          <div className="xl:col-span-4 p-5 bg-[#111319] flex flex-col justify-between gap-5">
            {/* Selected Skill / Profession Inspector */}
            {focusedMeta && (
              <div className="p-4 rounded-xl bg-zinc-950/75 border border-zinc-800/90 space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <DiamondMedallion iconName={focusedMeta.icon} active={focusedRank > 0} />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400/90">
                      {focusedEntry.kind === 'combat' ? 'Combat Skill' : 'Profession'}
                    </div>
                    <h4 className="text-base font-serif font-bold text-zinc-100 leading-tight">
                      {focusedMeta.name}
                    </h4>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">{focusedMeta.description}</p>

                {selectedMember ? (
                  <div className="pt-2 border-t border-zinc-800/80 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">
                        {selectedMember.name}&apos;s Rank:
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          focusedRank > 0 ? 'text-amber-300' : 'text-zinc-500'
                        }`}
                      >
                        {focusedRank > 0
                          ? `Rank ${focusedRank} / ${MAX_PROFESSION_RANK}`
                          : 'Not Held'}
                      </span>
                    </div>

                    {canEditSelectedMember && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-5 gap-1.5">
                          {[1, 2, 3, 4, 5].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setSkillRank(focusedEntry.kind, focusedEntry.id, r)}
                              className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                                focusedRank === r
                                  ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                                  : r < focusedRank
                                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-200'
                                  : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300'
                              }`}
                            >
                              R{r}
                            </button>
                          ))}
                        </div>

                        {focusedRank > 0 && (
                          <button
                            type="button"
                            onClick={() => setSkillRank(focusedEntry.kind, focusedEntry.id, 0)}
                            className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 hover:border-red-500/40 text-[11px] font-semibold text-zinc-400 hover:text-red-300 cursor-pointer transition-colors"
                          >
                            Remove {focusedMeta.name} from {selectedMember.name}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500 pt-2 border-t border-zinc-800/80">
                    Add or select a guild member above to assign ranks.
                  </p>
                )}
              </div>
            )}

            {/* Guild-Wide Craft Directory */}
            <div className="space-y-2.5 flex-1">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-serif font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>Guild Craft Coverage</span>
                </h4>
                <span className="text-[10px] text-zinc-500 tabular-nums">
                  {allMembers.length} {allMembers.length === 1 ? 'member' : 'members'}
                </span>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {PROFESSIONS.map((prof) => {
                  const holders = guildCoverageByProfession[prof.id] || [];
                  return (
                    <div
                      key={prof.id}
                      className="px-2.5 py-2 rounded-lg bg-zinc-950/70 border border-zinc-800/80 flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setFocusedEntry({ kind: 'profession', id: prof.id })}
                        className="font-semibold text-zinc-300 hover:text-amber-200 cursor-pointer shrink-0"
                      >
                        {prof.name}
                      </button>

                      {holders.length === 0 ? (
                        <span className="text-[10px] text-zinc-600 italic">None assigned</span>
                      ) : (
                        <div className="flex flex-wrap justify-end gap-1">
                          {holders.map(({ member, rank }) => (
                            <button
                              key={member.key}
                              type="button"
                              onClick={() => {
                                setSelectedMemberKey(member.key);
                                setFocusedEntry({ kind: 'profession', id: prof.id });
                              }}
                              className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[10px] font-semibold text-amber-200 tabular-nums cursor-pointer transition-colors"
                            >
                              {member.name} R{rank}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
