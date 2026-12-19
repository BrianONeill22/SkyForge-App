import { useState, useEffect, useRef, useMemo } from 'react';
import {
  CLOUD_DOMAIN_KEYS,
  extractDomainPayload,
  connectCloudLedger,
  pushDomainToCloud,
  startPresenceHeartbeat
} from '../services/cloudSync';

export function useCloudSync({
  ledgerSnapshot,
  applyRemoteSnapshot,
  workerProfile,
  profileOnlineStatus
}) {
  const [cloudUser, setCloudUser] = useState(null);
  const [cloudStatus, setCloudStatus] = useState('connecting');
  const [cloudErrorMsg, setCloudErrorMsg] = useState('');
  const [sessionId] = useState(
    () => `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [presenceList, setPresenceList] = useState([]);

  const domainsColRef = useRef(null);
  const presenceColRef = useRef(null);
  const isApplyingRemoteRef = useRef(false);
  const hasHydratedFromCloudRef = useRef(false);
  const saveTimeoutRef = useRef(null);
  const writeSeqByDomainRef = useRef({});
  const lastSyncedHashByDomainRef = useRef({});
  const applyRemoteRef = useRef(applyRemoteSnapshot);
  applyRemoteRef.current = applyRemoteSnapshot;

  useEffect(() => {
    let activeConnection = null;
    let cancelled = false;

    async function init() {
      try {
        const connection = await connectCloudLedger({
          onAuthUser: (user) => {
            if (!cancelled) setCloudUser(user);
          },
          onPresenceUpdate: (active) => {
            if (!cancelled) setPresenceList(active);
          },
          onRemoteDomains: (domainUpdates, { isLegacyMigration = false } = {}) => {
            if (cancelled) return;

            if (isLegacyMigration && domainUpdates.__legacyFull) {
              const legacyData = domainUpdates.__legacyFull.data || {};
              isApplyingRemoteRef.current = true;
              applyRemoteRef.current(legacyData);
              setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 80);
              // Leave hashes empty so the next save cycle writes migrated per-domain docs
              lastSyncedHashByDomainRef.current = {};
              hasHydratedFromCloudRef.current = true;
              return;
            }

            const mergedPartial = {};
            let hasAnyChange = false;

            Object.entries(domainUpdates).forEach(([domainKey, { data, metadata }]) => {
              if (hasHydratedFromCloudRef.current) {
                if (metadata?.hasPendingWrites) return;
                if (
                  data?.lastWriteSessionId === sessionId &&
                  (Number(data?.lastWriteSeq) || 0) <= (writeSeqByDomainRef.current[domainKey] || 0)
                ) {
                  return;
                }
              }

              const cleanPayload = extractDomainPayload(data, domainKey);
              Object.assign(mergedPartial, cleanPayload);
              lastSyncedHashByDomainRef.current[domainKey] = JSON.stringify(cleanPayload);
              hasAnyChange = true;
            });

            if (hasAnyChange) {
              isApplyingRemoteRef.current = true;
              applyRemoteRef.current(mergedPartial);
              setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 80);
            }
            hasHydratedFromCloudRef.current = true;
          },
          onStatusChange: (status, errMsg) => {
            if (cancelled) return;
            if (status === 'synced') {
              hasHydratedFromCloudRef.current = true;
            }
            setCloudStatus(status);
            setCloudErrorMsg(errMsg || '');
          }
        });

        if (cancelled) {
          connection?.disconnect();
          return;
        }

        if (connection) {
          activeConnection = connection;
          domainsColRef.current = connection.domainsColRef;
          presenceColRef.current = connection.presenceColRef;
        }
      } catch (err) {
        if (!cancelled) {
          setCloudStatus('offline');
          setCloudErrorMsg(err?.message || 'Cloud sync initialization failed.');
        }
      }
    }

    init();

    return () => {
      cancelled = true;
      activeConnection?.disconnect();
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!cloudUser || !presenceColRef.current) return undefined;
    return startPresenceHeartbeat({
      presenceColRef: presenceColRef.current,
      sessionId,
      workerProfile,
      profileOnlineStatus
    });
  }, [cloudUser, sessionId, workerProfile, profileOnlineStatus]);

  useEffect(() => {
    if (!cloudUser || !domainsColRef.current || !hasHydratedFromCloudRef.current) return;
    if (isApplyingRemoteRef.current) return;

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      saveTimeoutRef.current = null;
      const changedDomains = [];

      CLOUD_DOMAIN_KEYS.forEach((domainKey) => {
        const payload = extractDomainPayload(ledgerSnapshot, domainKey);
        const hash = JSON.stringify(payload);
        if (lastSyncedHashByDomainRef.current[domainKey] !== hash) {
          changedDomains.push({ domainKey, payload, hash });
        }
      });

      if (changedDomains.length === 0) return;

      try {
        await Promise.all(
          changedDomains.map(({ domainKey, payload, hash }) => {
            const nextSeq = (writeSeqByDomainRef.current[domainKey] || 0) + 1;
            writeSeqByDomainRef.current[domainKey] = nextSeq;
            lastSyncedHashByDomainRef.current[domainKey] = hash;
            return pushDomainToCloud(domainsColRef.current, domainKey, payload, {
              sessionId,
              writeSeq: nextSeq
            });
          })
        );
        setCloudStatus('synced');
      } catch (err) {
        // Clear hashes of failed writes so the next edit retries them
        changedDomains.forEach(({ domainKey }) => {
          delete lastSyncedHashByDomainRef.current[domainKey];
        });
        setCloudStatus('offline');
        setCloudErrorMsg(err?.message || 'Failed to sync changes to cloud.');
      }
    }, 400);
  }, [cloudUser, ledgerSnapshot, sessionId]);

  const presenceStats = useMemo(() => {
    const activeSessions =
      presenceList.length > 0
        ? presenceList
        : [
            {
              id: sessionId,
              isViewing: true,
              isProfileOnline: Boolean(workerProfile) && profileOnlineStatus,
              userId: workerProfile?.userId || workerProfile?.id || null,
              profileName: workerProfile?.name || 'Visitor'
            }
          ];

    const viewersCount = activeSessions.length;
    const onlineProfileSessions = activeSessions.filter((s) => s.isProfileOnline);
    const uniqueProfileKeys = new Set(
      onlineProfileSessions.map((s) => s.userId || s.profileName || s.id)
    );

    return {
      viewersCount,
      activeProfilesCount: uniqueProfileKeys.size,
      onlineProfileSessions
    };
  }, [presenceList, sessionId, workerProfile, profileOnlineStatus]);

  return {
    cloudStatus,
    cloudErrorMsg,
    presenceStats
  };
}
