import React, { useState, useRef, useMemo } from 'react';
import {
  Activity,
  Camera,
  Download,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Trash2,
  Unlock,
  Upload
} from 'lucide-react';
import {
  useForgeAuth,
  useForgeLedgerContext,
  useForgeToast
} from '../../../context/ForgeContext';
import {
  downloadFullBackupJson,
  downloadLedgerSpreadsheetCsv,
  downloadTransactionsCsv
} from '../../../utils/exportImport';
import { compressAvatarFile } from '../../../utils/avatarImage';
import { computeMemberStats } from '../../../utils/memberStats';
import { formatLocalDateTime } from '../../../utils/formatters';
import MemberAvatar from '../../common/MemberAvatar';
import UserAccountsManager from './UserAccountsManager';

const ACTIVITY_TYPE_META = {
  sale: { label: 'Sale', cls: 'bg-amber-500/10 text-amber-300' },
  purchase: { label: 'Buy', cls: 'bg-emerald-500/10 text-emerald-300' },
  order: { label: 'Order', cls: 'bg-sky-500/10 text-sky-300' },
  smelt: { label: 'Smelt', cls: 'bg-orange-500/10 text-orange-300' },
  craft: { label: 'Craft', cls: 'bg-violet-500/10 text-violet-300' },
  vault: { label: 'Vault', cls: 'bg-white/[0.06] text-zinc-300' },
  void: { label: 'Void', cls: 'bg-rose-500/10 text-rose-300' },
  undo: { label: 'Undo', cls: 'bg-amber-500/10 text-amber-200' },
  catalog: { label: 'Armory', cls: 'bg-indigo-500/10 text-indigo-300' }
};

