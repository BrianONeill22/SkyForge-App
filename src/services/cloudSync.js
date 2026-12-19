import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot
} from 'firebase/firestore';
import {
  resolveActiveFirebaseConfig,
  resolveCloudAppId,
  resolveInitialAuthToken
} from '../config/firebaseConfig';

export const CLOUD_DOMAINS = {
  materials: ['materials', 'materialCategories', 'seedCatalogPackVersion'],
  catalog: ['catalogItems', 'categories', 'subCategories', 'weaponUpgrades', 'seedCatalogPackVersion'],
  transactions: ['sales', 'purchases'],
  orders: ['orders'],
  users: ['managedUsers'],
  settings: [
    'profitMarginPct',
    'lowCostThreshold',
    'lowCostFlatProfit',
    'buyBackRatePct',
    'parchmentPriceModes'
  ],
  patrons: ['patronNotes'],
  activity: ['activityLog']
};

export const CLOUD_DOMAIN_KEYS = Object.keys(CLOUD_DOMAINS);

export function extractDomainPayload(snapshot, domainKey) {
  const fields = CLOUD_DOMAINS[domainKey] || [];
  const payload = {};
  fields.forEach((field) => {
    if (snapshot && Object.prototype.hasOwnProperty.call(snapshot, field)) {
      payload[field] = snapshot[field];
    }
  });
  return payload;
}

export async function connectCloudLedger({
  onAuthUser,
  onPresenceUpdate,
  onRemoteDomains,
  onStatusChange
}) {
  const activeConfig = resolveActiveFirebaseConfig();
  if (!activeConfig) {
    onStatusChange('offline', 'Cloud keys not configured yet — running in single-session mode.');
    return null;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(activeConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const resolvedAppId = resolveCloudAppId();

  const legacyStateDocRef = doc(db, 'artifacts', resolvedAppId, 'public', 'data', 'forge_state', 'main');
  const domainsColRef = collection(db, 'artifacts', resolvedAppId, 'public', 'data', 'forge_domains');
  const presenceColRef = collection(db, 'artifacts', resolvedAppId, 'public', 'data', 'presence');

  const initialToken = resolveInitialAuthToken();
  if (initialToken) {
    await signInWithCustomToken(auth, initialToken);
  } else {
    await signInAnonymously(auth);
  }

  let unsubscribeDomains = null;
  let unsubscribePresence = null;
  let hasCheckedLegacy = false;

  const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
    onAuthUser(user || null);
    if (!user) return;

    unsubscribePresence = onSnapshot(
      presenceColRef,
      (snap) => {
        const now = Date.now();
        const active = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() || {};
          if (d.lastSeen && now - d.lastSeen < 45000) {
            active.push({ id: docSnap.id, ...d });
          }
        });
        onPresenceUpdate(active);
      },
      () => {}
    );

    unsubscribeDomains = onSnapshot(
      domainsColRef,
      async (snap) => {
        if (snap.empty && !hasCheckedLegacy) {
          hasCheckedLegacy = true;
          try {
            const legacySnap = await getDoc(legacyStateDocRef);
            if (legacySnap.exists()) {
              const legacyData = legacySnap.data() || {};
              onRemoteDomains(
                { __legacyFull: { data: legacyData, metadata: legacySnap.metadata } },
                { isLegacyMigration: true }
              );
              onStatusChange('synced', '');
              return;
            }
          } catch {
            // Fall through to mark synced with current local state
          }
          onStatusChange('synced', '');
          return;
        }

        hasCheckedLegacy = true;
        const domainUpdates = {};
        const changes = snap.docChanges();
        const docsToProcess = changes.length > 0 ? changes.map((c) => c.doc) : snap.docs;

        docsToProcess.forEach((docSnap) => {
          if (!docSnap.exists()) return;
          if (!CLOUD_DOMAINS[docSnap.id]) return;
          domainUpdates[docSnap.id] = {
            data: docSnap.data() || {},
            metadata: docSnap.metadata
          };
        });

        if (Object.keys(domainUpdates).length > 0) {
          onRemoteDomains(domainUpdates, { isLegacyMigration: false });
        }
        onStatusChange('synced', '');
      },
      (err) => {
        onStatusChange('offline', err?.message || 'Unable to reach live cloud ledger.');
      }
    );
  });

  return {
    domainsColRef,
    legacyStateDocRef,
    presenceColRef,
    disconnect() {
      if (unsubscribeDomains) unsubscribeDomains();
      if (unsubscribePresence) unsubscribePresence();
      if (unsubscribeAuth) unsubscribeAuth();
    }
  };
}

export async function pushDomainToCloud(domainsColRef, domainKey, payload, meta = {}) {
  const domainDocRef = doc(domainsColRef, domainKey);
  await setDoc(
    domainDocRef,
    {
      ...payload,
      ...(meta.sessionId ? { lastWriteSessionId: meta.sessionId } : {}),
      ...(meta.writeSeq ? { lastWriteSeq: meta.writeSeq } : {}),
      updatedAt: new Date().toISOString()
    },
    { merge: true }
  );
}

export function startPresenceHeartbeat({ presenceColRef, sessionId, workerProfile, profileOnlineStatus }) {
  const myPresenceDoc = doc(presenceColRef, sessionId);

  const writeHeartbeat = () => {
    const hasSignedInProfile = Boolean(workerProfile);
    const isProfileVisibleOnline = hasSignedInProfile && profileOnlineStatus;
    setDoc(
      myPresenceDoc,
      {
        lastSeen: Date.now(),
        isViewing: true,
        hasProfile: hasSignedInProfile,
        isProfileOnline: isProfileVisibleOnline,
        userId: workerProfile?.userId || workerProfile?.id || null,
        profileName: workerProfile?.name || 'Visitor',
        role: workerProfile?.roleType || 'visitor'
      },
      { merge: true }
    ).catch(() => {});
  };

  writeHeartbeat();
  const interval = setInterval(writeHeartbeat, 15000);

  const handleBeforeUnload = () => {
    deleteDoc(myPresenceDoc).catch(() => {});
  };
  window.addEventListener('beforeunload', handleBeforeUnload);

  return () => {
    clearInterval(interval);
    window.removeEventListener('beforeunload', handleBeforeUnload);
  };
}
