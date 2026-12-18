import React, { useState, useRef } from 'react';
import { Download, FileSpreadsheet, Lock, RotateCcw, Unlock, Upload, Users } from 'lucide-react';
import {
  useForgeAuth,
  useForgeLedgerContext,
  useForgeToast
} from '../../../context/ForgeContext';
import {
  downloadFullBackupJson,
  downloadLedgerSpreadsheetCsv
} from '../../../utils/exportImport';
import UserAccountsManager from './UserAccountsManager';

export default function ProfilesTab({ onOpenResetModal }) {
  const {
    managedUsers,
    resolvedMaterials,
    enrichedCatalog,
    ledgerSnapshot,
    applyLedgerData
  } = useForgeLedgerContext();
  const {
    workerProfile,
    activeUserRecord,
    profileOnlineStatus,
    effectiveAdminUnlocked,
    toggleMyOnlineStatus,
    unlockAdmin
  } = useForgeAuth();
  const { showToast } = useForgeToast();

  const [adminPasscodeInput, setAdminPasscodeInput] = useState('');
  const [adminError, setAdminError] = useState('');
  const backupFileInputRef = useRef(null);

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
    showToast('Exported Skyforge spreadsheet (.csv)!');
  };

  return (
    <div className="space-y-6">
      {/* Unboxed Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-50">Guild &amp; Admin</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Online presence, member accounts, and data backups
          </p>
        </div>
      </div>

      {/* Row 1: Your Online Status + Master Admin Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#0f0f12] border border-white/[0.07] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 ${
                profileOnlineStatus ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-zinc-100">
                  {activeUserRecord?.displayName || workerProfile.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${
                    profileOnlineStatus
                      ? 'bg-emerald-500/10 text-emerald-300'
                      : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  {profileOnlineStatus ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Toggle whether your profile appears online to others.
              </p>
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
        <div className="lg:col-span-7 bg-[#0f0f12] border border-white/[0.07] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">Admin Controls</h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                {effectiveAdminUnlocked
                  ? 'Back up or restore JSON, export CSV, or reset ledger data.'
                  : 'Unlock admin access to manage accounts and backups.'}
              </p>
            </div>
            {effectiveAdminUnlocked ? (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-[11px] font-medium text-emerald-300 flex items-center gap-1 shrink-0">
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
                  className="flex-1 px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 focus:outline-none"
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                className="py-2 px-3 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>CSV</span>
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

      {/* Unified Guild Members & Accounts Section */}
      <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-zinc-400" />
            <span>Members ({managedUsers.length})</span>
          </h3>
        </div>

        <UserAccountsManager showSearch />
      </div>
    </div>
  );
}
