import React, { useEffect, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { Lang } from '../data/translations';
import { auth } from '../lib/firebase';

export type AuthModalMode = 'login' | 'signup' | 'forgot' | 'reset' | 'verify';

interface AuthModalProps {
  open: boolean;
  lang: Lang;
  initialMode?: AuthModalMode;
  actionCode?: string | null;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onAuthSuccess?: () => void;
}

const MIN_PASSWORD_LEN = 8;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code: unknown }).code || '');
  }
  return '';
}

export function AuthModal({
  open,
  lang,
  initialMode = 'login',
  actionCode = null,
  onClose,
  onGoogleSignIn,
  onAuthSuccess,
}: AuthModalProps) {
  const isAr = lang === 'ar';
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  // Action code verification state for reset password & verify email flows
  const [codeChecking, setCodeChecking] = useState(false);
  const [codeValid, setCodeValid] = useState(false);
  const [resetTargetEmail, setResetTargetEmail] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsVerification(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (initialMode !== 'reset') {
      setPassword('');
      setConfirmPassword('');
    }
  }, [open, initialMode]);

  // Verify oobCode when opening password reset or email verification links
  useEffect(() => {
    if (!open) return;
    if (mode !== 'reset' && mode !== 'verify') return;
    if (!actionCode) {
      setCodeValid(false);
      setCodeChecking(false);
      setErrorMsg(
        isAr
          ? 'رابط التحقق غير صالح أو منتهي الصلاحية. يرجى طلب رابط جديد.'
          : 'This link is invalid or has expired. Please request a new one.'
      );
      return;
    }

    let cancelled = false;
    setCodeChecking(true);
    setErrorMsg('');
    setSuccessMsg('');

    const runAction = async () => {
      if (mode === 'reset') {
        try {
          const verifiedEmail = await verifyPasswordResetCode(auth, actionCode);
          if (!cancelled) {
            setResetTargetEmail(verifiedEmail || '');
            setCodeValid(true);
          }
        } catch {
          if (!cancelled) {
            setCodeValid(false);
            setErrorMsg(
              isAr
                ? 'رابط إعادة تعيين كلمة المرور غير صالح أو منتهي الصلاحية.'
                : 'This password reset link is invalid or has expired.'
            );
          }
        } finally {
          if (!cancelled) setCodeChecking(false);
        }
      } else if (mode === 'verify') {
        try {
          await applyActionCode(auth, actionCode);
          if (!cancelled) {
            setCodeValid(true);
            setSuccessMsg(
              isAr
                ? 'تم تأكيد بريدك الإلكتروني بنجاح! يمكنك الآن تسجيل الدخول.'
                : 'Your email has been verified! You can now sign in.'
            );
          }
        } catch {
          if (!cancelled) {
            setCodeValid(false);
            setErrorMsg(
              isAr
                ? 'رابط تأكيد البريد غير صالح أو تم استخدامه مسبقاً.'
                : 'This verification link is invalid or has already been used.'
            );
          }
        } finally {
          if (!cancelled) setCodeChecking(false);
        }
      }
    };

    runAction();
    return () => {
      cancelled = true;
    };
  }, [open, mode, actionCode, isAr]);

  if (!open) return null;

  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsVerification(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setPassword('');
    setConfirmPassword('');
  };

  const mapCommonAuthError = (code: string): string => {
    if (code === 'auth/too-many-requests') {
      return isAr
        ? 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. يرجى الانتظار قليلاً ثم المحاولة.'
        : 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/network-request-failed') {
      return isAr
        ? 'تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجدداً.'
        : 'Network error. Please check your connection and try again.';
    }
    if (code === 'auth/operation-not-allowed') {
      return isAr
        ? 'تسجيل الدخول بالبريد الإلكتروني غير مفعّل حالياً في إعدادات النظام.'
        : 'Email/password sign-in is not enabled yet in the authentication settings.';
    }
    if (code === 'auth/invalid-email') {
      return isAr
        ? 'يرجى إدخال بريد إلكتروني صحيح.'
        : 'Please enter a valid email address.';
    }
    return isAr
      ? 'حدث خطأ أثناء معالجة الطلب. يرجى المحاولة مرة أخرى.'
      : 'Something went wrong while processing your request. Please try again.';
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsVerification(false);

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(
        isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }
    if (!password) {
      setErrorMsg(
        isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!cred.user.emailVerified) {
        await signOut(auth);
        setNeedsVerification(true);
        setErrorMsg(
          isAr
            ? 'يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك قبل تسجيل الدخول.'
            : 'Please verify your email address using the link sent to your inbox before signing in.'
        );
        return;
      }

      setPassword('');
      onAuthSuccess?.();
      onClose();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      // Unified neutral message — never reveal whether the email exists
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-login-credentials'
      ) {
        setErrorMsg(
          isAr
            ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
            : 'Invalid email or password.'
        );
      } else {
        setErrorMsg(mapCommonAuthError(code));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail) || !password) return;
    setResending(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user, {
          url: window.location.origin,
        });
      }
      await signOut(auth);
      setSuccessMsg(
        isAr
          ? 'تم إرسال رسالة تأكيد جديدة إلى بريدك الإلكتروني. يرجى تفقد صندوق الوارد والرسائل غير المرغوب فيها.'
          : 'A new verification email has been sent. Please check your inbox and spam folder.'
      );
      setNeedsVerification(false);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      setErrorMsg(
        code === 'auth/too-many-requests' || code === 'auth/network-request-failed'
          ? mapCommonAuthError(code)
          : isAr
            ? 'تعذّر إرسال رسالة التأكيد حالياً. يرجى المحاولة بعد قليل.'
            : 'Could not resend verification email right now. Please try again shortly.'
      );
    } finally {
      setResending(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = name.trim().slice(0, 80);
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال الاسم (حرفان على الأقل).'
          : 'Please enter your name (at least 2 characters).'
      );
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(
        isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }
    if (password.length < MIN_PASSWORD_LEN) {
      setErrorMsg(
        isAr
          ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
          : 'Password must be at least 8 characters long.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(
        isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.'
      );
      return;
    }

    const neutralSignupSuccess = isAr
      ? 'إذا لم يكن البريد مسجلاً مسبقاً، فقد تم إرسال رابط تأكيد إلى بريدك الإلكتروني. افتح الرابط لتفعيل الحساب (برتبة عميل) ثم سجّل الدخول.'
      : "If this email isn't already registered, we've sent a verification link to your inbox. Verify your email to activate your customer account, then sign in.";

    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // non-blocking profile display name update
      }
      try {
        await sendEmailVerification(cred.user, {
          url: window.location.origin,
        });
      } catch {
        // keep neutral success flow even if mail dispatch retries
      }
      await signOut(auth);
      setPassword('');
      setConfirmPassword('');
      setSuccessMsg(neutralSignupSuccess);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      // Do NOT disclose whether the email is already registered
      if (code === 'auth/email-already-in-use') {
        setPassword('');
        setConfirmPassword('');
        setSuccessMsg(neutralSignupSuccess);
      } else if (code === 'auth/weak-password') {
        setErrorMsg(
          isAr
            ? 'كلمة المرور ضعيفة، يجب أن تكون 8 أحرف على الأقل.'
            : 'Password is too weak. Please use at least 8 characters.'
        );
      } else {
        setErrorMsg(mapCommonAuthError(code));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg(
        isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }

    const neutralResetSuccess = isAr
      ? 'إذا كان هناك حساب مرتبط بهذا البريد الإلكتروني، فقد أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك.'
      : 'If an account is associated with this email, a password reset link has been sent to your inbox.';

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail, {
        url: window.location.origin,
      });
      setSuccessMsg(neutralResetSuccess);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      // Never disclose whether the email exists
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        setSuccessMsg(neutralResetSuccess);
      } else {
        setErrorMsg(mapCommonAuthError(code));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!actionCode || !codeValid) {
      setErrorMsg(
        isAr
          ? 'رابط إعادة التعيين غير صالح أو منتهي الصلاحية.'
          : 'This reset link is invalid or has expired.'
      );
      return;
    }
    if (password.length < MIN_PASSWORD_LEN) {
      setErrorMsg(
        isAr
          ? 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.'
          : 'New password must be at least 8 characters long.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(
        isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, actionCode, password);
      setPassword('');
      setConfirmPassword('');
      setCodeValid(false);
      setSuccessMsg(
        isAr
          ? 'تم تعيين كلمة المرور الجديدة بنجاح! يمكنك الآن تسجيل الدخول.'
          : 'Your new password has been saved! You can now sign in.'
      );
      setMode('login');
      if (resetTargetEmail) setEmail(resetTargetEmail);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') {
        setCodeValid(false);
        setErrorMsg(
          isAr
            ? 'انتهت صلاحية الرابط. يرجى طلب رابط إعادة تعيين جديد.'
            : 'This link has expired. Please request a new password reset link.'
        );
      } else if (code === 'auth/weak-password') {
        setErrorMsg(
          isAr
            ? 'كلمة المرور ضعيفة، يجب أن تكون 8 أحرف على الأقل.'
            : 'Password is too weak. Please use at least 8 characters.'
        );
      } else {
        setErrorMsg(mapCommonAuthError(code));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setGoogleLoading(true);
    try {
      await onGoogleSignIn();
      onAuthSuccess?.();
      onClose();
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذّر إكمال تسجيل الدخول بحساب Google. يرجى المحاولة مجدداً.'
          : 'Could not complete Google sign-in. Please try again.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const title =
    mode === 'signup'
      ? isAr
        ? 'إنشاء حساب جديد'
        : 'Create Account'
      : mode === 'forgot'
        ? isAr
          ? 'نسيت كلمة المرور؟'
          : 'Forgot Password?'
        : mode === 'reset'
          ? isAr
            ? 'تعيين كلمة مرور جديدة'
            : 'Set New Password'
          : mode === 'verify'
            ? isAr
              ? 'تأكيد البريد الإلكتروني'
              : 'Email Verification'
            : isAr
              ? 'تسجيل الدخول'
              : 'Sign In';

  const subtitle =
    mode === 'signup'
      ? isAr
        ? 'كل حساب جديد يبدأ برتبة عميل.'
        : 'Every new account starts with the Customer role.'
      : mode === 'forgot'
        ? isAr
          ? 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.'
          : "Enter your email and we'll send you a link to reset your password."
        : mode === 'reset'
          ? isAr
            ? 'اختر كلمة مرور قوية من 8 أحرف على الأقل.'
            : 'Choose a strong password of at least 8 characters.'
          : mode === 'verify'
            ? isAr
              ? 'جارٍ التحقق من حالة حسابك.'
              : 'Checking your email verification link.'
            : isAr
              ? 'سجّل دخولك لمتابعة طلباتك في متجر الأعماق.'
              : 'Sign in to manage your orders at Abyss Store.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B1E]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#0A1F5C]/15 bg-white shadow-2xl dark:border-white/15 dark:bg-[#081024]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Abyss Brand Header */}
        <div className="flex items-start justify-between gap-3 bg-[#0A1F5C] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <img
              src="/abyss-anchor-icon.png"
              alt="Abyss Store"
              className="h-9 w-9 shrink-0 rounded-xl bg-[#0A1F5C] object-contain ring-1 ring-white/25"
            />
            <div>
              <h2 id="auth-modal-title" className="text-base font-bold leading-tight">
                {title}
              </h2>
              <p className="mt-0.5 text-[11px] text-white/80">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Login / Signup Switcher */}
          {(mode === 'login' || mode === 'signup') && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EEF3FB] p-1 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`h-9 rounded-lg text-xs font-bold transition-colors ${
                  mode === 'login'
                    ? 'bg-[#0A1F5C] text-white shadow-sm dark:bg-white dark:text-[#0A1F5C]'
                    : 'text-[#0A1533] hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`h-9 rounded-lg text-xs font-bold transition-colors ${
                  mode === 'signup'
                    ? 'bg-[#0A1F5C] text-white shadow-sm dark:bg-white dark:text-[#0A1F5C]'
                    : 'text-[#0A1533] hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {isAr ? 'إنشاء حساب' : 'Create Account'}
              </button>
            </div>
          )}

          {/* Feedback Banners */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-800 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1.5">
                <p>{errorMsg}</p>
                {needsVerification && mode === 'login' && (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResendVerification}
                    className="inline-flex items-center gap-1.5 font-bold underline underline-offset-2 hover:opacity-80 disabled:opacity-50"
                  >
                    {resending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isAr ? 'إعادة إرسال رابط التأكيد' : 'Resend verification email'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{successMsg}</p>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3.5" noValidate>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                  {isAr ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-[11px] font-semibold text-[#0A1F5C] hover:underline dark:text-sky-300"
                  >
                    {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-10 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? isAr
                          ? 'إخفاء كلمة المرور'
                          : 'Hide password'
                        : isAr
                          ? 'إظهار كلمة المرور'
                          : 'Show password'
                    }
                    aria-pressed={showPassword}
                    className="absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A1F5C] end-1.5 dark:text-slate-400 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
              </button>
            </form>
          )}

          {/* SIGNUP FORM */}
          {mode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-3.5" noValidate>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                  {isAr ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isAr ? 'مثال: أحمد' : 'e.g. Alex'}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                  {isAr ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                  {isAr ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min. 8 characters)'}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LEN}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-10 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? isAr
                          ? 'إخفاء كلمة المرور'
                          : 'Hide password'
                        : isAr
                          ? 'إظهار كلمة المرور'
                          : 'Show password'
                    }
                    aria-pressed={showPassword}
                    className="absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A1F5C] end-1.5 dark:text-slate-400 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                  {isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LEN}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-10 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? isAr
                          ? 'إخفاء تأكيد كلمة المرور'
                          : 'Hide confirm password'
                        : isAr
                          ? 'إظهار تأكيد كلمة المرور'
                          : 'Show confirm password'
                    }
                    aria-pressed={showConfirmPassword}
                    className="absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A1F5C] end-1.5 dark:text-slate-400 dark:hover:text-white"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? 'إنشاء حساب' : 'Create Account'}</span>
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD FORM */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-3.5" noValidate>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                  {isAr ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? 'إرسال رابط إعادة التعيين' : 'Send Reset Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="flex h-9 w-full items-center justify-center gap-1.5 text-xs font-semibold text-[#0A1F5C] hover:underline dark:text-sky-300"
              >
                <BackArrow className="h-3.5 w-3.5" />
                <span>{isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}</span>
              </button>
            </form>
          )}

          {/* SET NEW PASSWORD FORM */}
          {mode === 'reset' && (
            <div className="space-y-3.5">
              {codeChecking ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0A1F5C] dark:text-sky-300" />
                  <span>{isAr ? 'جارٍ التحقق من الرابط...' : 'Verifying link...'}</span>
                </div>
              ) : codeValid ? (
                <form onSubmit={handleConfirmReset} className="space-y-3.5" noValidate>
                  {resetTargetEmail && (
                    <p
                      className="rounded-xl bg-[#EEF3FB] px-3 py-2 text-xs text-[#0A1533] dark:bg-white/[0.06] dark:text-slate-200"
                      dir="ltr"
                    >
                      {resetTargetEmail}
                    </p>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                      {isAr
                        ? 'كلمة المرور الجديدة (8 أحرف على الأقل)'
                        : 'New Password (min. 8 characters)'}
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD_LEN}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-10 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? isAr
                              ? 'إخفاء كلمة المرور'
                              : 'Hide password'
                            : isAr
                              ? 'إظهار كلمة المرور'
                              : 'Show password'
                        }
                        aria-pressed={showPassword}
                        className="absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A1F5C] end-1.5 dark:text-slate-400 dark:hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0A1533] dark:text-slate-200">
                      {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD_LEN}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-10 text-sm text-[#0A1533] outline-none transition-colors focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/30 dark:text-white dark:focus:border-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? isAr
                              ? 'إخفاء تأكيد كلمة المرور'
                              : 'Hide confirm password'
                            : isAr
                              ? 'إظهار تأكيد كلمة المرور'
                              : 'Show confirm password'
                        }
                        aria-pressed={showConfirmPassword}
                        className="absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-[#0A1F5C] end-1.5 dark:text-slate-400 dark:hover:text-white"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{isAr ? 'حفظ كلمة المرور الجديدة' : 'Save New Password'}</span>
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0A1F5C] text-sm font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
                >
                  {isAr ? 'طلب رابط إعادة تعيين جديد' : 'Request New Reset Link'}
                </button>
              )}
            </div>
          )}

          {/* VERIFY EMAIL ACTION STATE */}
          {mode === 'verify' && (
            <div className="space-y-3.5">
              {codeChecking ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0A1F5C] dark:text-sky-300" />
                  <span>{isAr ? 'جارٍ تأكيد بريدك الإلكتروني...' : 'Verifying your email...'}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0A1F5C] text-sm font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
                >
                  {isAr ? 'الانتقال لتسجيل الدخول' : 'Go to Sign In'}
                </button>
              )}
            </div>
          )}

          {/* Google Sign-In Option (kept intact!) */}
          {(mode === 'login' || mode === 'signup') && (
            <>
              <div className="flex items-center gap-3 py-1">
                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isAr ? 'أو' : 'OR'}
                </span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
              </div>

              <button
                type="button"
                disabled={submitting || googleLoading}
                onClick={handleGoogleClick}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0A1533] transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]"
              >
                {googleLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>{isAr ? 'المتابعة باستخدام Google' : 'Continue with Google'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
