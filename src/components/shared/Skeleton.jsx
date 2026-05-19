import React from 'react';

const Skeleton = ({
  variant = 'line', // 'line' | 'circle' | 'rect'
  width = 'w-full',
  height = 'h-4',
  className = '',
}) => {
  const shapes = {
    line: 'rounded-md',
    circle: 'rounded-full',
    rect: 'rounded-2xl',
  };

  return (
    <div
      className={`
        animate-pulse bg-gray-200 dark:bg-gray-800
        ${shapes[variant]}
        ${width}
        ${height}
        ${className}
      `}
    />
  );
};

export default Skeleton;
