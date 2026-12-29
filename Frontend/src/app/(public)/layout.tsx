import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import { MotionProvider } from '@/components/animations/MotionProvider';
import { Footer } from '@/components/public/Footer';
import { Navbar } from '@/components/public/Navbar';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'BillSphere – Simplify Your Business Billing',
    template: '%s | BillSphere',
  },
  description:
    'Modern SaaS billing engine for automated invoicing, recurring subscriptions, tax compliance, and real-time revenue analytics.',
};

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <div
        className={`${geist.variable} ${geistMono.variable} min-h-screen flex flex-col bg-white text-navy-900 [--font-inter:var(--font-geist-sans)] [--font-jetbrains-mono:var(--font-geist-mono)]`}
        style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif' }}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-600/40 focus:ring-offset-2"
        >
          Skip to main content
        </a>

        <Navbar />

        <main id="main-content" className="flex-1 w-full">
          {children}
        </main>

        <Footer />
      </div>
    </MotionProvider>
  );
}
