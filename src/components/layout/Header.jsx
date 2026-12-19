import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Anvil, BookOpen, Crown, Lock, LogOut, Users } from 'lucide-react';
import { ROLE_PRESETS } from '../../data/roles';
import {
  useForgeAuth,
  useForgeCloud,
  useForgeLedgerContext
} from '../../context/ForgeContext';
import WuuthradBannerIcon from '../common/WuuthradBannerIcon';
import MemberAvatar from '../common/MemberAvatar';

export default function Header({ onOpenAdmin, onSignOut }) {
  const {
    workerProfile,
    viewMode,
    setViewMode,
    profileOnlineStatus,
    activeUserRecord,
    effectiveAdminUnlocked
  } = useForgeAuth();
  const { cloudStatus, cloudErrorMsg, presenceStats } = useForgeCloud();
  const { managedUsers } = useForgeLedgerContext();

  const [showPresenceMenu, setShowPresenceMenu] = useState(false);
  const presenceRef = useRef(null);

  useEffect(() => {
    if (!showPresenceMenu) return undefined;
    const handleClickOutside = (e) => {
      if (presenceRef.current && !presenceRef.current.contains(e.target)) {
        setShowPresenceMenu(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setShowPresenceMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showPresenceMenu]);

  const onlineProfiles = useMemo(() => {
    const sessions = presenceStats.onlineProfileSessions || [];
    const seen = new Map();
    const myKey = workerProfile?.userId || workerProfile?.id || '';

    sessions.forEach((s) => {
      const key = s.userId || s.profileName || s.id;
      if (!key || seen.has(key)) return;
      const matchedUser = s.userId ? managedUsers.find((u) => u.id === s.userId) : null;
      const roleKey = matchedUser?.role || s.role || '';
      const roleLabel =
        ROLE_PRESETS[roleKey]?.label || (roleKey && roleKey !== 'visitor' ? roleKey : '');
      seen.set(key, {
        key,
        name: matchedUser?.displayName || s.profileName || 'Guild Member',
        avatarUrl: matchedUser?.avatarUrl || '',
        roleKey,
        roleLabel,
        isMe: Boolean(
          myKey &&
            (s.userId === myKey ||
              s.id === myKey ||
              (!s.userId && s.profileName === workerProfile?.name))
        )
      });
    });

    return Array.from(seen.values());
  }, [presenceStats.onlineProfileSessions, managedUsers, workerProfile]);

  return (
    <header className="sticky top-0 z-30 bg-[#09090b]/85 backdrop-blur-xl border-b border-white/[0.06]">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 h-13 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setViewMode('public');
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
        >
          <WuuthradBannerIcon className="w-7 h-7 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
          <h1 className="text-[15px] font-brand font-bold tracking-[0.12em] text-zinc-100 group-hover:text-amber-200 transition-colors leading-none">
            THE SKYFORGE
          </h1>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Minimal Live Sync + Presence Trigger */}
          <div ref={presenceRef} className="relative">
            <button
              type="button"
              onClick={() => setShowPresenceMenu((prev) => !prev)}
              aria-expanded={showPresenceMenu}
              title={cloudErrorMsg || 'Live sync & online members'}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.05] text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer transition-colors tabular-nums"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cloudStatus === 'synced'
                    ? 'bg-emerald-400'
                    : cloudStatus === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-zinc-600'
                }`}
              />
              <span className="hidden md:inline text-zinc-400">
                {cloudStatus === 'synced'
                  ? 'Live'
                  : cloudStatus === 'connecting'
                  ? 'Syncing'
                  : 'Local'}
              </span>
              <span className="text-zinc-700 hidden md:inline">·</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3 text-zinc-500" />
                <span className="text-zinc-300 font-medium">
                  {presenceStats.activeProfilesCount}
                </span>
              </span>
            </button>

            {showPresenceMenu && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-[#141418] border border-white/[0.1] shadow-2xl shadow-black/80 p-2 space-y-1.5 z-50">
                <div className="flex items-center justify-between px-2 py-1 border-b border-white/[0.06]">
                  <span className="text-[11px] font-medium text-zinc-300">Online Now</span>
                  <span className="text-[10px] text-zinc-500 tabular-nums">
                    {presenceStats.viewersCount}{' '}
                    {presenceStats.viewersCount === 1 ? 'viewer' : 'viewers'}
                  </span>
                </div>

                {onlineProfiles.length === 0 ? (
                  <p className="text-[11px] text-zinc-500 px-2 py-2">
                    No active profiles right now.
                  </p>
                ) : (
                  <div className="space-y-0.5 max-h-56 overflow-y-auto">
                    {onlineProfiles.map((prof) => (
                      <div
                        key={prof.key}
                        className="px-2 py-1.5 rounded-lg hover:bg-white/[0.04] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MemberAvatar
                            name={prof.name}
                            avatarUrl={prof.avatarUrl}
                            size="xs"
                            online
                          />
                          <span className="font-medium text-zinc-200 truncate">
                            {prof.name}
                          </span>
                          {prof.isMe && (
                            <span className="text-[10px] text-zinc-500 shrink-0">You</span>
                          )}
                        </div>
                        {prof.roleLabel && (
                          <span className="text-[10px] font-medium text-zinc-500 shrink-0">
                            {prof.roleLabel}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {workerProfile ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setViewMode((prev) => (prev === 'public' ? 'worker' : 'public'));
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {viewMode === 'public' ? (
                  <>
                    <Anvil className="w-3.5 h-3.5 text-amber-400" />
                    <span>Workspace</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Price List</span>
                  </>
                )}
              </button>

              {effectiveAdminUnlocked && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  title="Guild & Admin"
                  className="px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs font-medium text-amber-300/90 hover:text-amber-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}

              <div className="hidden sm:flex items-center gap-2 pl-2.5 ml-1 border-l border-white/[0.07] text-xs">
                <MemberAvatar
                  name={activeUserRecord?.displayName || workerProfile.name}
                  avatarUrl={activeUserRecord?.avatarUrl || ''}
                  size="xs"
                  online={profileOnlineStatus}
                />
                <span className="font-medium text-zinc-300 max-w-[120px] truncate">
                  {activeUserRecord?.displayName || workerProfile.name}
                </span>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'login' ? 'public' : 'login')}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Lock className="w-3 h-3 text-amber-400" />
              <span>{viewMode === 'login' ? 'Price List' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
