import React from 'react';
import { adminTableCell, adminTableHead, adminTableRow, adminTableWrap } from '../styles/adminClasses';

const Table = ({ columns, data, keyField = 'id', onRowClick }) => {
  return (
    <div className={adminTableWrap}>
      <table className="w-full min-w-[640px]">
        <thead className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700">
          <tr>
            {columns.map((col, index) => (
              <th key={index} className={adminTableHead}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className={`${adminTableCell} text-center text-gray-500 dark:text-gray-400 py-12`}
              >
                No data available
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={row[keyField]}
                className={`${adminTableRow} ${onRowClick ? 'cursor-pointer' : ''}`}
                onClick={() => onRowClick && onRowClick(row)}
              >
                {columns.map((col, index) => (
                  <td key={index} className={`${adminTableCell} max-w-[200px] truncate sm:max-w-none sm:whitespace-nowrap`}>
                    {col.render ? col.render(row) : row[col.accessor]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
