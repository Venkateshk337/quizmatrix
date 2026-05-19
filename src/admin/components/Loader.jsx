import React from 'react';

const Loader = ({ text = 'Preparing your dashboard...' }) => {
  return (
    <div className="p-12 flex flex-col items-center justify-center w-full h-full space-y-4">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-indigo-650 border-t-transparent"></div>
      <p className="text-xs font-bold text-gray-500 dark:text-gray-400">{text}</p>
    </div>
  );
};

export default Loader;