export default function ProfilesTab({ onOpenResetModal }) {
  const {
    managedUsers,
    sales,
    purchases,
    orders,
    resolvedMaterials,
    enrichedCatalog,
    activityLog,
    clearActivityLog,
    ledgerSnapshot,
    applyLedgerData,
    updateUserAvatar
  } = useForgeLedgerContext();
  const {
    workerProfile,
    activeUserRecord,
    profileOnlineStatus,
    effectiveAdminUnlocked,
    canManageMembers,
    isSharedPasscodeSession,
    toggleMyOnlineStatus,
    unlockAdmin
  } = useForgeAuth();
  const { showToast } = useForgeToast();

  const [adminPasscodeInput, setAdminPasscodeInput] = useState('');
  const [adminError, setAdminError] = useState('');
  const [activityFilter, setActivityFilter] = useState('all');
  const [activityLimit, setActivityLimit] = useState(20);
  const backupFileInputRef = useRef(null);
  const myAvatarInputRef = useRef(null);

  const memberStats = useMemo(
    () => computeMemberStats({ managedUsers, sales, purchases, orders }),
    [managedUsers, sales, purchases, orders]
  );

  const myStats = activeUserRecord?.id ? memberStats.byUserId[activeUserRecord.id] || null : null;

  const handleMyAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeUserRecord?.id) return;
    try {
      const compressed = await compressAvatarFile(file);
      updateUserAvatar(activeUserRecord.id, compressed);
    } catch (err) {
      showToast(err?.message || 'Could not process profile picture.', 'error');
    }
  };

  const handleUnlockSubmit = (e) => {
    e.preventDefault();
    const res = unlockAdmin(adminPasscodeInput);
    if (res.ok) {
      setAdminPasscodeInput('');
      setAdminError('');
    } else {
      setAdminError(res.error);
    }
  };

  const handleDownloadBackup = () => {
    downloadFullBackupJson(ledgerSnapshot);
    showToast('Downloaded full Skyforge backup (.json)!');
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target?.result || '{}');
        applyLedgerData(parsed);
        showToast('Backup restored successfully!');
      } catch {
        showToast(
          'Could not read backup file. Ensure it is a valid Skyforge .json save.',
          'error'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    downloadLedgerSpreadsheetCsv(resolvedMaterials, enrichedCatalog);
    showToast('Exported Inventory & Prices spreadsheet (.csv)!');
  };

  const handleExportTransactionsCsv = () => {
    downloadTransactionsCsv(sales, purchases);
    showToast('Exported Sales & Purchases history (.csv)!');
  };

  const filteredActivity = useMemo(() => {
    const list = Array.isArray(activityLog) ? activityLog : [];
    if (activityFilter === 'all') return list;
    return list.filter((a) => a.type === activityFilter);
  }, [activityLog, activityFilter]);

  const myDisplayName = activeUserRecord?.displayName || workerProfile.name;

  return (
    <div className="space-y-6">
      {/* Unboxed Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">Guild &amp; Admin</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Member profiles, sales performance, online presence, and data backups.
          </p>
        </div>
      </div>

      {/* Row 1: Your Profile Card + Admin Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#0f0f12] border border-white/[0.07] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="relative group shrink-0">
              <MemberAvatar
                name={myDisplayName}
                avatarUrl={activeUserRecord?.avatarUrl || ''}
                size="lg"
                online={profileOnlineStatus}
              />
              {activeUserRecord?.id && (
                <>
                  <input
                    ref={myAvatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleMyAvatarFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => myAvatarInputRef.current?.click()}
                    title="Upload profile picture"
                    aria-label="Upload profile picture"
                    className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center text-zinc-100 transition-opacity cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-100 truncate">{myDisplayName}</h2>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                    profileOnlineStatus
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  {profileOnlineStatus ? 'Online' : 'Offline'}
                </span>
              </div>

              {myStats ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-500 mt-1 tabular-nums">
                  <span>
                    <strong className="text-zinc-200">{myStats.salesCount}</strong> sales
                  </span>
                  <span>
                    <strong className="text-amber-200">
                      {myStats.revenue.toLocaleString()}g
                    </strong>{' '}
                    rev
                  </span>
                  <span>
                    <strong className="text-emerald-400">
                      {myStats.netProfit >= 0 ? '+' : ''}
                      {myStats.netProfit.toLocaleString()}g
                    </strong>{' '}
                    net
                  </span>
                </div>
              ) : (
                <p className="text-xs text-zinc-500 mt-1">
                  {isSharedPasscodeSession
                    ? 'Signed in with a shared passcode — use a personal account to attribute sales to your stats.'
                    : 'Toggle whether your profile appears online to others.'}
                </p>
              )}

              {activeUserRecord?.id && (
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => myAvatarInputRef.current?.click()}
                    className="text-[11px] font-medium text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{activeUserRecord.avatarUrl ? 'Change photo' : 'Add photo'}</span>
                  </button>
                  {activeUserRecord.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => updateUserAvatar(activeUserRecord.id, '')}
                      className="text-[11px] font-medium text-zinc-500 hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMyOnlineStatus}
            className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-200 transition-colors cursor-pointer"
          >
            {profileOnlineStatus ? 'Set Offline' : 'Set Online'}
          </button>
        </div>

        {/* Master Admin Unlock & Direct Backup / Export / Reset Tools */}
        <div className="lg:col-span-7 bg-[#0f0f12] border border-white/[0.07] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Admin Controls</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {effectiveAdminUnlocked
                  ? 'Back up or restore JSON, export CSV, or reset ledger data.'
                  : 'Unlock admin access to manage accounts and backups.'}
              </p>
            </div>
            {effectiveAdminUnlocked ? (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-[11px] font-medium text-emerald-400 flex items-center gap-1 shrink-0">
                <Unlock className="w-3 h-3" />
                <span>Unlocked</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[11px] text-zinc-400 flex items-center gap-1 shrink-0">
                <Lock className="w-3 h-3" />
                <span>Locked</span>
              </span>
            )}
          </div>

          {!effectiveAdminUnlocked ? (
            <form onSubmit={handleUnlockSubmit} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="password"
                  value={adminPasscodeInput}
                  onChange={(e) => setAdminPasscodeInput(e.target.value)}
                  placeholder="Admin passcode"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer shrink-0 transition-colors"
                >
                  Unlock
                </button>
              </div>
              {adminError && <p className="text-xs text-rose-400">{adminError}</p>}
            </form>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Backup</span>
              </button>

              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                className="py-2 px-3 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>Restore</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                title="Export Vault materials & Catalog prices (.csv)"
                className="py-2 px-3 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Prices CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportTransactionsCsv}
                title="Export Sales & Purchases transaction history (.csv)"
                className="py-2 px-3 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Ledger CSV</span>
              </button>

              <button
                type="button"
                onClick={onOpenResetModal}
                className="py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Members Directory + Overall Guild Stats */}
      <UserAccountsManager showSearch precomputedStats={memberStats} />

      {/* Forge Activity Log (Harbingers & Admins) */}
      {canManageMembers && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-100">Forge Activity Log</h2>
              <span className="text-xs text-zinc-500 tabular-nums">
                ({filteredActivity.length})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {['all', 'sale', 'purchase', 'order', 'smelt', 'craft', 'vault', 'void'].map(
                (typeKey) => (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => {
                      setActivityFilter(typeKey);
                      setActivityLimit(20);
                    }}
                    className={`px-2 py-1 rounded-md font-medium capitalize cursor-pointer transition-colors ${
                      activityFilter === typeKey
                        ? 'bg-white/[0.09] text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {typeKey === 'all' ? 'All' : ACTIVITY_TYPE_META[typeKey]?.label || typeKey}
                  </button>
                )
              )}
              {effectiveAdminUnlocked && (activityLog || []).length > 0 && (
                <button
                  type="button"
                  onClick={clearActivityLog}
                  className="ml-1 px-2 py-1 rounded-md text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {filteredActivity.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
              No forge activity logged yet.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl overflow-hidden divide-y divide-white/[0.05]">
                {filteredActivity.slice(0, activityLimit).map((item) => {
                  const meta = ACTIVITY_TYPE_META[item.type] || ACTIVITY_TYPE_META.vault;
                  const dt = formatLocalDateTime(item.timestamp);
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide shrink-0 ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-zinc-200 truncate">{item.summary}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 shrink-0 tabular-nums">
                        <span className="text-zinc-400">{item.actorName}</span>
                        <span>·</span>
                        <span title={dt.fullTooltip}>{dt.display}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredActivity.length > activityLimit && (
                <button
                  type="button"
                  onClick={() => setActivityLimit((n) => n + 25)}
                  className="w-full py-2 rounded-lg bg-[#141418] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-zinc-300 cursor-pointer transition-colors"
                >
                  Show more activity ({filteredActivity.length - activityLimit} remaining)
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
