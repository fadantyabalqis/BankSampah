'use client';

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Terjadi gangguan saat memuat data aplikasi.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendlyMessage = `Akses data terkendala (${parsed.operationType ?? 'operasi'}: ${parsed.path ?? '-'}). Pastikan akun Anda memiliki hak akses yang sesuai.`;
        }
      } catch {
        if (this.state.message) {
          friendlyMessage = this.state.message;
        }
      }

      return (
        <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text-primary)] flex items-center justify-center p-6">
          <div className="max-w-md w-full cprep-card p-8">
            <h1 className="font-display text-xl font-bold text-[var(--err-text)] mb-2">
              Terjadi Kendala Aplikasi
            </h1>
            <p className="text-sm text-[var(--text-muted)] mb-6 leading-relaxed">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 cprep-btn-primary text-sm cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
