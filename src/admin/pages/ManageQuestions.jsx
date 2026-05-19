// Manage Questions Page
// Display, search, filter, edit, and delete questions
import React, { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, getDocs, deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { getActiveSubjects } from '../services/subjectService';
import { logActivity } from '../../utils/auditLogger';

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
  const [questionToDelete, setQuestionToDelete] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Fetch questions from Firestore
  useEffect(() => {
    const fetchQuestionsAndSubjects = async () => {
      try {
        setLoading(true);
        const [questionsSnapshot, subjectsData] = await Promise.all([
          getDocs(collection(db, 'questions')),
          getActiveSubjects()
        ]);
        
        setSubjects(subjectsData);
        
        const questionsData = questionsSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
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
        const batch = writeBatch(db);
        
        importedQuestions.forEach((q) => {
          const newDocRef = doc(collection(db, 'questions'));
          const { id, ...qData } = q; // Exclude original ID
          batch.set(newDocRef, qData);
        });

        await batch.commit();
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
        
        // Refresh questions
        const querySnapshot = await getDocs(collection(db, 'questions'));
        const questionsData = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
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

  // Handle delete question
  const handleDelete = async () => {
    if (!questionToDelete) return;
    if (deleteConfirmText !== 'DELETE') {
      setError('Please type DELETE to confirm deletion.');
      return;
    }

    try {
      await deleteDoc(doc(db, 'questions', questionToDelete.id));
      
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
      const questionRef = doc(db, 'questions', editingQuestion.id);
      
      const parsedTags = typeof editingQuestion.tags === 'string'
        ? editingQuestion.tags.split(',').map(t => t.trim()).filter(Boolean)
        : (Array.isArray(editingQuestion.tags) ? editingQuestion.tags : []);

      const updateData = {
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

      await updateDoc(questionRef, updateData);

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
        return 'bg-green-100 text-green-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'hard':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Manage Questions</h2>
          <p className="text-gray-600">View, edit, and delete maths questions</p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="text-sm text-gray-600 mr-2">
            Total: {filteredQuestions.length} questions
          </div>
          <button
            onClick={handleExport}
            className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition text-sm font-medium flex items-center"
          >
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Export
          </button>
          <label className="px-4 py-2 bg-indigo-600 rounded-lg text-white hover:bg-indigo-700 transition text-sm font-medium flex items-center cursor-pointer">
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            Import JSON
            <input type="file" accept=".json" className="hidden" onChange={handleImport} />
          </label>
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-600 font-medium">Operation successful!</p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Questions
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              placeholder="Search by question or topic..."
            />
          </div>

          {/* Difficulty Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Difficulty
            </label>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          {/* Subject Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Subject
            </label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            >
              <option value="all">All Subjects</option>
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>{sub.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Questions Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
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
            <p className="text-gray-600">Loading questions...</p>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-600">No questions found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Question
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Subject
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Topic
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Difficulty
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Marks
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredQuestions.map((question) => (
                  <tr key={question.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900 max-w-xs truncate">
                        {question.question}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Answer: {question.answer}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-900 bg-gray-100 px-2 py-1 rounded">
                        {subjects.find(s => s.id === question.subject)?.name || 'Unknown'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-900">{question.topic}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${getDifficultyColor(
                          question.difficulty
                        )}`}
                      >
                        {question.difficulty}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-900">{question.marks}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setPreviewingQuestion(question)}
                          className="p-2 text-blue-650 hover:bg-blue-50 rounded-lg transition"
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
                          onClick={() => handleEdit(question)}
                          className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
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
                          onClick={() => {
                            setQuestionToDelete(question);
                            setShowDeleteModal(true);
                          }}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Edit Question</h3>
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Question
                  </label>
                  <textarea
                    value={editingQuestion.question}
                    onChange={(e) => handleEditChange('question', e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition resize-none"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Option A
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[0] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[0] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Option B
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[1] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[1] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Option C
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[2] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[2] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Option D
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.options?.[3] || ''}
                      onChange={(e) => {
                        const newOptions = [...(editingQuestion.options || ['', '', '', ''])];
                        newOptions[3] = e.target.value;
                        handleEditChange('options', newOptions);
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Correct Answer
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.answer}
                      onChange={(e) => handleEditChange('answer', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Topic
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.topic}
                      onChange={(e) => handleEditChange('topic', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Difficulty
                    </label>
                    <select
                      value={editingQuestion.difficulty}
                      onChange={(e) => handleEditChange('difficulty', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Marks
                    </label>
                    <input
                      type="number"
                      value={editingQuestion.marks}
                      onChange={(e) => handleEditChange('marks', parseInt(e.target.value))}
                      min="1"
                      max="10"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Timer Override (Seconds, optional)
                    </label>
                    <input
                      type="number"
                      value={editingQuestion.timerOverride}
                      onChange={(e) => handleEditChange('timerOverride', e.target.value)}
                      placeholder="0 (Inherit default)"
                      min="0"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Tags (Comma-separated, optional)
                    </label>
                    <input
                      type="text"
                      value={editingQuestion.tags}
                      onChange={(e) => handleEditChange('tags', e.target.value)}
                      placeholder="e.g. algebra, geometry"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Explanation / Solution Guide (Optional)
                  </label>
                  <textarea
                    value={editingQuestion.explanation}
                    onChange={(e) => handleEditChange('explanation', e.target.value)}
                    placeholder="Provide a step-by-step solution..."
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition resize-none"
                  />
                </div>
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditingQuestion(null)}
                    className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && questionToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-800 mb-4">🗑️ Delete Question</h3>
            <p className="text-gray-600 mb-4 text-sm leading-relaxed">
              Are you sure you want to delete this question? This action is absolute and cannot be undone.
            </p>
            
            <div className="mb-6 bg-red-50 p-4 rounded-xl border border-red-100">
              <p className="text-xs text-red-750 font-bold mb-2">
                🔒 Strict Protection: Type <span className="underline">DELETE</span> to authorize
              </p>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full px-3 py-2 border border-red-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent transition"
                placeholder="DELETE"
              />
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setQuestionToDelete(null);
                  setDeleteConfirmText('');
                }}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteConfirmText !== 'DELETE'}
                className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Delete Question Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Question Previewer Modal */}
      {previewingQuestion && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-gray-150 transform transition-all duration-300">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-indigo-50/50 border-b border-indigo-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold tracking-widest text-indigo-650 uppercase bg-indigo-100/60 px-2.5 py-1 rounded-md">
                  Student View Live Preview
                </span>
                <h3 className="text-base font-black text-indigo-950 mt-1.5">
                  📁 Topic: {previewingQuestion.topic || 'General Practice'}
                </h3>
              </div>
              <button
                onClick={() => setPreviewingQuestion(null)}
                className="p-2 text-gray-400 hover:text-gray-650 hover:bg-gray-100 rounded-lg transition"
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
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-150 flex justify-end">
              <button
                onClick={() => setPreviewingQuestion(null)}
                className="px-5 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-lg transition"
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
