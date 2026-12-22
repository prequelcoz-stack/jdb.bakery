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
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0] px-6 text-center text-[#2C1A12]">
          <div className="max-w-md rounded-2xl border border-[#E2D3BC] bg-[#FFFFFF] p-8 shadow-sm">
            <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
            <p className="mt-3 text-sm text-[#6B4E3D]">
              Please refresh the page to continue browsing JDB Bakery and Fruits Stall.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#2C1A12] px-5 py-2 text-sm font-semibold text-[#FAF6F0] transition-colors hover:bg-[#43291D]"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
