/** Shared admin UI classes — responsive + light/dark */

export const adminInput =
  'w-full min-w-0 box-border px-3 sm:px-4 py-2.5 sm:py-3 text-sm text-gray-900 dark:text-gray-100 ' +
  'bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg ' +
  'placeholder:text-gray-400 dark:placeholder:text-gray-500 ' +
  'focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent';

export const adminSelect = adminInput;

export const adminTextarea = `${adminInput} resize-y`;

export const adminLabel =
  'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 sm:mb-2';

export const adminPanel =
  'bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden';

export const adminPageTitle = 'text-xl sm:text-2xl font-bold text-gray-900 dark:text-white';

export const adminPageSubtitle = 'text-sm text-gray-600 dark:text-gray-400';

export const adminAlertSuccess =
  'p-3 sm:p-4 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800/60 rounded-lg text-green-700 dark:text-green-300 text-sm';

export const adminAlertError =
  'p-3 sm:p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 rounded-lg text-red-600 dark:text-red-300 text-sm';

export const adminBtnPrimary =
  'inline-flex items-center justify-center px-3 sm:px-4 py-2 sm:py-2.5 text-sm font-semibold text-white ' +
  'bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-lg transition ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export const adminBtnSecondary =
  'inline-flex items-center justify-center px-3 sm:px-4 py-2 sm:py-2.5 text-sm font-medium ' +
  'text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 ' +
  'rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition';

export const adminBtnDanger =
  'inline-flex items-center justify-center px-3 sm:px-4 py-2 sm:py-2.5 text-sm font-semibold text-white ' +
  'bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600 rounded-lg transition ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export const adminTableWrap = 'overflow-x-auto -mx-1 px-1 sm:mx-0 sm:px-0';

export const adminTableHead =
  'px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap';

export const adminTableRow = 'hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors';

export const adminTableCell = 'px-3 sm:px-6 py-3 sm:py-4 text-sm text-gray-900 dark:text-gray-100';

export const adminModalOverlay =
  'fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 dark:bg-black/65';

export const adminModal =
  'bg-white dark:bg-gray-900 rounded-t-2xl sm:rounded-xl shadow-xl w-full sm:max-w-md p-4 sm:p-6 ' +
  'max-h-[92vh] sm:max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-gray-800';

export const adminModalWide =
  'bg-white dark:bg-gray-900 rounded-t-2xl sm:rounded-xl shadow-xl w-full sm:max-w-2xl p-4 sm:p-6 ' +
  'max-h-[92vh] sm:max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-gray-800';
