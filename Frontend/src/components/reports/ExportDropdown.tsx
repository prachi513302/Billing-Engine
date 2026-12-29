'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { reportService } from '@/services/reportService';
import type { ExportFormat, ReportFilterParams, ReportType } from '@/types/report.types';

export interface ExportDropdownProps {
  reportType: ReportType;
  filters: ReportFilterParams;
  disabled?: boolean;
}

const FORMAT_OPTIONS: Array<{
  format: ExportFormat;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    format: 'pdf',
    label: 'Export PDF',
    description: 'Formatted report via PDFKit',
    icon: FileText,
  },
  {
    format: 'excel',
    label: 'Export Excel (.xlsx)',
    description: 'Styled workbook via ExcelJS',
    icon: FileSpreadsheet,
  },
  {
    format: 'csv',
    label: 'Export CSV',
    description: 'Raw comma-separated file',
    icon: FileText,
  },
];

export function ExportDropdown({ reportType, filters, disabled = false }: ExportDropdownProps) {
  const [open, setOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleExport = async (format: ExportFormat) => {
    setError(null);
    setExportingFormat(format);
    try {
      await reportService.exportReport(reportType, format, filters);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportingFormat(null);
    }
  };

  const isBusy = exportingFormat !== null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled || isBusy}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs sm:text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isBusy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{isBusy ? `Exporting ${exportingFormat.toUpperCase()}...` : 'Export Report'}</span>
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-60 rounded-xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)]"
        >
          {FORMAT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.format}
                type="button"
                role="menuitem"
                disabled={isBusy}
                onClick={() => void handleExport(opt.format)}
                className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-[#EFF6FF] disabled:opacity-60"
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#0F172A]">{opt.label}</span>
                  <span className="block text-[11px] text-slate-500">{opt.description}</span>
                </span>
              </button>
            );
          })}

          {error && (
            <p className="mt-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
