import { useCallback } from 'react';
import { ROLE_PRESETS } from '../../data/roles';
import { getLocalDateString } from '../../utils/formatters';
import { sanitizeAvatarUrl } from '../../utils/avatarImage';

export function useAccountActions({ managedUsers, setManagedUsers, showToast }) {
  const createManagedUser = useCallback(
    ({
      displayName: rawDisplay,
      username: rawUsername,
      password: rawPassword,
      role,
      avatarUrl: rawAvatar = ''
    }) => {
      const displayName = rawDisplay.trim();
      const username = rawUsername.trim();
      const password = rawPassword.trim();
      if (!displayName || !username || !password) {
        showToast('Please fill in Name, Username, and Password.', 'error');
        return false;
      }
      const exists = managedUsers.some(
        (u) => u.username.trim().toLowerCase() === username.toLowerCase()
      );
      if (exists) {
        showToast(`Username "${username}" is already taken.`, 'error');
        return false;
      }

      const preset = ROLE_PRESETS[role] || ROLE_PRESETS.smith;
      const cleanAvatar = sanitizeAvatarUrl(rawAvatar);
      const createdUser = {
        id: `usr_${Date.now()}`,
        displayName,
        username,
        password,
        role,
        title: preset.title,
        isOnline: true,
        permissions: { ...preset.permissions },
        createdAt: getLocalDateString(0),
        ...(cleanAvatar ? { avatarUrl: cleanAvatar } : {})
      };

      setManagedUsers((prev) => [...prev, createdUser]);
      showToast(`Created ${preset.label} account for ${displayName} (@${username})!`);
      return true;
    },
    [managedUsers, setManagedUsers, showToast]
  );

  const updateUserAvatar = useCallback(
    (userId, rawAvatarUrl) => {
      if (!userId) return false;
      const cleanAvatar = sanitizeAvatarUrl(rawAvatarUrl);
      if (rawAvatarUrl && !cleanAvatar) {
        showToast('Image must be a valid image file or https:// URL.', 'error');
        return false;
      }
      setManagedUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          if (!cleanAvatar) {
            const { avatarUrl: _removed, ...rest } = u;
            return rest;
          }
          return { ...u, avatarUrl: cleanAvatar };
        })
      );
      showToast(cleanAvatar ? 'Profile picture updated.' : 'Profile picture removed.');
      return true;
    },
    [setManagedUsers, showToast]
  );

  const updateUserRole = useCallback(
    (userId, nextRole) => {
      const preset = ROLE_PRESETS[nextRole] || ROLE_PRESETS.smith;
      setManagedUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                role: nextRole,
                title: preset.title,
                permissions: { ...preset.permissions }
              }
            : u
        )
      );
      showToast(`Updated user role to ${preset.label}.`);
    },
    [setManagedUsers, showToast]
  );

  const toggleUserPermission = useCallback(
    (userId, permKey) => {
      setManagedUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const currentPerms = u.permissions || ROLE_PRESETS[u.role]?.permissions || {};
          const nextVal = !currentPerms[permKey];
          const updatedPerms = { ...currentPerms, [permKey]: nextVal };
          return {
            ...u,
            role: permKey === 'isAdmin' && nextVal ? 'admin' : u.role,
            permissions: updatedPerms
          };
        })
      );
    },
    [setManagedUsers]
  );

  const toggleManagedUserOnline = useCallback(
    (userId) => {
      setManagedUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, isOnline: u.isOnline === false ? true : false } : u
        )
      );
    },
    [setManagedUsers]
  );

  const setManagedUserOnline = useCallback(
    (userId, isOnline) => {
      setManagedUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isOnline } : u)));
    },
    [setManagedUsers]
  );

  const deleteManagedUser = useCallback(
    (userId) => {
      setManagedUsers((prev) => prev.filter((u) => u.id !== userId));
      showToast('User account removed.');
    },
    [setManagedUsers, showToast]
  );

  return {
    createManagedUser,
    updateUserAvatar,
    updateUserRole,
    toggleUserPermission,
    toggleManagedUserOnline,
    setManagedUserOnline,
    deleteManagedUser
  };
}
