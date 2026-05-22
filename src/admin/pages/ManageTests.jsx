import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllTests, deleteTest } from '../services/testService';
import { getActiveSubjects } from '../services/subjectService';
import Table from '../components/Table';
import SearchBar from '../components/SearchBar';
import ConfirmModal from '../components/ConfirmModal';
import ToastNotification from '../components/ToastNotification';
import Loader from '../components/Loader';
import { Edit2, Trash2 } from 'lucide-react';
import {
  adminPageTitle,
  adminPageSubtitle,
  adminPanel,
  adminSelect,
} from '../styles/adminClasses';

const ManageTests = () => {
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [filteredTests, setFilteredTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [subjects, setSubjects] = useState([]);
  
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [testToDelete, setTestToDelete] = useState(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [allTests, subjectsData] = await Promise.all([
        getAllTests(),
        getActiveSubjects()
      ]);
      // Only show admin-created tests — exclude user-generated personal trial papers
      const adminTests = allTests.filter(t => !t.isPersonalTrial);
      setTests(adminTests);
      setFilteredTests(adminTests);
      setSubjects(subjectsData);
    } catch (error) {
      setToast({ show: true, message: 'Failed to fetch tests', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    let filtered = tests;
    if (searchTerm) {
      filtered = filtered.filter(test => 
        test.testName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (difficultyFilter !== 'all') {
      filtered = filtered.filter(test => test.difficulty === difficultyFilter);
    }
    if (subjectFilter !== 'all') {
      filtered = filtered.filter(test => test.subject === subjectFilter);
    }
    setFilteredTests(filtered);
  }, [searchTerm, difficultyFilter, subjectFilter, tests]);

  const handleDeleteClick = (test) => {
    setTestToDelete(test);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!testToDelete) return;
    try {
      await deleteTest(testToDelete.id);
      setTests(tests.filter(t => t.id !== testToDelete.id));
      setToast({ show: true, message: 'Test deleted successfully', type: 'success' });
    } catch (error) {
      setToast({ show: true, message: 'Failed to delete test', type: 'error' });
    }
  };

  const columns = [
    { header: 'Test Name', accessor: 'testName' },
    { 
      header: 'Subject', 
      accessor: 'subject',
      render: (row) => (
        <span className="text-sm bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 px-2 py-1 rounded">
          {subjects.find(s => s.id === row.subject)?.name || 'Unknown'}
        </span>
      )
    },
    { 
      header: 'Difficulty', 
      accessor: 'difficulty',
      render: (row) => (
        <span className={`px-2 py-1 rounded text-xs font-semibold ${
          row.difficulty === 'easy'
            ? 'bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300'
            : row.difficulty === 'medium'
              ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/50 dark:text-yellow-300'
              : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
        }`}>
          {row.difficulty}
        </span>
      )
    },
    { header: 'Duration (mins)', accessor: 'duration' },
    { header: 'Questions', accessor: 'totalQuestions' },
    { header: 'Total Marks', accessor: 'totalMarks' },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex space-x-2">
          <button 
            onClick={() => navigate(`/admin/create-test?id=${row.id}`)}
            className="p-1 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded transition" 
            title="Edit"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button 
            onClick={() => handleDeleteClick(row)}
            className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition" 
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className={adminPageTitle}>Manage Tests</h2>
          <p className={adminPageSubtitle}>View and manage all created tests</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center space-y-2 sm:space-y-0 sm:space-x-3 w-full sm:w-auto">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className={`${adminSelect} w-full sm:w-auto sm:max-w-[200px]`}
          >
            <option value="all">All Subjects</option>
            {subjects.map(sub => (
              <option key={sub.id} value={sub.id}>{sub.name}</option>
            ))}
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className={`${adminSelect} sm:max-w-[180px] shrink-0`}
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <div className="w-full sm:w-64">
            <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search tests..." />
          </div>
        </div>
      </div>

      <div className={adminPanel}>
        {loading ? (
          <Loader text="Loading tests..." />
        ) : (
          <Table columns={columns} data={filteredTests} />
        )}
      </div>

      <ConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        title="Delete Test"
        message={`Are you sure you want to delete "${testToDelete?.testName}"? This action cannot be undone.`}
        confirmText="Delete Test"
        type="danger"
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

export default ManageTests;
