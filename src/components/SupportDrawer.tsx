import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Check, Copy, LogIn, MessageCircle, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { COPY, type Lang } from '../data/translations';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';

interface SupportDrawerProps {
  open: boolean;
  lang: Lang;
  user: User | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
}

export function SupportDrawer({ open, lang, user, onClose, onSignIn }: SupportDrawerProps) {
  const t = COPY[lang];
  const [copied, setCopied] = useState(false);
  const [subject, setSubject] = useState('');
  const [contactHandle, setContactHandle] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    const s = subject.trim();
    const c = contactHandle.trim();
    const m = message.trim();

    if (s.length < 2 || c.length < 2 || m.length < 5) {
      setError(
        lang === 'ar'
          ? 'يرجى تعبئة جميع الحقول بشكل صحيح.'
          : 'Please fill out all fields accurately.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'supportMessages'), {
        userId: user.uid,
        authorName: (user.displayName || 'Customer').slice(0, 80),
        contactHandle: c.slice(0, 80),
        subject: s.slice(0, 100),
        message: m.slice(0, 600),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      setSent(true);
      setSubject('');
      setContactHandle('');
      setMessage('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'supportMessages');
      } catch {
        setError(t.errorGeneric);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] shadow-2xl sm:rounded-3xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-white/20" />
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="h-5 w-5 text-[#0A1F5C] dark:text-sky-300" />
            <div>
              <h2 id="support-drawer-title" className="text-lg font-bold">
                {t.supportTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.supportSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
            <span className="truncate text-xs font-medium" dir="ltr">
              {ADMIN_EMAIL}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0A1F5C] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#13328A] dark:bg-white dark:text-[#0A1F5C]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t.copied : t.copyContact}</span>
            </button>
          </div>

          {sent ? (
            <div className="rounded-2xl border border-[#0A1F5C]/15 bg-[#F2F6FC] p-4 text-center text-sm font-medium dark:border-white/15 dark:bg-white/5">
              {t.messageSent}
            </div>
          ) : !user ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 p-4 text-center dark:border-white/10">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {t.loginForSupport}
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
              >
                <LogIn className="h-4 w-4" />
                <span>{t.signIn}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                required
                maxLength={100}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={t.supportSubject}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
              />
              <input
                type="text"
                required
                maxLength={80}
                value={contactHandle}
                onChange={(e) => setContactHandle(e.target.value)}
                placeholder={t.supportHandle}
                dir="ltr"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
              />
              <textarea
                rows={3}
                required
                maxLength={600}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t.supportMessage}
                className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
              />
              {error && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-xl bg-[#0A1F5C] text-sm font-semibold text-white transition-colors hover:bg-[#13328A] disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
              >
                {submitting ? t.loading : t.sendMessage}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
