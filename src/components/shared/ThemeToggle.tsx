'use client';

import { Moon, Sun } from 'lucide-react';
import React from 'react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap Hutan'}
      title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap Hutan'}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 shrink-0 text-[var(--accent-warm)]" />
          {!compact && <span>Terang</span>}
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]" />
          {!compact && <span>Gelap</span>}
        </>
      )}
    </button>
  );
};
