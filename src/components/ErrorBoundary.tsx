import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#E9F0E4] p-6 text-[#0F2417]">
          <div className="w-full max-w-md rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <h2 className="text-lg font-semibold text-[#0F2417]">Something went wrong</h2>
            <p className="mt-2 text-sm text-[#43594A]">
              Please reload the page to restore your session safely.
            </p>
            <p className="mt-3 rounded-lg bg-[#E9F0E4] p-3 font-mono text-xs text-[#1E3B28] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
