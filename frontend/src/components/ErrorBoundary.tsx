import { Component, ErrorInfo, ReactNode } from "react";

type ErrorBoundaryState = {
  error: Error | null;
  componentStack: string | null;
};

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    error: null,
    componentStack: null
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error, componentStack: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error(error, errorInfo);
      this.setState({ componentStack: errorInfo.componentStack || null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <section className="w-full max-w-xl rounded-md border border-slate-200 bg-white p-5 shadow-sm">
            <h1 className="text-base font-semibold text-slate-950">Something went wrong while rendering this page.</h1>
            {import.meta.env.DEV ? <p className="mt-3 text-sm text-slate-600">{this.state.error.message}</p> : null}
            {import.meta.env.DEV && this.state.componentStack ? (
              <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-xs text-slate-600">
                {this.state.componentStack}
              </pre>
            ) : null}
          </section>
        </div>
      );
    }

    return this.props.children;
  }
}
