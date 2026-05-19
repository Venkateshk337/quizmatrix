import React from 'react';

/**
 * PageLoader — shared accessible loading spinner.
 * Used as:
 *   - Suspense fallback for lazy-loaded routes
 *   - Replacement for inline spinners in ProtectedRoute components
 */
const PageLoader = ({ label = 'Loading, please wait' }) => (
  <div
    role="status"
    aria-label={label}
    aria-live="polite"
    className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 transition-colors duration-300"
  >
    <div className="flex flex-col items-center gap-4">
      <svg
        className="animate-spin h-10 w-10 text-blue-600"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
      <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 tracking-wide">
        Loading…
      </p>
    </div>
  </div>
);

export default PageLoader;
