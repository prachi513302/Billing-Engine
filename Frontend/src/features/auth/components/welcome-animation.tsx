'use client';

import React, { useEffect, useState } from 'react';

const FULL_TEXT = 'Welcome to BillSphere';

export function WelcomeHeading() {
  const [displayedCount, setDisplayedCount] = useState(0);
  const [showCaret, setShowCaret] = useState(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplayedCount(FULL_TEXT.length);
      setShowCaret(false);
      return;
    }

    let index = 0;
    let caretTimeout: number | undefined;
    const interval = window.setInterval(() => {
      index += 1;
      setDisplayedCount(index);

      if (index >= FULL_TEXT.length) {
        window.clearInterval(interval);
        caretTimeout = window.setTimeout(() => {
          setShowCaret(false);
        }, 1200);
      }
    }, 65);

    return () => {
      window.clearInterval(interval);
      if (caretTimeout !== undefined) {
        window.clearTimeout(caretTimeout);
      }
    };
  }, []);

  const currentText = FULL_TEXT.slice(0, displayedCount);
  const isComplete = displayedCount >= FULL_TEXT.length;

  return (
    <div className="flex flex-col items-center space-y-3">
      <h1
        aria-label={FULL_TEXT}
        className="min-h-[40px] sm:min-h-[44px] text-[28px] sm:text-[34px] font-extrabold tracking-tight text-[#2563EB] leading-tight"
      >
        <span aria-hidden="true">{currentText}</span>
        {showCaret && (
          <span
            aria-hidden="true"
            className="animate-welcome-caret ml-0.5 inline-block h-[0.95em] w-[3px] translate-y-[2px] rounded-full bg-[#2563EB]"
          />
        )}
      </h1>
      <div
        className={`h-[3.5px] w-24 rounded-full bg-[#2563EB] transition-opacity duration-300 ${
          isComplete ? 'animate-welcome-line opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />
    </div>
  );
}
