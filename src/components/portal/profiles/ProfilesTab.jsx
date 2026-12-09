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
    <div className="space-y-4">
      {/* Row 1: Your Online Status + Master Admin Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#18181b] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className={`w-3 h-3 rounded-full shrink-0 mt-1 ${
                profileOnlineStatus
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                  : 'bg-zinc-600'
              }`}
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-serif font-bold text-zinc-100">
                  {activeUserRecord?.displayName || workerProfile.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    profileOnlineStatus
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                  }`}
                >
                  {profileOnlineStatus ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Control whether your profile appears active to others in The Skyforge.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMyOnlineStatus}
            className={`w-full py-2 px-4 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              profileOnlineStatus
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/50 text-emerald-200'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-300'
            }`}
          >
            {profileOnlineStatus ? 'Switch to Offline' : 'Switch to Online'}
          </button>
        </div>

        {/* Master Admin Unlock & Direct Backup / Export / Reset Tools */}
        <div className="lg:col-span-7 bg-[#18181b] border border-zinc-800/90 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-serif font-bold text-amber-200">
                Master Admin Tools
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {effectiveAdminUnlocked
                  ? 'Manage guild members below, back up or restore data, export CSV, or reset the forge.'
                  : 'Unlock to manage Guild Accounts, Backups, CSV Exports, and Clean Resets.'}
              </p>
            </div>
            {effectiveAdminUnlocked ? (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 flex items-center gap-1 shrink-0">
                <Unlock className="w-3 h-3" />
                <span>Unlocked</span>
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 flex items-center gap-1 shrink-0">
                <Lock className="w-3 h-3" />
                <span>Locked</span>
              </span>
            )}
          </div>

          {!effectiveAdminUnlocked ? (
            <form onSubmit={handleUnlockSubmit} className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="password"
                  value={adminPasscodeInput}
                  onChange={(e) => setAdminPasscodeInput(e.target.value)}
                  placeholder="Enter Master Admin Passcode..."
                  className="flex-1 px-3.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/60 text-xs text-zinc-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer shrink-0"
                >
                  Unlock
                </button>
              </div>
              {adminError && <p className="text-xs text-red-400">{adminError}</p>}
            </form>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Backup JSON</span>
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
                className="py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Restore JSON</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={onOpenResetModal}
                className="py-2 px-3 rounded-lg bg-red-950/70 hover:bg-red-900/80 border border-red-500/40 text-red-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Clean Reset</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unified Guild Members & Accounts Section */}
      <div
        className={`bg-[#18181b] rounded-xl p-5 space-y-4 border ${
          effectiveAdminUnlocked ? 'border-amber-500/30' : 'border-zinc-800/90'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <span>Guild Members &amp; Access ({managedUsers.length})</span>
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {effectiveAdminUnlocked
                ? 'Active smith roster, login accounts, and role permissions in one place.'
                : 'Active guild members and online status across The Skyforge.'}
            </p>
          </div>
        </div>

        <UserAccountsManager showSearch />
      </div>
    </div>
  );
}
