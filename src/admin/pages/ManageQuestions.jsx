// Manage Questions Page
// Display, search, filter, edit, and delete questions
import React, { useState, useEffect } from 'react';
import { getActiveSubjects } from '../services/subjectService';
import {
  getAllQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  bulkDeleteQuestions,
} from '../services/questionService';
import { logActivity } from '../../utils/auditLogger';
import {
  adminAlertError,
  adminAlertSuccess,
  adminBtnDanger,
  adminBtnPrimary,
  adminBtnSecondary,
  adminInput,
  adminLabel,
  adminModal,
  adminModalOverlay,
  adminModalWide,
  adminPageSubtitle,
  adminPageTitle,
  adminPanel,
  adminSelect,
  adminTableCell,
  adminTableHead,
  adminTableRow,
  adminTableWrap,
  adminTextarea,
} from '../styles/adminClasses';

const ManageQuestions = () => {
  const [subjects, setSubjects] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [previewingQuestion, setPreviewingQuestion] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [bulkDeleteConfirmText, setBulkDeleteConfirmText] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Fetch questions from Firestore
  useEffect(() => {
    const fetchQuestionsAndSubjects = async () => {
      try {
        setLoading(true);
        const [questionsData, subjectsData] = await Promise.all([
          getAllQuestions(),
          getActiveSubjects(),
        ]);
        
        setSubjects(subjectsData);
        setQuestions(questionsData);
        setFilteredQuestions(questionsData);
      } catch (err) {
        setError('Failed to fetch questions');
        console.error('Error fetching questions:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuestionsAndSubjects();
  }, []);

  // Handle Export
  const handleExport = () => {
    const dataStr = JSON.stringify(questions, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const exportFileDefaultName = 'questions_export.json';
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  // Handle Import
  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const importedQuestions = JSON.parse(event.target.result);
        if (!Array.isArray(importedQuestions)) throw new Error('Invalid format. Must be an array.');
        
        setLoading(true);
        for (const q of importedQuestions) {
          const { id, ...qData } = q;
          await createQuestion({ ...qData, id });
        }
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
        
        const questionsData = await getAllQuestions();
        setQuestions(questionsData);
        setFilteredQuestions(questionsData);
      } catch (err) {
        setError('Failed to import questions. Ensure valid JSON format.');
        console.error('Import error:', err);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Filter questions based on search and difficulty
  useEffect(() => {
    let filtered = questions;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (q) =>
          q.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
          q.topic.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply difficulty filter
    if (difficultyFilter !== 'all') {
      filtered = filtered.filter((q) => q.difficulty === difficultyFilter);
    }

    // Apply subject filter
    if (subjectFilter !== 'all') {
      filtered = filtered.filter((q) => q.subject === subjectFilter);
    }

    setFilteredQuestions(filtered);
  }, [searchTerm, difficultyFilter, subjectFilter, questions]);

  const visibleIds = filteredQuestions.map((q) => q.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.includes(id));

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
    }
  };

  const clearSelection = () => setSelectedIds([]);

  // Handle delete question
  const handleDelete = async () => {
    if (!questionToDelete) return;
    if (deleteConfirmText !== 'DELETE') {
      setError('Please type DELETE to confirm deletion.');
      return;
    }

    try {
      await deleteQuestion(questionToDelete.id);
      
      // Log deletion event
      await logActivity('Delete Question', { questionId: questionToDelete.id });
      
      setQuestions(questions.filter((q) => q.id !== questionToDelete.id));
      setShowDeleteModal(false);
      setQuestionToDelete(null);
      setDeleteConfirmText('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError('Failed to delete question');
      console.error('Error deleting question:', err);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (bulkDeleteConfirmText !== 'DELETE') {
      setError('Please type DELETE to confirm deletion.');
      return;
    }

    try {
      setDeleting(true);
      setError('');
      await bulkDeleteQuestions(selectedIds);
      await logActivity('Bulk Delete Questions', {
        count: selectedIds.length,
        questionIds: selectedIds,
      });

      const idSet = new Set(selectedIds);
      setQuestions(questions.filter((q) => !idSet.has(q.id)));
      setSelectedIds([]);
      setShowBulkDeleteModal(false);
      setBulkDeleteConfirmText('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(`Failed to delete ${selectedIds.length} question(s)`);
      console.error('Error bulk deleting questions:', err);
    } finally {
      setDeleting(false);
    }
  };

  // Handle edit question
  const handleEdit = (question) => {
    setEditingQuestion({
      ...question,
      options: question.options || ['', '', '', ''],
      explanation: question.explanation || '',
      timerOverride: question.timerOverride || '',
      tags: Array.isArray(question.tags) ? question.tags.join(', ') : (question.tags || '')
    });
  };

  // Handle save edit
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingQuestion) return;

    try {
      const parsedTags = typeof editingQuestion.tags === 'string'
        ? editingQuestion.tags.split(',').map(t => t.trim()).filter(Boolean)
        : (Array.isArray(editingQuestion.tags) ? editingQuestion.tags : []);

      const updateData = {
        subject: editingQuestion.subject,
        question: editingQuestion.question,
        options: editingQuestion.options,
        answer: editingQuestion.answer,
        difficulty: editingQuestion.difficulty,
        topic: editingQuestion.topic,
        marks: editingQuestion.marks,
        explanation: editingQuestion.explanation?.trim() || '',
        timerOverride: editingQuestion.timerOverride ? parseInt(editingQuestion.timerOverride) : 0,
        tags: parsedTags
      };

      await updateQuestion(editingQuestion.id, updateData);

      // Keep local state in sync
      const updatedLocalQuestion = {
        ...editingQuestion,
        ...updateData
      };

      setQuestions(
        questions.map((q) => (q.id === editingQuestion.id ? updatedLocalQuestion : q))
      );
      
      // Log edit event
      await logActivity('Edit Question', { questionId: editingQuestion.id });
      
      setEditingQuestion(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError('Failed to update question');
      console.error('Error updating question:', err);
    }
  };

  // Handle edit form change
  const handleEditChange = (field, value) => {
    setEditingQuestion((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Get difficulty badge color
  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'easy':
        return 'bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-300';
      case 'hard':
        return 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h2 className={adminPageTitle}>Manage Questions</h2>
          <p className={adminPageSubtitle}>View, edit, and delete questions</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="text-sm text-gray-600 dark:text-gray-400 w-full sm:w-auto sm:mr-2">
            Total: {filteredQuestions.length} questions
          </div>
          <button
            type="button"
            onClick={handleExport}
            className={`${adminBtnSecondary} shrink-0`}
          >
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Export
          </button>
          <label className={`${adminBtnPrimary} shrink-0 cursor-pointer`}>
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            Import JSON
            <input type="file" accept=".json" className="hidden" onChange={handleImport} />
          </label>
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className={adminAlertSuccess}>
          <p className="font-medium">Operation successful!</p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className={adminAlertError}>
          <p>{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className={`${adminPanel} p-4 sm:p-6`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Search */}
          <div className="sm:col-span-2 lg:col-span-1 min-w-0">
            <label className={adminLabel}>Search Questions</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={adminInput}
              placeholder="Search by question or topic..."
            />
          </div>

          {/* Difficulty Filter */}
          <div className="min-w-0">
            <label className={adminLabel}>Filter by Difficulty</label>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className={adminSelect}
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          {/* Subject Filter */}
          <div className="min-w-0">
            <label className={adminLabel}>Filter by Subject</label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className={adminSelect}
            >
              <option value="all">All Subjects</option>
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>{sub.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Bulk selection toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 rounded-xl px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm font-medium text-indigo-900 dark:text-indigo-200">
            {selectedIds.length} question{selectedIds.length === 1 ? '' : 's'} selected
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={clearSelection} className={adminBtnSecondary}>
              Clear selection
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkDeleteConfirmText('');
                setShowBulkDeleteModal(true);
              }}
              className={adminBtnDanger}
            >
              Delete selected
            </button>
          </div>
        </div>
      )}

      {/* Questions Table */}
      <div className={adminPanel}>
        {loading ? (
          <div className="p-6 sm:p-8 text-center">
            <svg
              className="animate-spin h-8 w-8 text-indigo-600 mx-auto mb-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <p className="text-gray-600 dark:text-gray-400">Loading questions...</p>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="p-6 sm:p-8 text-center">
            <p className="text-gray-600 dark:text-gray-400">No questions found</p>
          </div>
        ) : (
          <div className={adminTableWrap}>
            <table className="w-full min-w-[720px]">
              <thead className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-3 sm:px-4 py-3 w-10 sm:w-12">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
                      }}
                      onChange={toggleSelectAllVisible}
                      className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      aria-label="Select all visible questions"
                    />
                  </th>
                  <th className={adminTableHead}>Question</th>
                  <th className={adminTableHead}>Subject</th>
                  <th className={`${adminTableHead} hidden md:table-cell`}>Topic</th>
                  <th className={adminTableHead}>Difficulty</th>
                  <th className={`${adminTableHead} hidden sm:table-cell`}>Marks</th>
                  <th className={adminTableHead}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {filteredQuestions.map((question) => (
                  <tr
                    key={question.id}
                    className={`${adminTableRow} ${selectedIds.includes(question.id) ? 'bg-indigo-50/50 dark:bg-indigo-950/25' : ''}`}
                  >
                    <td className="px-3 sm:px-4 py-3 sm:py-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(question.id)}
                        onChange={() => toggleSelect(question.id)}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        aria-label={`Select question ${question.id}`}
                      />
                    </td>
                    <td className={adminTableCell}>
                      <div className="text-sm text-gray-900 dark:text-gray-100 max-w-[140px] sm:max-w-xs truncate">
                        {question.question}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
                        Answer: {question.answer}
                      </div>
                    </td>
                    <td className={adminTableCell}>
                      <span className="text-xs sm:text-sm text-gray-900 dark:text-gray-100 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                        {subjects.find(s => s.id === question.subject)?.name || 'Unknown'}
                      </span>
                    </td>
                    <td className={`${adminTableCell} hidden md:table-cell`}>
                      <span className="text-sm text-gray-900 dark:text-gray-100">{question.topic}</span>
                    </td>
                    <td className={adminTableCell}>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${getDifficultyColor(
                          question.difficulty
                        )}`}
                      >
                        {question.difficulty}
                      </span>
                    </td>
                    <td className={`${adminTableCell} hidden sm:table-cell`}>
                      <span className="text-sm text-gray-900 dark:text-gray-100">{question.marks}</span>
                    </td>
                    <td className={adminTableCell}>
                      <div className="flex items-center gap-1 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewingQuestion(question)}
                          className="p-1.5 sm:p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
                          title="Preview"
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(question)}
                          className="p-1.5 sm:p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition"
                          title="Edit"
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQuestionToDelete(question);
                            setShowDeleteModal(true);
                          }}
                          className="p-1.5 sm:p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                          title="Delete"
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingQuestion && (
        <div className={adminModalOverlay}>
          <div className={adminModalWide}>
              <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-4">Edit Question</h3>
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className={adminLabel}>Question</label>
                  <textarea
                    value={editingQuestion.question}
                    onChange={(e) => handleEditChange('question', e.target.value)}
                    rows={3}
                    className={`${adminTextarea} resize-none`}
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className={adminLabel}>Option A</label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[0] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[0] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className={adminInput}
                      required
                    />
                  </div>
                  <div>
                    <label className={adminLabel}>Option B</label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[1] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[1] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className={adminInput}
                      required
                    />
                  </div>
                  <div>
                    <label className={adminLabel}>Option C</label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[2] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[2] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className={adminInput}
                      required
                    />
                  </div>
                  <div>
                    <label className={adminLabel}>Option D</label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[3] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[3] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className={adminInput}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className={adminLabel}>Correct Answer</label>
                    <input
                      type="text"
                      value={editingQuestion.answer}
                      onChange={(e) => handleEditChange('answer', e.target.value)}
                      className={adminInput}
                      required
                    />
                  </div>
                  <div>
                    <label className={adminLabel}>Topic</label>
                    <input
                      type="text"
                      value={editingQuestion.topic}
                      onChange={(e) => handleEditChange('topic', e.target.value)}
                      className={adminInput}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className={adminLabel}>Difficulty</label>
                    <select
                      value={editingQuestion.difficulty}
                      onChange={(e) => handleEditChange('difficulty', e.target.value)}
                      className={adminSelect}
                      required
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div>
                    <label className={adminLabel}>Marks</label>
                    <input
                      type="number"
                      value={editingQuestion.marks}
                      onChange={(e) => handleEditChange('marks', parseInt(e.target.value))}
                      min="1"
                      max="10"
                      className={adminInput}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className={adminLabel}>Timer Override (seconds, optional)</label>
                    <input
                      type="number"
                      value={editingQuestion.timerOverride}
                      onChange={(e) => handleEditChange('timerOverride', e.target.value)}
                      placeholder="0 (inherit default)"
                      min="0"
                      className={adminInput}
                    />
                  </div>
                  <div>
                    <label className={adminLabel}>Tags (comma-separated)</label>
                    <input
                      type="text"
                      value={editingQuestion.tags}
                      onChange={(e) => handleEditChange('tags', e.target.value)}
                      placeholder="e.g. algebra, geometry"
                      className={adminInput}
                    />
                  </div>
                </div>
                <div>
                  <label className={adminLabel}>Explanation (optional)</label>
                  <textarea
                    value={editingQuestion.explanation}
                    onChange={(e) => handleEditChange('explanation', e.target.value)}
                    placeholder="Step-by-step solution..."
                    rows={3}
                    className={`${adminTextarea} resize-none`}
                  />
                </div>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-4">
                  <button type="button" onClick={() => setEditingQuestion(null)} className={adminBtnSecondary}>
                    Cancel
                  </button>
                  <button type="submit" className={adminBtnPrimary}>
                    Save Changes
                  </button>
                </div>
              </form>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDeleteModal && selectedIds.length > 0 && (
        <div className={adminModalOverlay}>
          <div className={adminModal}>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-4">
              Delete {selectedIds.length} question{selectedIds.length === 1 ? '' : 's'}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm leading-relaxed">
              This will permanently remove the selected questions from the question pool.
              This cannot be undone.
            </p>

            <div className="mb-6 bg-red-50 dark:bg-red-950/30 p-4 rounded-xl border border-red-100 dark:border-red-900/50">
              <p className="text-xs text-red-700 dark:text-red-300 font-bold mb-2">
                Type <span className="underline">DELETE</span> to confirm
              </p>
              <input
                type="text"
                value={bulkDeleteConfirmText}
                onChange={(e) => setBulkDeleteConfirmText(e.target.value)}
                className={adminInput}
                placeholder="DELETE"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowBulkDeleteModal(false);
                  setBulkDeleteConfirmText('');
                }}
                disabled={deleting}
                className={adminBtnSecondary}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                disabled={bulkDeleteConfirmText !== 'DELETE' || deleting}
                className={adminBtnDanger}
              >
                {deleting ? 'Deleting…' : `Delete ${selectedIds.length} permanently`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && questionToDelete && (
        <div className={adminModalOverlay}>
          <div className={adminModal}>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-4">Delete question</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm leading-relaxed">
              This action cannot be undone.
            </p>

            <div className="mb-6 bg-red-50 dark:bg-red-950/30 p-4 rounded-xl border border-red-100 dark:border-red-900/50">
              <p className="text-xs text-red-700 dark:text-red-300 font-bold mb-2">
                Type <span className="underline">DELETE</span> to confirm
              </p>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className={adminInput}
                placeholder="DELETE"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setQuestionToDelete(null);
                  setDeleteConfirmText('');
                }}
                className={adminBtnSecondary}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteConfirmText !== 'DELETE'}
                className={adminBtnDanger}
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Question Previewer Modal */}
      {previewingQuestion && (
        <div className={adminModalOverlay}>
          <div className={`${adminModalWide} p-0 overflow-hidden`}>
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-4 bg-indigo-50/50 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold tracking-widest text-indigo-650 uppercase bg-indigo-100/60 px-2.5 py-1 rounded-md">
                  Student View Live Preview
                </span>
                <h3 className="text-base font-black text-indigo-950 dark:text-indigo-100 mt-1.5 truncate">
                  📁 Topic: {previewingQuestion.topic || 'General Practice'}
                </h3>
              </div>
              <button
                onClick={() => setPreviewingQuestion(null)}
                className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              
              {/* Metadata Badges Row */}
              <div className="flex flex-wrap gap-2 items-center">
                <span className="bg-gray-100 px-2.5 py-1 rounded text-xxs font-bold text-gray-800 border border-gray-200 uppercase tracking-wider">
                  Subject: {subjects.find(s => s.id === previewingQuestion.subject)?.name || previewingQuestion.subject}
                </span>
                <span className="bg-blue-50 text-blue-700 border border-blue-150 px-2.5 py-1 rounded text-xxs font-bold uppercase tracking-wider">
                  Marks: {previewingQuestion.marks || 1}
                </span>
                <span className={`px-2.5 py-1 rounded text-xxs font-bold uppercase tracking-wider border ${
                  previewingQuestion.difficulty === 'easy' ? 'bg-green-50 text-green-700 border-green-200' :
                  previewingQuestion.difficulty === 'medium' ? 'bg-yellow-50 text-yellow-700 border-yellow-250' :
                  'bg-red-50 text-red-700 border-red-200'
                }`}>
                  Difficulty: {previewingQuestion.difficulty || 'easy'}
                </span>
                {previewingQuestion.timerOverride > 0 && (
                  <span className="bg-purple-50 text-purple-700 border border-purple-150 px-2.5 py-1 rounded text-xxs font-bold uppercase tracking-wider">
                    ⏱️ Override: {previewingQuestion.timerOverride}s
                  </span>
                )}
              </div>

              {/* Question Text */}
              <div className="p-5 bg-gray-50/50 rounded-2xl border border-gray-150">
                <h4 className="text-sm md:text-base font-bold text-gray-900 leading-relaxed">
                  {previewingQuestion.question}
                </h4>
              </div>

              {/* Options Selection preview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {(previewingQuestion.options || ['', '', '', '']).map((option, idx) => {
                  const isAnswer = option === previewingQuestion.answer;
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border flex items-center gap-3 text-xs md:text-sm transition-all ${
                        isAnswer
                          ? 'border-emerald-500 bg-emerald-50/20 text-emerald-950 font-bold'
                          : 'border-gray-200 bg-white text-gray-700'
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-black ${
                          isAnswer
                            ? 'bg-emerald-500 text-white'
                            : 'border border-gray-300 text-gray-500'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </div>
                      <span className="leading-relaxed">{option || `Option ${String.fromCharCode(65 + idx)}`}</span>
                    </div>
                  );
                })}
              </div>

              {/* Solution Guide */}
              {previewingQuestion.explanation && previewingQuestion.explanation.trim() !== '' && (
                <div className="p-4 bg-indigo-50/30 rounded-2xl border border-indigo-100/60">
                  <h5 className="text-xs font-bold text-indigo-950 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    💡 Solution Guide / Explanation
                  </h5>
                  <p className="text-xs text-gray-650 leading-relaxed font-medium">
                    {previewingQuestion.explanation}
                  </p>
                </div>
              )}

              {/* Tags Row */}
              {Array.isArray(previewingQuestion.tags) && previewingQuestion.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mr-1.5 self-center">Tags:</span>
                  {previewingQuestion.tags.map((tag, tIdx) => (
                    <span key={tIdx} className="bg-gray-100 text-gray-600 border border-gray-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-4 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-700 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewingQuestion(null)}
                className={adminBtnSecondary}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageQuestions;
