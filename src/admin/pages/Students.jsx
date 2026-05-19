import React, { useState, useEffect } from 'react';
import { userService } from '../services/userService';
import { logActivity } from '../../utils/auditLogger';
import Table from '../components/Table';
import SearchBar from '../components/SearchBar';
import ConfirmModal from '../components/ConfirmModal';
import ToastNotification from '../components/ToastNotification';
import Loader from '../components/Loader';
import { Ban, Trash2, CheckCircle2 } from 'lucide-react';

const Students = () => {
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [actionModal, setActionModal] = useState({ open: false, type: '', student: null });
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const fetchStudents = async () => {
    setLoading(true);
    const result = await userService.getStudents();
    if (result.success) {
      setStudents(result.data);
      setFilteredStudents(result.data);
    } else {
      setToast({ show: true, message: 'Failed to fetch students', type: 'error' });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      setFilteredStudents(students.filter(student => 
        (student.name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (student.email?.toLowerCase().includes(searchTerm.toLowerCase()))
      ));
    } else {
      setFilteredStudents(students);
    }
  }, [searchTerm, students]);

  const handleAction = async () => {
    const { type, student } = actionModal;
    if (!student) return;

    try {
      if (type === 'delete') {
        await userService.deleteStudent(student.id);
        await logActivity('Manage User', { targetUid: student.id, changeType: 'delete' });
        setStudents(students.filter(s => s.id !== student.id));
        setToast({ show: true, message: 'Student deleted', type: 'success' });
      } else if (type === 'ban' || type === 'unban') {
        const isBanned = type === 'ban';
        await userService.updateStudent(student.id, { isBanned });
        await logActivity('Manage User', { targetUid: student.id, changeType: type });
        setStudents(students.map(s => s.id === student.id ? { ...s, isBanned } : s));
        setToast({ show: true, message: `Student ${isBanned ? 'banned' : 'unbanned'}`, type: 'success' });
      }
    } catch (error) {
      setToast({ show: true, message: `Failed to ${type} student`, type: 'error' });
    } finally {
      setActionModal({ open: false, type: '', student: null });
    }
  };

  const columns = [
    { 
      header: 'Student', 
      accessor: 'name',
      render: (row) => (
        <div>
          <div className="font-medium text-gray-900">{row.name || 'No Name'}</div>
          <div className="text-gray-500 text-xs">{row.email}</div>
        </div>
      )
    },
    { 
      header: 'Status', 
      accessor: 'isBanned',
      render: (row) => (
        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${row.isBanned ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
          {row.isBanned ? 'Banned' : 'Active'}
        </span>
      )
    },
    { 
      header: 'Subscription', 
      accessor: 'subscription',
      render: (row) => (
        <span className={`px-2 py-1 rounded text-xs font-semibold ${
          row.subscription === 'Pro' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'
        }`}>
          {row.subscription || 'Free'}
        </span>
      )
    },
    { header: 'Score', accessor: 'totalScore', render: (row) => row.totalScore || 0 },
    { header: 'Tests Taken', accessor: 'testsAttempted', render: (row) => row.testsAttempted || 0 },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex space-x-2">
          {row.isBanned ? (
            <button 
              onClick={() => setActionModal({ open: true, type: 'unban', student: row })}
              className="p-1 text-green-600 hover:bg-green-50 rounded transition" title="Unban"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          ) : (
            <button 
              onClick={() => setActionModal({ open: true, type: 'ban', student: row })}
              className="p-1 text-orange-600 hover:bg-orange-50 rounded transition" title="Ban"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={() => setActionModal({ open: true, type: 'delete', student: row })}
            className="p-1 text-red-600 hover:bg-red-50 rounded transition" title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  const getModalProps = () => {
    const { type, student } = actionModal;
    if (type === 'delete') {
      return {
        title: 'Delete Student',
        message: `Are you sure you want to delete ${student?.name || student?.email}? All their data will be lost.`,
        type: 'danger'
      };
    }
    if (type === 'ban') {
      return {
        title: 'Ban Student',
        message: `Are you sure you want to ban ${student?.name || student?.email}? They won't be able to log in.`,
        type: 'danger'
      };
    }
    if (type === 'unban') {
      return {
        title: 'Unban Student',
        message: `Restore access for ${student?.name || student?.email}?`,
        type: 'success',
        confirmText: 'Unban'
      };
    }
    return {};
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-end">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Students Management</h2>
          <p className="text-gray-600">View and manage all registered students</p>
        </div>
        <div className="w-full sm:w-64">
          <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search students..." />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        {loading ? (
          <Loader text="Loading students..." />
        ) : (
          <Table columns={columns} data={filteredStudents} />
        )}
      </div>

      <ConfirmModal
        isOpen={actionModal.open}
        onClose={() => setActionModal({ open: false, type: '', student: null })}
        onConfirm={handleAction}
        {...getModalProps()}
      />

      {toast.show && (
        <ToastNotification 
          message={toast.message} 
          type={toast.type} 
          onClose={() => setToast({ ...toast, show: false })} 
        />
      )}
    </div>
  );
};

export default Students;
