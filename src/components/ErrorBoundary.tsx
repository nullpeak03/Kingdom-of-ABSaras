import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error boundary caught:', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-screen items-center justify-center bg-[#140F0C] p-6 text-[#F5ECE0]">
          <div className="w-full max-w-md rounded-lg border border-[#47362A] bg-[#221914] p-6">
            <h1 className="font-display text-2xl font-semibold text-[#F5ECE0]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#CBBBA7]">
              An unexpected error interrupted Kingdom of ABSaras. Your local progress stays safely
              stored in this browser.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045]"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
