import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Something went wrong while syncing your kitchen data.';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyMessage =
          'Daily database read quota was exceeded. Offline local mode remains available, and quota resets tomorrow.';
      } else if (this.state.errorMessage.includes('permission')) {
        friendlyMessage =
          'You do not have permission to complete this action. Please sign in with a verified account.';
      }

      return (
        <div className="min-h-screen bg-[#F6F7FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#CBD5E1] rounded-xl p-8">
            <h1 className="font-serif text-2xl font-semibold text-[#0F172A]">
              We hit a kitchen snag
            </h1>
            <p className="mt-3 text-base text-[#334155] leading-relaxed">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="mt-6 w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#047857] text-white font-medium hover:bg-[#065F46] transition-colors"
            >
              Reload Hearth &amp; Pantry
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
