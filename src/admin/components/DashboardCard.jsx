import React from 'react';

const DashboardCard = ({ title, value, icon, color = 'indigo', subtitle }) => {
  const colorClasses = {
    indigo: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
    green: 'bg-green-50 dark:bg-green-950/40 text-green-600 dark:text-green-400',
    blue: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400',
    red: 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400',
    yellow: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
    purple: 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400',
  };

  const selectedColor = colorClasses[color] || colorClasses.indigo;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6 flex items-center transition-transform hover:-translate-y-0.5 hover:shadow-md duration-300 min-w-0">
      <div className={`p-3 sm:p-4 rounded-full shrink-0 ${selectedColor} mr-3 sm:mr-4`}>
        {icon}
      </div>
      <div className="min-w-0">
        <h3 className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm font-medium truncate">{title}</h3>
        <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{value}</p>
        {subtitle && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

export default DashboardCard;
