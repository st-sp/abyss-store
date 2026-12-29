import React, { useState } from 'react';
import { Check, Copy, Mail, ShieldAlert } from 'lucide-react';
import type { Lang } from '../data/translations';

export const DEFAULT_SUPPORT_EMAIL = 'abssystore@gmail.com';
export const SUPPORT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidSupportEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 160 && SUPPORT_EMAIL_REGEX.test(trimmed);
}

export function normalizeSupportEmail(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_SUPPORT_EMAIL;
  const trimmed = raw.trim();
  return isValidSupportEmail(trimmed) ? trimmed : DEFAULT_SUPPORT_EMAIL;
}

interface SupportEmailBlockProps {
  email: string;
  lang: Lang;
  variant?: 'footer' | 'drawer';
}

export function SupportEmailBlock({
  email,
  lang,
  variant = 'drawer',
}: SupportEmailBlockProps) {
  const [copied, setCopied] = useState(false);
  const safeEmail = normalizeSupportEmail(email);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(safeEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const input = document.createElement('input');
        input.value = safeEmail;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(input);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      } catch {
        setCopied(false);
      }
    }
  };

  const warningText =
    lang === 'ar'
      ? 'لا ترسل كلمة مرور حسابك عبر البريد'
      : 'Do not send your account password via email.';

  const copyLabel = lang === 'ar' ? 'نسخ' : 'Copy';
  const copiedLabel = lang === 'ar' ? 'تم النسخ' : 'Copied';

  if (variant === 'footer') {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {lang === 'ar' ? 'بريد الدعم:' : 'Support email:'}
          </span>
          <a
            href={`mailto:${safeEmail}`}
            dir="ltr"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A1F5C] underline-offset-4 hover:underline dark:text-sky-300"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span>{safeEmail}</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#0A1F5C]/20 bg-white px-2.5 text-[11px] font-semibold text-[#0A1F5C] transition-colors hover:bg-[#0A1F5C] hover:text-white dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white dark:hover:text-[#0A1F5C]"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? copiedLabel : copyLabel}</span>
          </button>
        </div>
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>{warningText}</span>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
        <a
          href={`mailto:${safeEmail}`}
          dir="ltr"
          className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-[#0A1F5C] underline-offset-4 hover:underline dark:text-sky-300"
        >
          <Mail className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{safeEmail}</span>
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0A1F5C] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#13328A] dark:bg-white dark:text-[#0A1F5C]"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        <span>{warningText}</span>
      </p>
    </div>
  );
}
