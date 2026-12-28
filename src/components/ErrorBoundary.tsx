import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message).slice(0, 240) : '',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Abyss Store ErrorBoundary:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0A1F5C] p-6 text-center text-white">
          <div className="max-w-md space-y-4 rounded-2xl border border-white/15 bg-black/40 p-8 backdrop-blur-md">
            <img
              src="/abyss-anchor-icon.png"
              alt="Abyss Store"
              className="mx-auto h-12 w-12 rounded-xl bg-[#0A1F5C] object-contain"
            />
            <h1 className="text-xl font-bold">تعذّر عرض الصفحة مؤقتاً</h1>
            <p className="text-sm text-white/75">
              Something went wrong while loading this view. Please refresh to continue.
            </p>
            {this.state.errorMessage && (
              <p
                dir="ltr"
                className="break-words rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-sky-200"
              >
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0A1F5C] transition-opacity hover:opacity-90"
            >
              إعادة التحميل / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
