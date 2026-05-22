import React from 'react';
import { Search } from 'lucide-react';
import { adminInput } from '../styles/adminClasses';

const SearchBar = ({ value, onChange, placeholder = 'Search...' }) => {
  return (
    <div className="relative w-full min-w-0">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${adminInput} pl-10`}
        placeholder={placeholder}
      />
    </div>
  );
};

export default SearchBar;
