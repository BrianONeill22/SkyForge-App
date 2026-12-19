import React, { useState, useMemo, useRef } from 'react';
import {
  Award,
  Camera,
  ChevronDown,
  Coins,
  Link2,
  PackagePlus,
  Plus,
  Shield,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X
} from 'lucide-react';
import { ROLE_PRESETS, PERMISSION_LABELS } from '../../../data/roles';
import {
  useForgeAuth,
  useForgeCloud,
  useForgeLedgerContext,
  useForgeToast
} from '../../../context/ForgeContext';
import { compressAvatarFile } from '../../../utils/avatarImage';
import { computeMemberStats } from '../../../utils/memberStats';
import MemberAvatar from '../../common/MemberAvatar';
import SearchInput from '../../common/SearchInput';

export default function UserAccountsManager({ showSearch = true, precomputedStats = null }) {
  const {
    managedUsers,
    sales,
    purchases,
    orders,
    createManagedUser,
    updateUserAvatar,
    toggleManagedUserOnline,
    updateUserRole,
    toggleUserPermission,
    deleteManagedUser
  } = useForgeLedgerContext();
  const { activeUserRecord, effectiveAdminUnlocked, canManageMembers } = useForgeAuth();
  const canEditRoster = Boolean(effectiveAdminUnlocked || canManageMembers);
  const { presenceStats } = useForgeCloud();
  const { showToast } = useForgeToast();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'revenue' | 'sales' | 'name'
  const [showAddForm, setShowAddForm] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('smith');
  const [newAvatarUrl, setNewAvatarUrl] = useState('');

  const [avatarEditorUserId, setAvatarEditorUserId] = useState(null);
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('');
  const [expandedPermsIds, setExpandedPermsIds] = useState({});

  const newAvatarInputRef = useRef(null);
  const memberFileInputRef = useRef(null);
  const pendingUploadUserIdRef = useRef(null);

  const onlineProfileSessions = presenceStats.onlineProfileSessions || [];

  const stats = useMemo(
    () =>
      precomputedStats ||
      computeMemberStats({ managedUsers, sales, purchases, orders }),
    [precomputedStats, managedUsers, sales, purchases, orders]
  );

  const { byUserId, guildTotals } = stats;

  const onlineCount = useMemo(
    () =>
      managedUsers.filter((usr) => {
        const isLiveSession = onlineProfileSessions.some((s) => s.userId === usr.id);
        return usr.isOnline !== false && (isLiveSession || usr.isOnline === true);
      }).length,
    [managedUsers, onlineProfileSessions]
  );

  const filteredUsers = useMemo(() => {
    let list = managedUsers;
    if (showSearch && search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (usr) =>
          (usr.displayName || '').toLowerCase().includes(q) ||
          (usr.username || '').toLowerCase().includes(q) ||
          (usr.role || '').toLowerCase().includes(q)
      );
    }

    if (sortBy === 'revenue') {
      return [...list].sort((a, b) => {
        const ra = byUserId[a.id]?.revenue || 0;
        const rb = byUserId[b.id]?.revenue || 0;
        if (rb !== ra) return rb - ra;
        return (a.displayName || '').localeCompare(b.displayName || '');
      });
    }
    if (sortBy === 'sales') {
      return [...list].sort((a, b) => {
        const sa = byUserId[a.id]?.salesCount || 0;
        const sb = byUserId[b.id]?.salesCount || 0;
        if (sb !== sa) return sb - sa;
        return (byUserId[b.id]?.revenue || 0) - (byUserId[a.id]?.revenue || 0);
      });
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) =>
        (a.displayName || '').localeCompare(b.displayName || '')
      );
    }
    return list;
  }, [managedUsers, search, showSearch, sortBy, byUserId]);

  const handleNewAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressAvatarFile(file);
      setNewAvatarUrl(compressed);
    } catch (err) {
      showToast(err?.message || 'Could not process profile picture.', 'error');
    }
  };

  const triggerMemberFileUpload = (userId) => {
    pendingUploadUserIdRef.current = userId;
    memberFileInputRef.current?.click();
  };

  const handleMemberFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetUserId = pendingUploadUserIdRef.current;
    pendingUploadUserIdRef.current = null;
    if (!file || !targetUserId) return;
    try {
      const compressed = await compressAvatarFile(file);
      if (updateUserAvatar(targetUserId, compressed)) {
        setAvatarEditorUserId(null);
        setAvatarUrlDraft('');
      }
    } catch (err) {
      showToast(err?.message || 'Could not process profile picture.', 'error');
    }
  };

  const openAvatarEditor = (usr) => {
    if (avatarEditorUserId === usr.id) {
      setAvatarEditorUserId(null);
      setAvatarUrlDraft('');
      return;
    }
    setAvatarEditorUserId(usr.id);
    setAvatarUrlDraft(
      usr.avatarUrl && /^https?:\/\//i.test(usr.avatarUrl) ? usr.avatarUrl : ''
    );
  };

  const handleSaveAvatarUrl = (e, userId) => {
    e.preventDefault();
    const trimmed = avatarUrlDraft.trim();
    if (!trimmed) return;
    if (updateUserAvatar(userId, trimmed)) {
      setAvatarEditorUserId(null);
      setAvatarUrlDraft('');
    }
  };

  const togglePermsExpanded = (userId) => {
    setExpandedPermsIds((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canEditRoster) return;
    const safeRole = !effectiveAdminUnlocked && role === 'admin' ? 'harbinger' : role;
    const ok = createManagedUser({
      displayName,
      username,
      password,
      role: safeRole,
      avatarUrl: newAvatarUrl
    });
    if (ok) {
      setDisplayName('');
      setUsername('');
      setPassword('');
      setRole('smith');
      setNewAvatarUrl('');
      setShowAddForm(false);
    }
  };

  const marginPct =
    guildTotals.totalRevenue > 0
      ? Math.round((guildTotals.totalNetProfit / guildTotals.totalRevenue) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Shared hidden file input for existing member avatar uploads */}
      <input
        ref={memberFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleMemberFileSelected}
        className="hidden"
      />

      {/* Overall Guild Performance Strip */}
      <div className="bg-[#0f0f12] border border-white/[0.07] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06] overflow-hidden">
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Guild Revenue</span>
            <Coins className="w-3.5 h-3.5 text-amber-400/70" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-amber-200 mt-1.5 tabular-nums">
            {guildTotals.totalRevenue.toLocaleString()}g
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            {guildTotals.totalSalesCount} sales · {guildTotals.totalUnitsSold.toLocaleString()}{' '}
            wares
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Guild Net Profit</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400/70" />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1.5">
            <span className="text-xl font-semibold tracking-tight text-emerald-400 tabular-nums">
              {guildTotals.totalNetProfit.toLocaleString()}g
            </span>
            {guildTotals.totalRevenue > 0 && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 tabular-nums">
                {marginPct}%
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            {guildTotals.unassignedSalesCount > 0
              ? `${guildTotals.attributedSalesCount} attributed · ${guildTotals.unassignedSalesCount} unassigned`
              : `${guildTotals.attributedSalesCount} member-tracked sales`}
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Supplies &amp; Orders</span>
            <PackagePlus className="w-3.5 h-3.5 text-rose-400/70" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-zinc-100 mt-1.5 tabular-nums">
            {guildTotals.totalSpent.toLocaleString()}g
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
            {guildTotals.totalPurchasesCount} buys · {guildTotals.completedOrdersCount} orders
            done
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>{guildTotals.topSeller ? 'Top Seller' : 'Active Roster'}</span>
            {guildTotals.topSeller ? (
              <Award className="w-3.5 h-3.5 text-amber-400/80" />
            ) : (
              <Users className="w-3.5 h-3.5 text-zinc-500" />
            )}
          </div>
          {guildTotals.topSeller ? (
            <>
              <div className="flex items-center gap-2 mt-1.5 min-w-0">
                <MemberAvatar
                  name={guildTotals.topSeller.displayName}
                  avatarUrl={guildTotals.topSeller.avatarUrl}
                  size="xs"
                />
                <span className="text-sm font-semibold text-zinc-100 truncate">
                  {guildTotals.topSeller.displayName}
                </span>
              </div>
              <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
                <span className="text-amber-200 font-medium">
                  {guildTotals.topSeller.revenue.toLocaleString()}g
                </span>{' '}
                across {guildTotals.topSeller.salesCount}{' '}
                {guildTotals.topSeller.salesCount === 1 ? 'sale' : 'sales'}
              </div>
            </>
          ) : (
            <>
              <div className="text-xl font-semibold tracking-tight text-zinc-100 mt-1.5 tabular-nums">
                {onlineCount} / {managedUsers.length}
              </div>
              <div className="text-[11px] text-zinc-500 mt-1">
                New sales automatically track per member
              </div>
            </>
          )}
        </div>
      </div>

      {/* Members Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-zinc-100">Members</h3>
          <span className="text-xs text-zinc-500 tabular-nums">
            {managedUsers.length} · {onlineCount} online
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {managedUsers.length > 1 && (
            <select
              aria-label="Sort members"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none focus:border-white/[0.2] cursor-pointer"
            >
              <option value="default" className="bg-[#0f0f12]">
                Order: Default
              </option>
              <option value="revenue" className="bg-[#0f0f12]">
                Sort: Top Revenue
              </option>
              <option value="sales" className="bg-[#0f0f12]">
                Sort: Most Sales
              </option>
              <option value="name" className="bg-[#0f0f12]">
                Sort: Name A–Z
              </option>
            </select>
          )}

          {showSearch && managedUsers.length > 0 && (
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search members..."
              className="flex-1 sm:w-52"
            />
          )}

          {canEditRoster && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                showAddForm
                  ? 'bg-[#141418] border border-white/[0.08] text-zinc-200 hover:bg-white/[0.06]'
                  : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
              }`}
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showAddForm ? 'Close' : 'Add Member'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Add Member Form (Admin / Harbinger) */}
      {canEditRoster && showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl bg-[#0f0f12] border border-white/[0.08] space-y-3"
        >
          <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-white/[0.06]">
            <input
              ref={newAvatarInputRef}
              type="file"
              accept="image/*"
              onChange={handleNewAvatarFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => newAvatarInputRef.current?.click()}
              title="Upload profile picture"
              className="relative group rounded-full cursor-pointer shrink-0"
            >
              <MemberAvatar
                name={displayName || username || 'New'}
                avatarUrl={newAvatarUrl}
                size="md"
              />
              <span className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center text-zinc-100 transition-opacity">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
            <div className="flex-1 min-w-[200px] flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => newAvatarInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-zinc-400" />
                <span>Upload Photo</span>
              </button>
              <input
                type="url"
                value={/^https?:\/\//i.test(newAvatarUrl) ? newAvatarUrl : ''}
                onChange={(e) => setNewAvatarUrl(e.target.value)}
                placeholder="Or paste image URL (https://...)"
                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              {newAvatarUrl && (
                <button
                  type="button"
                  onClick={() => setNewAvatarUrl('')}
                  className="text-xs text-zinc-500 hover:text-rose-400 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Eorlund Gray-Mane"
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. eorlund"
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Password</label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Set password..."
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Guild Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 focus:outline-none"
              >
                <option value="guest" className="bg-[#0f0f12]">
                  Guest (View Only)
                </option>
                <option value="smith" className="bg-[#0f0f12]">
                  Smith
                </option>
                <option value="harbinger" className="bg-[#0f0f12]">
                  Harbinger
                </option>
                {effectiveAdminUnlocked && (
                  <option value="admin" className="bg-[#0f0f12]">
                    Admin
                  </option>
                )}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer transition-colors"
            >
              Create Account
            </button>
          </div>
        </form>
      )}

      {/* Member Cards */}
      {filteredUsers.length === 0 ? (
        <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl bg-[#0f0f12]">
          {managedUsers.length === 0
            ? effectiveAdminUnlocked
              ? 'No guild member accounts yet — click Add Member above to create one.'
              : 'No guild members listed yet.'
            : 'No guild members match your search.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((usr) => {
            const perms = usr.permissions || ROLE_PRESETS[usr.role]?.permissions || {};
            const roleMeta = ROLE_PRESETS[usr.role] || ROLE_PRESETS.smith;
            const isLiveSession = onlineProfileSessions.some((s) => s.userId === usr.id);
            const isShownOnline =
              usr.isOnline !== false && (isLiveSession || usr.isOnline === true);
            const st = byUserId[usr.id] || {
              salesCount: 0,
              unitsSold: 0,
              revenue: 0,
              netProfit: 0,
              avgSaleValue: 0,
              revenueSharePct: 0,
              purchasesCount: 0,
              totalSpent: 0,
              ordersCompleted: 0,
              ordersCreated: 0,
              lastActivityDate: '',
              topItemName: '',
              topItemQty: 0
            };
            const isMe = activeUserRecord?.id === usr.id;
            const isTargetAdmin = usr.role === 'admin' || Boolean(usr.permissions?.isAdmin);
            const canManageThisUser =
              effectiveAdminUnlocked || (canEditRoster && !isTargetAdmin);
            const canEditAvatar = canManageThisUser || isMe;
            const isTopSeller = guildTotals.topSeller?.userId === usr.id;
            const isAvatarEditorOpen = avatarEditorUserId === usr.id;
            const isPermsOpen = Boolean(expandedPermsIds[usr.id]);
            const enabledPermsCount = PERMISSION_LABELS.filter((p) => perms[p.key]).length;

            return (
              <div
                key={usr.id}
                className="rounded-xl bg-[#0f0f12] border border-white/[0.07] overflow-hidden"
              >
                {/* Member Header Row */}
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative group shrink-0">
                      <MemberAvatar
                        name={usr.displayName}
                        avatarUrl={usr.avatarUrl || ''}
                        size="lg"
                        online={isShownOnline}
                      />
                      {canEditAvatar && (
                        <button
                          type="button"
                          onClick={() => openAvatarEditor(usr)}
                          title="Change profile picture"
                          aria-label={`Change profile picture for ${usr.displayName}`}
                          className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center text-zinc-100 transition-opacity cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-100 truncate">
                          {usr.displayName}
                        </span>
                        <span className="text-xs text-zinc-500 font-mono">@{usr.username}</span>
                        {isMe && (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-medium text-zinc-300">
                            You
                          </span>
                        )}
                        {isTopSeller && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] font-medium text-amber-300 inline-flex items-center gap-1">
                            <Award className="w-3 h-3" />
                            <span>Top Seller</span>
                          </span>
                        )}
                        {!effectiveAdminUnlocked && (
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-medium text-zinc-400">
                            {roleMeta.label}
                          </span>
                        )}
                        {effectiveAdminUnlocked ? (
                          <button
                            type="button"
                            onClick={() => toggleManagedUserOnline(usr.id)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                              isShownOnline
                                ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                                : 'bg-white/[0.05] text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            {isShownOnline ? 'Online' : 'Offline'}
                          </button>
                        ) : (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              isShownOnline
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : 'bg-white/[0.05] text-zinc-500'
                            }`}
                          >
                            {isShownOnline ? 'Online' : 'Offline'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-500 mt-0.5">
                        {st.topItemName && (
                          <span>
                            Top ware:{' '}
                            <span className="text-zinc-300">
                              {st.topItemName} (×{st.topItemQty})
                            </span>
                          </span>
                        )}
                        {st.lastActivityDate && (
                          <span>
                            {st.topItemName ? '· ' : ''}Last active {st.lastActivityDate}
                          </span>
                        )}
                        {effectiveAdminUnlocked && (
                          <span>
                            {(st.topItemName || st.lastActivityDate) ? '· ' : ''}Pass:{' '}
                            <code className="text-zinc-300">{usr.password}</code>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canEditAvatar && (
                      <button
                        type="button"
                        onClick={() => openAvatarEditor(usr)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isAvatarEditorOpen
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                            : 'bg-[#141418] hover:bg-white/[0.07] border-white/[0.08] text-zinc-300'
                        }`}
                      >
                        <Camera className="w-3 h-3" />
                        <span>Photo</span>
                      </button>
                    )}

                    {canManageThisUser && (
                      <>
                        <select
                          aria-label={`Role for ${usr.displayName}`}
                          value={usr.role}
                          onChange={(e) => updateUserRole(usr.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] text-[11px] font-medium text-zinc-200 focus:outline-none focus:border-white/25 cursor-pointer"
                        >
                          <option value="guest" className="bg-[#0f0f12]">
                            Guest
                          </option>
                          <option value="smith" className="bg-[#0f0f12]">
                            Smith
                          </option>
                          <option value="harbinger" className="bg-[#0f0f12]">
                            Harbinger
                          </option>
                          {effectiveAdminUnlocked && (
                            <option value="admin" className="bg-[#0f0f12]">
                              Admin
                            </option>
                          )}
                        </select>

                        <button
                          type="button"
                          onClick={() => togglePermsExpanded(usr.id)}
                          aria-expanded={isPermsOpen}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isPermsOpen
                              ? 'bg-white/[0.09] border-white/[0.14] text-zinc-100'
                              : 'bg-[#141418] hover:bg-white/[0.07] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Shield className="w-3 h-3" />
                          <span>
                            Perms ({enabledPermsCount}/{PERMISSION_LABELS.length})
                          </span>
                          <ChevronDown
                            className={`w-3 h-3 transition-transform ${
                              isPermsOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteManagedUser(usr.id)}
                          title="Delete User Account"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Profile Picture Editor */}
                {canEditAvatar && isAvatarEditorOpen && (
                  <div className="px-4 py-3 border-t border-white/[0.06] bg-white/[0.015] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => triggerMemberFileUpload(usr.id)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Image</span>
                    </button>

                    <form
                      onSubmit={(e) => handleSaveAvatarUrl(e, usr.id)}
                      className="flex-1 min-w-[220px] flex items-center gap-1.5"
                    >
                      <div className="relative flex-1">
                        <Link2 className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="url"
                          value={avatarUrlDraft}
                          onChange={(e) => setAvatarUrlDraft(e.target.value)}
                          placeholder="Paste image URL (https://...)"
                          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!avatarUrlDraft.trim()}
                        className="px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-white/[0.08] border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
                      >
                        Set URL
                      </button>
                    </form>

                    {usr.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          updateUserAvatar(usr.id, '');
                          setAvatarEditorUserId(null);
                          setAvatarUrlDraft('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-medium cursor-pointer transition-colors"
                      >
                        Remove
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setAvatarEditorUserId(null)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Per-Member Performance Stats Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.05] border-t border-white/[0.06] bg-white/[0.015] text-xs tabular-nums">
                  <div className="px-4 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Sales</div>
                    <div className="mt-0.5 font-semibold text-zinc-100">
                      {st.salesCount.toLocaleString()}{' '}
                      <span className="text-[11px] font-normal text-zinc-500">
                        ({st.unitsSold.toLocaleString()} wares)
                      </span>
                    </div>
                  </div>

                  <div className="px-4 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Revenue
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="font-semibold text-amber-200">
                        {st.revenue.toLocaleString()}g
                      </span>
                      {st.revenueSharePct > 0 && (
                        <span className="text-[10px] text-zinc-500">{st.revenueSharePct}%</span>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Net Profit
                    </div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        st.netProfit > 0
                          ? 'text-emerald-400'
                          : st.netProfit < 0
                          ? 'text-rose-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      {st.netProfit > 0 ? '+' : ''}
                      {st.netProfit.toLocaleString()}g
                      {st.avgSaleValue > 0 && (
                        <span className="text-[10px] font-normal text-zinc-500 ml-1.5">
                          avg {st.avgSaleValue.toLocaleString()}g
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Buys &amp; Orders
                    </div>
                    <div className="mt-0.5 text-zinc-200 font-medium">
                      {st.purchasesCount} buys
                      {st.totalSpent > 0 && (
                        <span className="text-rose-300/90 text-[11px]">
                          {' '}
                          (-{st.totalSpent.toLocaleString()}g)
                        </span>
                      )}
                      <span className="text-zinc-600"> · </span>
                      <span className="text-zinc-400">{st.ordersCompleted} orders</span>
                    </div>
                  </div>
                </div>

                {/* Collapsible Permissions Grid */}
                {canManageThisUser && isPermsOpen && (
                  <div className="px-4 py-3 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 bg-[#0b0b0e]">
                    {PERMISSION_LABELS.filter(
                      (perm) => effectiveAdminUnlocked || perm.key !== 'isAdmin'
                    ).map((perm) => (
                      <label
                        key={perm.key}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                          perms[perm.key]
                            ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                            : 'bg-[#141418] border-white/[0.07] text-zinc-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(perms[perm.key])}
                          onChange={() => toggleUserPermission(usr.id, perm.key)}
                          className="accent-amber-500"
                        />
                        <span className="truncate">{perm.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
