import React, { useState } from 'react';
import { ForgeProvider, useForgeAuth } from './context/ForgeContext';
import { useDocumentBranding } from './hooks/useDocumentBranding';
import ForgeErrorBoundary from './components/common/ForgeErrorBoundary';
import Toast from './components/common/Toast';
import Header from './components/layout/Header';
import PublicPriceList from './components/public/PublicPriceList';
import LoginView from './components/auth/LoginView';
import WorkerPortal from './components/portal/WorkerPortal';
import ResetConfirmModal from './components/admin/ResetConfirmModal';

function SkyforgeShell() {
  useDocumentBranding();

  const { viewMode, setViewMode, workerProfile, effectiveAdminUnlocked, signOut } = useForgeAuth();

  const [showResetModal, setShowResetModal] = useState(false);
  const [requestedTab, setRequestedTab] = useState(null);

  const handleOpenAdmin = () => {
    setViewMode('worker');
    setRequestedTab({ tab: 'profiles', nonce: Date.now() });
  };

  const handleEditUpgradesInArmory = () => {
    setViewMode('worker');
    setRequestedTab({ tab: 'pricing', subSection: 'upgrades', nonce: Date.now() });
  };

  const handleSignOut = () => {
    setShowResetModal(false);
    signOut();
  };

  return (
    <div className="min-h-screen bg-[#0c0c0e] text-zinc-100 font-sans selection:bg-amber-500/30 selection:text-amber-200">
      <Toast />

      <Header onOpenAdmin={handleOpenAdmin} onSignOut={handleSignOut} />

      {viewMode === 'public' && (
        <PublicPriceList onEditUpgradesInArmory={handleEditUpgradesInArmory} />
      )}
      {viewMode === 'login' && <LoginView />}
      {viewMode === 'worker' && workerProfile && (
        <WorkerPortal
          requestedTab={requestedTab}
          onOpenResetModal={() => setShowResetModal(true)}
        />
      )}

      {showResetModal && effectiveAdminUnlocked && (
        <ResetConfirmModal onClose={() => setShowResetModal(false)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ForgeErrorBoundary>
      <ForgeProvider>
        <SkyforgeShell />
      </ForgeProvider>
    </ForgeErrorBoundary>
  );
}
