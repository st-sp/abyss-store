import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, LogIn, MessageSquarePlus, ShieldCheck, Star, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { CATALOG_ITEMS } from '../data/catalog';
import { COPY, type Lang } from '../data/translations';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface ReviewRecord {
  id: string;
  userId: string;
  authorName: string;
  serviceTitle: string;
  orderId: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt?: { seconds: number } | null;
}

export interface UserOrderOption {
  id: string;
  itemTitleAr: string;
  itemTitleEn: string;
}

interface ReviewsSectionProps {
  lang: Lang;
  reviews: ReviewRecord[];
  loading: boolean;
  user: User | null;
  userOrders: UserOrderOption[];
  onSignIn: () => Promise<void>;
  onReviewAdded: () => void;
}

export function ReviewsSection({
  lang,
  reviews,
  loading,
  user,
  userOrders,
  onSignIn,
  onReviewAdded,
}: ReviewsSectionProps) {
  const t = COPY[lang];
  const [modalOpen, setModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [serviceTitle, setServiceTitle] = useState(CATALOG_ITEMS[0].titleEn);
  const [orderId, setOrderId] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    const cleanComment = comment.trim();
    if (cleanComment.length < 5 || cleanComment.length > 500) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة رأي بين 5 و 500 حرف.'
          : 'Please write between 5 and 500 characters.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const hasMatchingOrder = orderId.length > 0 && userOrders.some((o) => o.id === orderId);
      await addDoc(collection(db, 'reviews'), {
        userId: user.uid,
        authorName: (user.displayName || 'Customer').slice(0, 60),
        serviceTitle: serviceTitle.slice(0, 100),
        orderId: hasMatchingOrder ? orderId : '',
        rating,
        comment: cleanComment,
        verifiedPurchase: hasMatchingOrder,
        createdAt: serverTimestamp(),
      });
      setSuccess(true);
      setComment('');
      setOrderId('');
      onReviewAdded();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'reviews');
      } catch {
        setError(t.errorGeneric);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="relative scroll-mt-20 overflow-hidden bg-transparent"
    >
      <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex flex-col gap-4 border-b border-[#0A1F5C]/12 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight text-[#0A1533] sm:text-3xl dark:text-white">
            {t.reviewsTitle}
          </h2>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            {t.reviewsSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSuccess(false);
            setError('');
            setModalOpen(true);
          }}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#0A1F5C]/20 bg-white/80 px-4 text-xs font-semibold whitespace-nowrap text-[#0A1F5C] backdrop-blur-md transition-colors hover:bg-white dark:border-white/20 dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/15"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>{t.writeReview}</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-600 dark:text-slate-300">
          {t.loading}
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#0A1F5C]/20 bg-white/70 px-6 py-12 text-center backdrop-blur-md dark:border-white/15 dark:bg-white/[0.05]">
          <ShieldCheck className="mx-auto mb-3 h-9 w-9 text-[#0A1F5C]/75 dark:text-sky-300/85" />
          <h3 className="text-base font-bold text-[#0A1533] dark:text-white">
            {t.noReviewsTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.noReviewsDesc}
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="flex flex-col gap-3 rounded-2xl border border-[#0A1F5C]/12 bg-white/80 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5" aria-label={`${rev.rating} / 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-4 w-4 ${
                        star <= rev.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-200 dark:text-slate-700'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {rev.serviceTitle}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {rev.comment}
              </p>
              <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                <span className="font-semibold text-[#0A1533] dark:text-white">
                  {rev.authorName}
                </span>
                {rev.verifiedPurchase && (
                  <span className="inline-flex items-center gap-1 text-[#0A1F5C] dark:text-sky-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t.verifiedOrderBadge}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Review Submission Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] shadow-2xl sm:rounded-3xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/10">
              <h3 className="text-lg font-bold">{t.writeReview}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              {success ? (
                <div className="space-y-4 py-4 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-[#0A1F5C] dark:text-sky-300" />
                  <p className="text-sm font-semibold">{t.reviewSubmitted}</p>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-11 w-full rounded-xl bg-[#0A1F5C] text-sm font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
                  >
                    {t.close}
                  </button>
                </div>
              ) : !user ? (
                <div className="space-y-4 py-3 text-center">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {t.reviewLoginPrompt}
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] text-sm font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{t.signIn}</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold">{t.reviewRatingLabel}</span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRating(value)}
                          aria-label={`${value}`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 transition-colors hover:border-[#0A1F5C] dark:border-white/15"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              value <= rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="review-service"
                      className="mb-1.5 block text-xs font-semibold"
                    >
                      {t.reviewServiceLabel}
                    </label>
                    <select
                      id="review-service"
                      value={serviceTitle}
                      onChange={(e) => setServiceTitle(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-[#0B142C] dark:focus:border-white"
                    >
                      {CATALOG_ITEMS.map((item) => (
                        <option key={item.id} value={lang === 'ar' ? item.titleAr : item.titleEn}>
                          {lang === 'ar' ? item.titleAr : item.titleEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  {userOrders.length > 0 && (
                    <div>
                      <label htmlFor="review-order" className="mb-1.5 block text-xs font-semibold">
                        {lang === 'ar' ? 'ربط بطلب سابق (اختياري)' : 'Link an order (optional)'}
                      </label>
                      <select
                        id="review-order"
                        value={orderId}
                        onChange={(e) => setOrderId(e.target.value)}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-[#0B142C] dark:focus:border-white"
                      >
                        <option value="">{lang === 'ar' ? 'بدون ربط' : 'None'}</option>
                        {userOrders.map((ord) => (
                          <option key={ord.id} value={ord.id}>
                            {lang === 'ar' ? ord.itemTitleAr : ord.itemTitleEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label htmlFor="review-comment" className="mb-1.5 block text-xs font-semibold">
                      {t.reviewCommentLabel}
                    </label>
                    <textarea
                      id="review-comment"
                      rows={3}
                      required
                      maxLength={500}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t.reviewCommentPlaceholder}
                      className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
                    />
                  </div>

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
                    {submitting ? t.loading : t.submitReview}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
