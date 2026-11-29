'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useUser, useClerk } from '@clerk/nextjs';
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react';

interface UserAccountMenuProps {
  isAdmin?: boolean;
}

export default function UserAccountMenu({ isAdmin = false }: UserAccountMenuProps) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  const displayName =
    user?.fullName?.trim() ||
    user?.firstName?.trim() ||
    (email ? email.split('@')[0] : 'Alumno DM2A');

  const initial = (displayName.charAt(0) || 'A').toUpperCase();

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut({ redirectUrl: '/' });
    } catch {
      setIsSigningOut(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={`Cuenta de ${displayName}`}
        className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
      >
        {user?.imageUrl ? (
          <img
            src={user.imageUrl}
            alt=""
            width={22}
            height={22}
            referrerPolicy="no-referrer"
            className="w-[22px] h-[22px] rounded-full object-cover border border-[var(--rule-hairline)] shrink-0"
          />
        ) : (
          <span
            aria-hidden="true"
            className="w-[22px] h-[22px] rounded-full bg-[var(--sig-active)] text-[var(--sig-active-ink)] font-mono-tabular text-[11px] font-bold inline-flex items-center justify-center shrink-0"
          >
            {initial}
          </span>
        )}
        <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
        <ChevronDown
          size={13}
          className={`text-[var(--ink-muted)] transition-transform duration-100 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-60 bg-[var(--bg-panel)] border border-[var(--rule-strong)] shadow-sm rounded-[2px] py-1.5 z-50"
        >
          <div className="px-3 py-2 border-b border-[var(--rule-hairline)]">
            <p className="text-xs font-bold text-[var(--ink-primary)] truncate">{displayName}</p>
            {email && (
              <p className="text-[11px] font-mono-tabular text-[var(--ink-muted)] truncate mt-0.5">
                {email}
              </p>
            )}
          </div>

          {isAdmin && (
            <Link
              href="/admin"
              prefetch={false}
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <ShieldCheck size={14} className="text-[var(--sig-active)] shrink-0" />
              <span>Panel de administración</span>
            </Link>
          )}

          <button
            type="button"
            role="menuitem"
            disabled={isSigningOut}
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[var(--sig-danger)] hover:bg-[var(--sig-danger-bg)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut size={14} className="shrink-0" />
            <span>{isSigningOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
