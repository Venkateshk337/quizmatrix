import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-6">
          <div className="max-w-md w-full bg-white dark:bg-gray-900 border border-red-100 dark:border-red-950/40 rounded-2xl p-6 md:p-8 shadow-sm text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-450 rounded-full flex items-center justify-center text-2xl mx-auto">
              ⚠️
            </div>
            <h2 className="text-lg font-black text-gray-900 dark:text-white">Something went wrong</h2>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 leading-relaxed">
              An unexpected runtime error has occurred. Please reload the page or return to the dashboard.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/student/dashboard';
              }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
