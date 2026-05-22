import { useEffect, useState } from 'react';

/**
 * PageLoader — accessible loading UI with clear status text.
 * Use `label` for the main message, `hint` for why it may take time,
 * and `steps` to rotate sub-status messages on longer operations.
 */
const PageLoader = ({
  label = 'Loading, please wait',
  hint = 'Please keep this tab open while we finish.',
  steps = null,
  compact = false,
  className = '',
}) => {
  const stepList = Array.isArray(steps) && steps.length > 0 ? steps : null;
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    setStepIndex(0);
    if (!stepList || stepList.length < 2) return undefined;
    const timer = setInterval(() => {
      setStepIndex((i) => (i + 1) % stepList.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [label, steps]);

  const subStatus = stepList ? stepList[stepIndex] : null;

  return (
    <div
      role="status"
      aria-label={label}
      aria-live="polite"
      className={`flex items-center justify-center bg-gray-50 dark:bg-gray-950 transition-colors duration-300 ${
        compact ? 'min-h-[40vh] py-12' : 'min-h-screen'
      } ${className}`}
    >
      <div className="flex flex-col items-center gap-5 max-w-md px-6 text-center">
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border-4 border-indigo-100 dark:border-indigo-950" />
          <svg
            className="animate-spin h-14 w-14 text-indigo-600 absolute"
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
        </div>

        <div className="space-y-2">
          <p className="text-base sm:text-lg font-black text-gray-900 dark:text-white tracking-tight">
            {label}
          </p>
          {subStatus && (
            <p
              key={stepIndex}
              className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 animate-in fade-in duration-300"
            >
              {subStatus}
            </p>
          )}
          {hint && (
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              {hint}
            </p>
          )}
        </div>

        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
          Do not refresh the page
        </p>
      </div>
    </div>
  );
};

export default PageLoader;
