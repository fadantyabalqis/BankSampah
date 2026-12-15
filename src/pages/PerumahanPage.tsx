'use client';

import { useRouter } from '../lib/router';
import React, { useEffect } from 'react';
import { PerumahanWorkspace } from '../components/perumahan/PerumahanWorkspace';
import { useBsbPlatform } from '../context/BsbPlatformContext';

export default function PerumahanPage() {
  const router = useRouter();
  const {
    authReady,
    userProfile,
    demoMode,
    housingDeposits,
    housingPayments,
    paymentConfig,
    submitHousingDeposit,
    deleteHousingDeposit,
    createPaymentTransaction,
    payBillTransaction,
    confirmPaymentTransaction,
    updateCurrentProfile,
    changeCurrentPassword,
    resetDemoData,
    signOutPortal,
  } = useBsbPlatform();

  const isAuthorizedPerumahan =
    demoMode === 'perumahan' || userProfile?.role === 'perumahan';

  useEffect(() => {
    if (!authReady) return;
    if (!isAuthorizedPerumahan) {
      if (
        userProfile?.role === 'admin' ||
        userProfile?.role === 'sekretaris'
      ) {
        router.replace('/admin');
      } else if (userProfile?.role === 'pembeli' || demoMode === 'buyer') {
        router.replace('/pembeli');
      } else {
        router.replace('/masuk?tab=perumahan');
      }
    }
  }, [authReady, isAuthorizedPerumahan, userProfile, demoMode, router]);

  if (!authReady || !isAuthorizedPerumahan || !userProfile) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg)] flex items-center justify-center text-sm font-ui text-[var(--accent-text)]">
        Memeriksa akses Portal Perumahan BSB...
      </div>
    );
  }

  return (
    <PerumahanWorkspace
      profile={userProfile}
      isDemoMode={demoMode === 'perumahan'}
      deposits={housingDeposits}
      payments={housingPayments}
      paymentConfig={paymentConfig}
      onSubmitDeposit={submitHousingDeposit}
      onDeleteDeposit={deleteHousingDeposit}
      onCreatePayment={createPaymentTransaction}
      onPayBill={payBillTransaction}
      onConfirmPayment={confirmPaymentTransaction}
      onUpdateProfile={updateCurrentProfile}
      onChangePassword={changeCurrentPassword}
      onResetDemoData={resetDemoData}
      onBackPublic={() => router.push('/')}
      onSignOut={async () => {
        await signOutPortal();
        router.push('/');
      }}
    />
  );
}
