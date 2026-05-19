import React, { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, getDocs, addDoc, doc, writeBatch } from 'firebase/firestore';
import { createTest, getTestById, updateTest } from '../services/testService';
import { getActiveSubjects } from '../services/subjectService';
import ToastNotification from '../components/ToastNotification';
import Loader from '../components/Loader';
import SearchBar from '../components/SearchBar';
import { useNavigate, useLocation } from 'react-router-dom';

const CreateTest = () => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const queryParams = new URLSearchParams(search);
  const editTestId = queryParams.get('id');
  const isEditMode = !!editTestId;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Test Details
  const [customId, setCustomId] = useState('');
  const [testName, setTestName] = useState('');
  const [subject, setSubject] = useState('');
  const [duration, setDuration] = useState(60);
  const [difficulty, setDifficulty] = useState('medium');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [totalMarks, setTotalMarks] = useState(0);
  const [isSample, setIsSample] = useState(false);

  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  // Inline Question Creation States
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    question: '',
    options: ['', '', '', ''],
    answerIndex: 0,
    difficulty: 'medium',
    topic: '',
    marks: 1
  });

  const handleCreateQuestionInline = async (e) => {
    e.preventDefault();
    if (!newQuestion.question.trim()) {
      setToast({ show: true, message: 'Question text is required.', type: 'error' });
      return;
    }
    if (newQuestion.options.some(opt => !opt.trim())) {
      setToast({ show: true, message: 'All 4 options must be filled.', type: 'error' });
      return;
    }
    if (!newQuestion.topic.trim()) {
      setToast({ show: true, message: 'Topic is required.', type: 'error' });
      return;
    }

    setAddingQuestion(true);
    try {
      const selectedAnswer = newQuestion.options[newQuestion.answerIndex];
      const questionData = {
        question: newQuestion.question,
        options: newQuestion.options,
        answer: selectedAnswer,
        difficulty: newQuestion.difficulty,
        topic: newQuestion.topic,
        marks: Number(newQuestion.marks) || 1,
        subject: subject
      };

      const docRef = await addDoc(collection(db, 'questions'), questionData);
      const savedQuestion = { id: docRef.id, ...questionData };

      // 1. Add to local questions pool
      setQuestions(prev => [savedQuestion, ...prev]);

      // 2. Auto-select this newly created question
      setSelectedQuestionIds(prev => [...prev, docRef.id]);

      // 3. Reset state & notify
      setIsQuestionModalOpen(false);
      setNewQuestion({
        question: '',
        options: ['', '', '', ''],
        answerIndex: 0,
        difficulty: 'medium',
        topic: '',
        marks: 1
      });
      setToast({ show: true, message: 'New question added inline and auto-selected!', type: 'success' });
    } catch (err) {
      console.error(err);
      setToast({ show: true, message: 'Failed to create question inline.', type: 'error' });
    } finally {
      setAddingQuestion(false);
    }
  };

  // Bulk Question Import States
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkError, setBulkError] = useState('');
  const [bulkPreviewQuestions, setBulkPreviewQuestions] = useState([]);
  const [bulkDuplicateCount, setBulkDuplicateCount] = useState(0);

  const normalizeText = (text) => {
    if (!text) return '';
    return text.toString().toLowerCase().replace(/\s+/g, ' ').trim();
  };

  const handleBulkImportFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setBulkError('');
    setBulkLoading(true);
    setBulkPreviewQuestions([]);
    setBulkDuplicateCount(0);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const importedData = JSON.parse(event.target.result);
        if (!Array.isArray(importedData)) {
          throw new Error('Invalid format. The JSON file root must be an array of question objects.');
        }

        if (importedData.length === 0) {
          throw new Error('The imported JSON array contains no elements.');
        }

        // 1. Fetch current questions in database to check for duplicates under the selected subject
        const existingLookup = new Map();
        const questionsSnap = await getDocs(collection(db, 'questions'));
        questionsSnap.forEach((docSnap) => {
          const qData = docSnap.data();
          if (qData.subject === subject) {
            existingLookup.set(normalizeText(qData.question), docSnap.id);
          }
        });

        // 2. Validate and map
        const parsedList = [];
        let duplicatesFound = 0;

        for (let i = 0; i < importedData.length; i++) {
          const q = importedData[i];
          const indexMsg = `at index ${i}`;

          if (!q.question) throw new Error(`Missing 'question' text ${indexMsg}.`);
          if (!q.answer) throw new Error(`Missing correct 'answer' ${indexMsg}.`);
          if (!q.topic) throw new Error(`Missing 'topic' name ${indexMsg}.`);
          if (!Array.isArray(q.options) || q.options.length !== 4) {
            throw new Error(`'options' must be a valid array with exactly 4 option strings ${indexMsg}.`);
          }
          if (!q.options.includes(q.answer)) {
            throw new Error(`Correct 'answer' value ("${q.answer}") must match one of the 4 strings inside the 'options' array ${indexMsg}.`);
          }

          const lookupKey = normalizeText(q.question);
          const existingId = existingLookup.get(lookupKey);
          const isDuplicate = !!existingId;

          if (isDuplicate) {
            duplicatesFound++;
          }

          parsedList.push({
            id: existingId || null,
            question: q.question,
            options: q.options,
            answer: q.answer,
            difficulty: q.difficulty || 'medium',
            topic: q.topic,
            marks: Number(q.marks || 1),
            isDuplicate
          });
        }

        setBulkPreviewQuestions(parsedList);
        setBulkDuplicateCount(duplicatesFound);
      } catch (err) {
        setBulkError(`Import failed: ${err.message}`);
        console.error(err);
      } finally {
        setBulkLoading(false);
      }
    };
    reader.readAsText(file);
  };

  const handleSaveBulkImport = async () => {
    setBulkLoading(true);
    setBulkError('');

    try {
      const newUniqueQuestions = bulkPreviewQuestions.filter(q => !q.isDuplicate);
      const matchedExistingQuestions = bulkPreviewQuestions.filter(q => q.isDuplicate);

      const addedIds = [...matchedExistingQuestions.map(q => q.id)];
      const newlyCreatedQuestions = [];

      // 1. Upload new unique questions to Firestore in bulk batch if any exist
      if (newUniqueQuestions.length > 0) {
        const batch = writeBatch(db);
        const docRefs = [];

        newUniqueQuestions.forEach(q => {
          const newDocRef = doc(collection(db, 'questions'));
          const questionData = {
            subject,
            question: q.question,
            options: q.options,
            answer: q.answer,
            difficulty: q.difficulty,
            topic: q.topic,
            marks: q.marks,
            createdAt: new Date()
          };
          batch.set(newDocRef, questionData);
          docRefs.push({ id: newDocRef.id, ...questionData });
        });

        await batch.commit();

        // Push newly created doc IDs and local questions
        docRefs.forEach(savedQ => {
          addedIds.push(savedQ.id);
          newlyCreatedQuestions.push(savedQ);
        });
      }

      // 2. Append newly created questions to local questions pool
      if (newlyCreatedQuestions.length > 0) {
        setQuestions(prev => [...newlyCreatedQuestions, ...prev]);
      }

      // 3. Auto-select ALL of these question IDs (both existing and new) for the test!
      setSelectedQuestionIds(prev => {
        const nextSet = new Set([...prev, ...addedIds]);
        return Array.from(nextSet);
      });

      // 4. Reset & Notify
      setToast({ 
        show: true, 
        message: `Successfully loaded ${bulkPreviewQuestions.length} questions! (${newUniqueQuestions.length} new uploaded, ${matchedExistingQuestions.length} matched existing and auto-selected)`,
        type: 'success' 
      });
      setIsBulkModalOpen(false);
      setBulkPreviewQuestions([]);
      setBulkDuplicateCount(0);
    } catch (err) {
      console.error(err);
      setBulkError(`Failed to save bulk questions: ${err.message}`);
    } finally {
      setBulkLoading(false);
    }
  };

  // Fetch all questions and subjects
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [querySnapshot, subjectsData] = await Promise.all([
          getDocs(collection(db, 'questions')),
          getActiveSubjects()
        ]);
        
        setSubjects(subjectsData);
        const qs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setQuestions(qs);

        if (isEditMode) {
          try {
            const testData = await getTestById(editTestId);
            setCustomId(editTestId);
            setTestName(testData.testName || '');
            setSubject(testData.subject || '');
            setDuration(testData.duration || 60);
            setDifficulty(testData.difficulty || 'medium');
            setSelectedQuestionIds(testData.questionIds || []);
            setTotalMarks(testData.totalMarks || 0);
            setIsSample(testData.isSample || false);
          } catch (err) {
            console.error("Error loading test details:", err);
            setToast({ show: true, message: 'Failed to load test details for editing.', type: 'error' });
          }
        } else {
          const preselectedSubject = queryParams.get('subject');
          const isExplicitSample = queryParams.get('sample') === 'true';

          if (preselectedSubject && subjectsData.some(s => s.id === preselectedSubject)) {
            setSubject(preselectedSubject);
          } else if (subjectsData.length > 0) {
            setSubject(subjectsData[0].id);
          }

          if (isExplicitSample) {
            setTestName("Sample Test");
            setIsSample(true);
          }
        }
      } catch (error) {
        console.error("Error fetching initial data:", error);
        setToast({ show: true, message: 'Failed to load initial form data.', type: 'error' });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [isEditMode, editTestId]);

  // Filter questions based on search and subject
  useEffect(() => {
    let filtered = questions;
    
    if (subject) {
      filtered = filtered.filter(q => q.subject === subject);
    }

    if (searchTerm) {
      filtered = filtered.filter(q => 
        q.question.toLowerCase().includes(searchTerm.toLowerCase()) || 
        q.topic.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    setFilteredQuestions(filtered);
    // Clear selections if subject changes
    setSelectedQuestionIds(prev => prev.filter(id => filtered.some(fq => fq.id === id)));
  }, [searchTerm, subject, questions]);

  // Recalculate marks when selection changes
  useEffect(() => {
    const marks = selectedQuestionIds.reduce((sum, id) => {
      const q = questions.find(q => q.id === id);
      return sum + (q?.marks || 0);
    }, 0);
    setTotalMarks(marks);
  }, [selectedQuestionIds, questions]);

  const toggleQuestionSelection = (id) => {
    setSelectedQuestionIds(prev => 
      prev.includes(id) ? prev.filter(qId => qId !== id) : [...prev, id]
    );
  };

  const handleSaveTest = async (e) => {
    e.preventDefault();
    if (!testName.trim()) {
      setToast({ show: true, message: 'Test name is required.', type: 'error' });
      return;
    }
    if (selectedQuestionIds.length === 0) {
      setToast({ show: true, message: 'Please select at least one question.', type: 'error' });
      return;
    }

    setSaving(true);
    const isExplicitSample = queryParams.get('sample') === 'true';
    const testData = {
      testName,
      subject,
      duration: Number(duration),
      difficulty,
      questionIds: selectedQuestionIds,
      totalMarks,
      totalQuestions: selectedQuestionIds.length,
      isSample: isSample || testName.toLowerCase().includes('sample')
    };

    try {
      if (isEditMode) {
        await updateTest(editTestId, testData);
        setToast({ show: true, message: 'Test updated successfully!', type: 'success' });
      } else {
        await createTest(testData, customId);
        setToast({ show: true, message: 'Test created successfully!', type: 'success' });
      }
      setTimeout(() => navigate('/admin/manage-tests'), 2000);
    } catch (error) {
      setToast({ show: true, message: error.message || 'Failed to save test.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading questions..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">{isEditMode ? 'Edit Test' : 'Create New Test'}</h2>
        <p className="text-gray-600">{isEditMode ? 'Modify test settings and select questions' : 'Assemble a test from the question bank'}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Test Details Form */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold mb-4 border-b pb-2">Test Details</h3>
            <form onSubmit={handleSaveTest} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Document ID <span className="text-gray-400 font-normal text-xs">{isEditMode ? '(Read-only)' : '(Optional)'}</span>
                </label>
                <input
                  type="text"
                  value={customId}
                  onChange={(e) => setCustomId(e.target.value)}
                  disabled={isEditMode}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition disabled:bg-gray-150 disabled:text-gray-500 disabled:cursor-not-allowed"
                  placeholder="e.g., test_algebra_01"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Test Name</label>
                <input
                  type="text"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
                  placeholder="e.g., Algebra Final Exam"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
                >
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  {subjects.length === 0 && <option value="">No subjects found</option>}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                <input
                  type="number"
                  min="1"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              {/* Is Sample Test Toggle Checkbox */}
              <div className="flex items-start gap-3 p-3 bg-indigo-50/40 border border-indigo-100 rounded-xl mt-4">
                <input
                  type="checkbox"
                  id="isSample"
                  checked={isSample}
                  onChange={(e) => setIsSample(e.target.checked)}
                  className="mt-1 w-4 h-4 text-indigo-650 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                />
                <label htmlFor="isSample" className="text-xs text-gray-600 cursor-pointer select-none">
                  <strong className="text-indigo-950 block mb-0.5">🎁 Mark as Free Sample Paper</strong>
                  If checked, this mock paper will be unlocked as a free demo assessment for trial student accounts.
                </label>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg mt-6 border border-gray-100">
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-gray-600">Selected Questions:</span>
                  <span className="font-semibold">{selectedQuestionIds.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Marks:</span>
                  <span className="font-semibold text-indigo-600">{totalMarks}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className={`w-full py-3 rounded-lg font-semibold text-white transition mt-4 ${
                  saving ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 shadow-md hover:shadow-lg'
                }`}
              >
                {saving ? 'Saving...' : isEditMode ? 'Update Test' : 'Save Test'}
              </button>
            </form>
          </div>
        </div>

        {/* Question Selection Area */}
        <div className="lg:col-span-2">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-full flex flex-col">
            <div className="flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-center mb-4 border-b pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold">Select Questions</h3>
                <button
                  type="button"
                  onClick={() => {
                    if (!subject) {
                      setToast({ show: true, message: 'Please select a Subject first.', type: 'error' });
                      return;
                    }
                    setIsQuestionModalOpen(true);
                  }}
                  className="px-3 py-1.5 bg-indigo-55 text-indigo-600 rounded-lg border border-indigo-100 hover:bg-indigo-100/50 transition-colors text-xs font-black flex items-center gap-1 shrink-0"
                >
                  ➕ Create Question Inline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!subject) {
                      setToast({ show: true, message: 'Please select a Subject first.', type: 'error' });
                      return;
                    }
                    setIsBulkModalOpen(true);
                  }}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100 hover:bg-emerald-100/50 transition-colors text-xs font-black flex items-center gap-1 shrink-0"
                >
                  📥 Bulk Import JSON
                </button>
              </div>
              <div className="w-full sm:w-64">
                <SearchBar 
                  value={searchTerm} 
                  onChange={setSearchTerm} 
                  placeholder="Search questions or topics..." 
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 max-h-[600px] pr-2 custom-scrollbar">
              {filteredQuestions.length === 0 ? (
                <div className="text-center py-10 text-gray-500">No questions found.</div>
              ) : (
                <div className="space-y-3">
                  {filteredQuestions.map(q => {
                    const isSelected = selectedQuestionIds.includes(q.id);
                    return (
                      <div 
                        key={q.id}
                        onClick={() => toggleQuestionSelection(q.id)}
                        className={`p-4 rounded-lg border cursor-pointer transition-all ${
                          isSelected 
                            ? 'border-indigo-500 bg-indigo-50 shadow-sm' 
                            : 'border-gray-200 hover:border-indigo-300 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <p className="font-medium text-gray-800 text-sm">{q.question}</p>
                            <div className="flex items-center space-x-3 mt-2 text-xs text-gray-500">
                              <span className="bg-gray-200 px-2 py-1 rounded">{q.topic}</span>
                              <span className={`px-2 py-1 rounded ${
                                q.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                                q.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-700'
                              }`}>{q.difficulty}</span>
                              <span className="font-semibold">Marks: {q.marks || 1}</span>
                            </div>
                          </div>
                          <div className={`w-5 h-5 rounded border flex items-center justify-center mt-1 ml-4 ${
                            isSelected ? 'bg-indigo-600 border-indigo-600' : 'border-gray-300 bg-white'
                          }`}>
                            {isSelected && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {toast.show && (
        <ToastNotification 
          message={toast.message} 
          type={toast.type} 
          onClose={() => setToast({ ...toast, show: false })} 
        />
      )}

      {/* Inline Create Question Modal */}
      {isQuestionModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50 shrink-0">
              <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <span>➕</span> Create New Question Inline
              </h3>
              <button 
                type="button"
                onClick={() => setIsQuestionModalOpen(false)} 
                className="text-gray-500 hover:text-gray-700 font-bold"
              >
                ✖️
              </button>
            </div>
            
            <form onSubmit={handleCreateQuestionInline} className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Question Text *</label>
                <textarea
                  required
                  value={newQuestion.question}
                  onChange={(e) => setNewQuestion({...newQuestion, question: e.target.value})}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
                  rows="2"
                  placeholder="Enter the question description..."
                />
              </div>

              <div className="space-y-2 border-t border-b border-gray-100 py-3">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Answer Options (Fill all 4) *</label>
                {newQuestion.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 font-bold text-gray-400 text-sm">{String.fromCharCode(65 + idx)}.</span>
                    <input
                      type="text"
                      required
                      value={opt}
                      onChange={(e) => {
                        const updatedOptions = [...newQuestion.options];
                        updatedOptions[idx] = e.target.value;
                        setNewQuestion({...newQuestion, options: updatedOptions});
                      }}
                      className="flex-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition text-sm"
                      placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Correct Option *</label>
                  <select
                    value={newQuestion.answerIndex}
                    onChange={(e) => setNewQuestion({...newQuestion, answerIndex: Number(e.target.value)})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition text-sm"
                  >
                    {newQuestion.options.map((opt, idx) => (
                      <option key={idx} value={idx}>
                        Option {String.fromCharCode(65 + idx)} {opt ? `(${opt.slice(0, 15)}...)` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Marks *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newQuestion.marks}
                    onChange={(e) => setNewQuestion({...newQuestion, marks: Number(e.target.value)})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Topic *</label>
                  <input
                    type="text"
                    required
                    value={newQuestion.topic}
                    onChange={(e) => setNewQuestion({...newQuestion, topic: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition text-sm"
                    placeholder="e.g. Algebra"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Difficulty *</label>
                  <select
                    value={newQuestion.difficulty}
                    onChange={(e) => setNewQuestion({...newQuestion, difficulty: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition text-sm"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsQuestionModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingQuestion}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition disabled:opacity-50 text-sm font-semibold"
                >
                  {addingQuestion ? 'Creating...' : 'Save & Auto-Select'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Questions Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50 shrink-0">
              <div>
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  <span>📥</span> Bulk Import Questions
                </h3>
                <p className="text-xs text-gray-500 mt-1">Upload a JSON file to add and auto-select questions for this test.</p>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setIsBulkModalOpen(false);
                  setBulkPreviewQuestions([]);
                  setBulkError('');
                }} 
                className="text-gray-500 hover:text-gray-700 font-bold"
              >
                ✖️
              </button>
            </div>
            
            <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-xl text-xs space-y-2 text-indigo-900">
                <p className="font-bold">📄 Expected JSON Format:</p>
                <pre className="bg-white/60 p-2.5 rounded-lg border border-indigo-100 overflow-x-auto text-[10px] font-mono select-all">
{`[
  {
    "question": "What is the square root of 64?",
    "options": ["6", "7", "8", "9"],
    "answer": "8",
    "difficulty": "easy",
    "topic": "Square Roots",
    "marks": 1
  }
]`}
                </pre>
                <p className="text-[10px] text-indigo-750">
                  💡 <strong>Duplicate protection active:</strong> If a question already exists in the database under this subject, it will <u>not</u> be created as a duplicate, but its existing ID will be found and <strong>automatically checked/selected</strong> for this mock paper!
                </p>
              </div>

              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-indigo-500 transition cursor-pointer relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleBulkImportFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="space-y-1">
                  <span className="text-3xl block">📁</span>
                  <span className="block text-sm font-semibold text-gray-700">Click or Drag JSON File Here</span>
                  <span className="block text-xxs text-gray-400">Only .json files are supported</span>
                </div>
              </div>

              {bulkLoading && <Loader text="Parsing & checking duplicates..." />}

              {bulkError && (
                <div className="p-3 bg-red-55 text-red-700 rounded-lg text-xs font-semibold">
                  ⚠️ {bulkError}
                </div>
              )}

              {bulkPreviewQuestions.length > 0 && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg border text-xs">
                    <span className="font-bold text-gray-700">
                      Total Questions in File: <span className="text-indigo-650">{bulkPreviewQuestions.length}</span>
                    </span>
                    <div className="space-x-2">
                      <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded font-semibold">
                        {bulkPreviewQuestions.length - bulkDuplicateCount} New to Add
                      </span>
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-semibold">
                        {bulkDuplicateCount} Existing (Skip & Select)
                      </span>
                    </div>
                  </div>

                  <div className="border rounded-lg divide-y max-h-48 overflow-y-auto custom-scrollbar">
                    {bulkPreviewQuestions.map((q, idx) => (
                      <div key={idx} className="p-3 text-xs flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <p className="font-semibold text-gray-800">{idx + 1}. {q.question}</p>
                          <div className="flex flex-wrap gap-2 text-[10px] text-gray-400">
                            <span>Topic: {q.topic}</span>
                            <span>•</span>
                            <span>Difficulty: {q.difficulty}</span>
                            <span>•</span>
                            <span>Marks: {q.marks}</span>
                          </div>
                        </div>
                        {q.isDuplicate ? (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded shrink-0">
                            🔄 Auto-Select Existing
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-green-100 text-green-800 text-[10px] font-bold rounded shrink-0">
                            ➕ Upload & Select
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-150 flex justify-end space-x-3 bg-gray-50 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsBulkModalOpen(false);
                  setBulkPreviewQuestions([]);
                  setBulkError('');
                }}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkLoading || bulkPreviewQuestions.length === 0}
                onClick={handleSaveBulkImport}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition disabled:opacity-50 text-sm font-semibold"
              >
                {bulkLoading ? 'Processing...' : 'Upload & Select All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CreateTest;
