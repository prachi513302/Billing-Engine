'use client';

import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

export interface BusinessSearchProps {
  value: string;
  onSearchChange: (debouncedValue: string) => void;
  delayMs?: number;
}

export function BusinessSearch({
  value,
  onSearchChange,
  delayMs = 350,
}: BusinessSearchProps) {
  const [inputValue, setInputValue] = useState(value);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (inputValue !== value) {
        onSearchChange(inputValue);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [delayMs, inputValue, onSearchChange, value]);

  return (
    <div className="relative flex-1 min-w-[220px]">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
      <input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        placeholder="Search by company name or email..."
        aria-label="Search businesses by company name or email"
        className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-9 text-sm text-[#000000] placeholder:text-slate-400 transition-all hover:border-[#93C5FD] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
      />
      {inputValue && (
        <button
          type="button"
          onClick={() => {
            setInputValue('');
            onSearchChange('');
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-[#000000]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
