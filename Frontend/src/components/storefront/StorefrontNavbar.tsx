'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, Menu, User, X } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { authService } from '@/features/auth/services/auth.service';
import { storefrontImageUrl } from '@/lib/storefront-api';
import type { PublicBusinessProfile } from '@/types/storefront.types';
import { getBusinessInitials } from './format';

export function StorefrontNavbar({ business }: { business: PublicBusinessProfile }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const base = `/store/${business.slug}`;
  const logoSrc = storefrontImageUrl(business.logoUrl);

  const navLinks = [
    { href: base, label: 'Home', exact: true },
    { href: `${base}/services`, label: 'Services', exact: false },
    { href: `${base}/pricing`, label: 'Pricing', exact: false },
    { href: `${base}/companies`, label: 'Companies', exact: false },
    { href: `${base}/contact`, label: 'Contact', exact: false },
    { href: `${base}/about`, label: 'About', exact: false },
  ];

  const customerUser = isAuthenticated && user?.accountType === 'CUSTOMER' ? user : null;

  // Gently hydrate existing session cookie without redirecting public visitors.
  useEffect(() => {
    if (isAuthenticated) return;
    let active = true;
    authService
      .refresh()
      .then((session) => {
        if (active && session?.user && session?.accessToken) {
          setSession(session.user, session.accessToken);
        }
      })
      .catch(() => {
        // Visitor is signed out — keep public view intact.
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, setSession]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authService.logout();
    } catch {
      // Clear local session regardless of server response.
    } finally {
      clearSession();
      setLoggingOut(false);
      setMobileOpen(false);
      router.refresh();
    }
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full transition-all duration-300',
        scrolled
          ? 'border-b border-slate-200/80 bg-white/95 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.12)] backdrop-blur-md'
          : 'border-b border-slate-100 bg-white/85 backdrop-blur-sm',
      )}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href={base}
          className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
        >
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={`${business.name} logo`}
              className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white shadow-sm"
            >
              {getBusinessInitials(business.name)}
            </span>
          )}
          <span className="truncate text-base font-bold tracking-tight text-navy-900 sm:text-lg max-w-[180px] sm:max-w-[260px]">
            {business.name}
          </span>
        </Link>

        <nav aria-label="Business navigation" className="hidden lg:flex lg:items-center lg:gap-1">
          <ul className="flex items-center gap-1">
            {navLinks.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative inline-flex items-center rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                      active
                        ? 'font-semibold text-brand-700'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-navy-900',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={`store-nav-active-${business.slug}`}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 -z-10 rounded-lg bg-brand-50 ring-1 ring-brand-200/70"
                        aria-hidden="true"
                      />
                    )}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          {customerUser ? (
            <div className="flex items-center gap-2">
              <Link
                href={`${base}/get-started`}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-navy-800 transition-colors hover:bg-slate-100"
              >
                <User className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{customerUser.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <>
              <Link
                href={`${base}/login`}
                className="inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-100 hover:text-brand-700"
              >
                Sign In
              </Link>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href={`${base}/pricing`}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.55)] transition-colors hover:bg-brand-700"
                >
                  Get Started
                </Link>
              </motion.div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-800 transition-colors hover:bg-slate-50 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-slate-200/80 bg-white lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="mx-auto max-w-7xl space-y-1 px-4 py-4">
              {navLinks.map((item) => {
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'block rounded-xl px-4 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-brand-50 font-semibold text-brand-700'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                {customerUser ? (
                  <>
                    <Link
                      href={`${base}/get-started`}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-navy-800"
                    >
                      <User className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      <span className="truncate">{customerUser.fullName}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      disabled={loggingOut}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`${base}/login`}
                      className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-navy-800 hover:bg-slate-50"
                    >
                      Sign In
                    </Link>
                    <Link
                      href={`${base}/pricing`}
                      className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700"
                    >
                      Get Started
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
