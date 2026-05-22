import React from 'react';
import { adminBtnDanger, adminBtnSecondary, adminModal, adminModalOverlay } from '../styles/adminClasses';

const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
}) => {
  if (!isOpen) return null;

  const confirmBtn =
    type === 'danger'
      ? adminBtnDanger
      : 'inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-lg transition';

  return (
    <div className={adminModalOverlay}>
      <div className={adminModal}>
        <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-3 sm:mb-4">{title}</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-5 sm:mb-6">{message}</p>
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
          <button type="button" onClick={onClose} className={adminBtnSecondary}>
            {cancelText}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={confirmBtn}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
