/**
 * Computes guild-wide and per-member performance stats from sales, purchases, and orders.
 */

function normalizeKey(val) {
  return String(val || '')
    .trim()
    .toLowerCase();
}

function resolveMemberId(record, { idSet, nameToId, usernameToId }, idField = 'recordedByUserId', nameField = 'recordedByName') {
  if (!record || typeof record !== 'object') return null;
  const rawId = String(record[idField] || '').trim();
  if (rawId && idSet.has(rawId)) return rawId;

  const rawName = normalizeKey(record[nameField]);
  if (rawName) {
    if (nameToId.has(rawName)) return nameToId.get(rawName);
    if (usernameToId.has(rawName)) return usernameToId.get(rawName);
  }
  return null;
}

function createEmptyMemberStat(userId) {
  return {
    userId,
    salesCount: 0,
    unitsSold: 0,
    revenue: 0,
    netProfit: 0,
    avgSaleValue: 0,
    revenueSharePct: 0,
    purchasesCount: 0,
    totalSpent: 0,
    ordersCreated: 0,
    ordersCompleted: 0,
    lastActivityDate: '',
    topItemName: '',
    topItemQty: 0,
    _itemQtys: {}
  };
}

function trackLatestDate(stat, dateStr) {
  const clean = String(dateStr || '').trim();
  if (clean && clean > stat.lastActivityDate) {
    stat.lastActivityDate = clean;
  }
}

export function computeMemberStats({
  managedUsers = [],
  sales = [],
  purchases = [],
  orders = []
} = {}) {
  const idSet = new Set();
  const nameToId = new Map();
  const usernameToId = new Map();
  const byUserId = {};

  (Array.isArray(managedUsers) ? managedUsers : []).forEach((usr) => {
    if (!usr?.id) return;
    idSet.add(usr.id);
    const dn = normalizeKey(usr.displayName);
    const un = normalizeKey(usr.username);
    if (dn && !nameToId.has(dn)) nameToId.set(dn, usr.id);
    if (un && !usernameToId.has(un)) usernameToId.set(un, usr.id);
    byUserId[usr.id] = createEmptyMemberStat(usr.id);
  });

  const lookup = { idSet, nameToId, usernameToId };

  let totalSalesCount = 0;
  let totalUnitsSold = 0;
  let totalRevenue = 0;
  let totalNetProfit = 0;
  let attributedSalesCount = 0;
  let attributedRevenue = 0;

  (Array.isArray(sales) ? sales : []).forEach((s) => {
    const qty = Math.max(0, Number(s?.qty) || 0);
    const rev = Number(s?.totalRevenue) || 0;
    const profit = Number(s?.netProfit) || 0;

    totalSalesCount += 1;
    totalUnitsSold += qty;
    totalRevenue += rev;
    totalNetProfit += profit;

    const memberId = resolveMemberId(s, lookup);
    if (!memberId || !byUserId[memberId]) return;

    const st = byUserId[memberId];
    st.salesCount += 1;
    st.unitsSold += qty;
    st.revenue += rev;
    st.netProfit += profit;
    trackLatestDate(st, s?.date);

    const itemName = String(s?.itemName || '').trim();
    if (itemName) {
      st._itemQtys[itemName] = (st._itemQtys[itemName] || 0) + qty;
    }

    attributedSalesCount += 1;
    attributedRevenue += rev;
  });

  let totalPurchasesCount = 0;
  let totalSpent = 0;

  (Array.isArray(purchases) ? purchases : []).forEach((p) => {
    const cost = Number(p?.totalCost) || 0;
    totalPurchasesCount += 1;
    totalSpent += cost;

    const memberId = resolveMemberId(p, lookup);
    if (!memberId || !byUserId[memberId]) return;

    const st = byUserId[memberId];
    st.purchasesCount += 1;
    st.totalSpent += cost;
    trackLatestDate(st, p?.date);
  });

  let totalOrdersCount = 0;
  let completedOrdersCount = 0;

  (Array.isArray(orders) ? orders : []).forEach((ord) => {
    totalOrdersCount += 1;
    const isCompleted = ord?.status === 'completed';
    if (isCompleted) completedOrdersCount += 1;

    const creatorId = resolveMemberId(ord, lookup, 'recordedByUserId', 'recordedByName');
    if (creatorId && byUserId[creatorId]) {
      byUserId[creatorId].ordersCreated += 1;
      trackLatestDate(byUserId[creatorId], ord?.date);
    }

    if (isCompleted) {
      const completerId =
        resolveMemberId(ord, lookup, 'completedByUserId', 'completedByName') || creatorId;
      if (completerId && byUserId[completerId]) {
        byUserId[completerId].ordersCompleted += 1;
        const completedDate =
          typeof ord?.completedAt === 'string' && ord.completedAt.length >= 10
            ? ord.completedAt.slice(0, 10)
            : ord?.date;
        trackLatestDate(byUserId[completerId], completedDate);
      }
    }
  });

  let topSeller = null;

  Object.values(byUserId).forEach((st) => {
    st.avgSaleValue = st.salesCount > 0 ? Math.round(st.revenue / st.salesCount) : 0;
    st.revenueSharePct =
      totalRevenue > 0 ? Math.round((st.revenue / totalRevenue) * 100) : 0;

    let bestItem = '';
    let bestQty = 0;
    Object.entries(st._itemQtys).forEach(([name, q]) => {
      if (q > bestQty) {
        bestQty = q;
        bestItem = name;
      }
    });
    st.topItemName = bestItem;
    st.topItemQty = bestQty;
    delete st._itemQtys;

    if (
      st.revenue > 0 &&
      (!topSeller ||
        st.revenue > topSeller.revenue ||
        (st.revenue === topSeller.revenue && st.salesCount > topSeller.salesCount))
    ) {
      const usr = (managedUsers || []).find((u) => u.id === st.userId);
      topSeller = {
        userId: st.userId,
        displayName: usr?.displayName || 'Member',
        avatarUrl: usr?.avatarUrl || '',
        revenue: st.revenue,
        salesCount: st.salesCount,
        unitsSold: st.unitsSold
      };
    }
  });

  return {
    byUserId,
    guildTotals: {
      totalMembers: (managedUsers || []).length,
      totalSalesCount,
      totalUnitsSold,
      totalRevenue,
      totalNetProfit,
      totalPurchasesCount,
      totalSpent,
      totalOrdersCount,
      completedOrdersCount,
      attributedSalesCount,
      unassignedSalesCount: Math.max(0, totalSalesCount - attributedSalesCount),
      attributedRevenue,
      topSeller
    }
  };
}
