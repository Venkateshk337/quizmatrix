import React from 'react';
import { motion } from 'framer-motion';

const Card = ({
  children,
  onClick,
  glass = false,
  hover = false,
  className = '',
  ...props
}) => {
  const baseStyle = 'rounded-2xl border transition-all duration-300';
  
  const themeStyle = glass 
    ? 'bg-white/70 dark:bg-gray-900/60 backdrop-blur-xl border-white/20 dark:border-gray-800/40 shadow-xl shadow-indigo-50/20 dark:shadow-none'
    : 'bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800 shadow-sm shadow-gray-100/50 dark:shadow-none';

  const hoverStyle = hover && !onClick
    ? 'hover:-translate-y-1 hover:shadow-md hover:border-indigo-100 dark:hover:border-indigo-900/40'
    : '';

  if (onClick) {
    return (
      <motion.div
        onClick={onClick}
        whileHover={{ y: -4, boxShadow: '0 10px 25px -5px rgba(99, 102, 241, 0.1), 0 8px 10px -6px rgba(99, 102, 241, 0.1)' }}
        whileTap={{ scale: 0.98 }}
        className={`
          ${baseStyle}
          ${themeStyle}
          cursor-pointer
          ${className}
        `}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div
      className={`
        ${baseStyle}
        ${themeStyle}
        ${hoverStyle}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
