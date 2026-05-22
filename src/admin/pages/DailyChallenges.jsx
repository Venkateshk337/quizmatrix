import React, { useState, useEffect } from 'react';
import { 
  getAllChallenges, 
  createChallenge, 
  updateChallenge, 
  deleteChallenge 
} from '../services/challengeService';
import { getActiveSubjects } from '../services/subjectService';
import { getQuestionsBySubject, createQuestion } from '../services/questionService';
import ToastNotification from '../components/ToastNotification';
import ConfirmModal from '../components/ConfirmModal';
import Loader from '../components/Loader';
import {
  formatChallengeDurationLabel,
  getChallengeDurationSeconds,
} from '../../utils/challengeDuration';

const DailyChallenges = () => {
  const [challenges, setChallenges] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('daily'); // 'daily' or 'weekly'
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [currentChallenge, setCurrentChallenge] = useState({
    subject: '',
    title: '',
    description: '',
    duration: 60,
    rewardPoints: 50,
    startTime: new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
    endTime: new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000 + 86400000).toISOString().slice(0, 16),
    challengeType: 'daily',
    active: true,
    questionIds: []
  });

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [confirmModal, setConfirmModal] = useState({ show: false, id: null, title: '' });

  // Inline Question Creation State
  const [showNewQuestionForm, setShowNewQuestionForm] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    question: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    answer: '',
    topic: '',
    difficulty: 'easy',
    marks: 1
  });

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [challengesData, subjectsData] = await Promise.all([
        getAllChallenges(),
        getActiveSubjects()
      ]);
      setChallenges(challengesData);
      setSubjects(subjectsData);
    } catch (error) {
      showToast('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const handleSubjectChange = async (subjectId) => {
    setCurrentChallenge({
      ...currentChallenge,
      subject: subjectId,
      questionIds: [],
      questionCount: 0,
      duration: 60,
    });
    if (subjectId) {
      try {
        const subjectQuestions = await getQuestionsBySubject(subjectId);
        setQuestions(subjectQuestions);
      } catch (error) {
        showToast('Failed to fetch questions for subject', 'error');
      }
    } else {
      setQuestions([]);
    }
  };

  const applyQuestionSelection = (questionIds) => {
    setCurrentChallenge((prev) => ({
      ...prev,
      questionIds,
      duration: getChallengeDurationSeconds(questionIds.length),
      questionCount: questionIds.length,
    }));
  };

  const handleQuestionToggle = (questionId) => {
    const isSelected = currentChallenge.questionIds.includes(questionId);
    const newIds = isSelected
      ? currentChallenge.questionIds.filter((id) => id !== questionId)
      : [...currentChallenge.questionIds, questionId];
    applyQuestionSelection(newIds);
  };

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const handleOpenModal = async (mode, challenge = null) => {
    setModalMode(mode);
    if (mode === 'edit' && challenge) {
      const ids = challenge.questionIds || [];
      setCurrentChallenge({
        ...challenge,
        questionIds: ids,
        questionCount: ids.length,
        duration: getChallengeDurationSeconds(ids.length),
      });
      if (challenge.subject) {
        const subjectQuestions = await getQuestionsBySubject(challenge.subject);
        setQuestions(subjectQuestions);
      }
    } else {
      setCurrentChallenge({
        subject: subjects.length > 0 ? subjects[0].id : '',
        title: '',
        description: '',
        duration: 60,
        rewardPoints: 50,
        startTime: new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
        endTime: new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000 + 86400000).toISOString().slice(0, 16),
        challengeType: filterType, // Default to current tab
        active: true,
        questionIds: []
      });
      if (subjects.length > 0) {
        const subjectQuestions = await getQuestionsBySubject(subjects[0].id);
        setQuestions(subjectQuestions);
      } else {
        setQuestions([]);
      }
    }
    setIsModalOpen(true);
    setShowNewQuestionForm(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentChallenge.title || !currentChallenge.subject || currentChallenge.questionIds.length === 0) {
      showToast('Please fill all required fields and select at least one question', 'error');
      return;
    }

    try {
      setLoading(true);
      const questionCount = currentChallenge.questionIds.length;
      const payload = {
        ...currentChallenge,
        subjectId: currentChallenge.subject,
        questionCount,
        duration: getChallengeDurationSeconds(questionCount),
      };

      if (modalMode === 'add') {
        await createChallenge(payload);
        showToast('Challenge created successfully');
      } else {
        await updateChallenge(currentChallenge.id, payload);
        showToast('Challenge updated successfully');
      }
      setIsModalOpen(false);
      fetchInitialData();
    } catch (error) {
      showToast(error.message, 'error');
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setLoading(true);
      await deleteChallenge(confirmModal.id);
      showToast('Challenge deleted successfully');
      fetchInitialData();
    } catch (error) {
      showToast('Failed to delete challenge', 'error');
      setLoading(false);
    } finally {
      setConfirmModal({ show: false, id: null, title: '' });
    }
  };

  const toggleStatus = async (challenge) => {
    try {
      setLoading(true);
      await updateChallenge(challenge.id, { active: !challenge.active });
      showToast(`Challenge ${!challenge.active ? 'activated' : 'deactivated'}`);
      fetchInitialData();
    } catch (error) {
      showToast('Failed to update challenge status', 'error');
      setLoading(false);
    }
  };

  const handleCreateInlineQuestion = async () => {
    if (!currentChallenge.subject) {
      showToast('Please select a subject first', 'error');
      return;
    }
    if (!newQuestion.question || !newQuestion.optionA || !newQuestion.optionB || !newQuestion.optionC || !newQuestion.optionD || !newQuestion.answer || !newQuestion.topic) {
      showToast('Please fill all required question fields', 'error');
      return;
    }
    const options = [newQuestion.optionA, newQuestion.optionB, newQuestion.optionC, newQuestion.optionD];
    if (!options.includes(newQuestion.answer)) {
      showToast('Correct answer must be one of the options', 'error');
      return;
    }

    try {
      const qData = {
        subject: currentChallenge.subject,
        question: newQuestion.question,
        options,
        answer: newQuestion.answer,
        difficulty: newQuestion.difficulty,
        topic: newQuestion.topic,
        marks: Number(newQuestion.marks)
      };
      const createdQ = await createQuestion(qData);
      
      // Add to local state and select it
      setQuestions(prev => [createdQ, ...prev]);
      applyQuestionSelection([...currentChallenge.questionIds, createdQ.id]);
      
      showToast('Question created and added to challenge!');
      setShowNewQuestionForm(false);
      setNewQuestion({
        question: '', optionA: '', optionB: '', optionC: '', optionD: '', answer: '', topic: '', difficulty: 'easy', marks: 1
      });
    } catch (error) {
      showToast('Failed to create question', 'error');
    }
  };

  if (loading && challenges.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Challenges Management</h1>
          <p className="text-gray-600 mt-1">Manage daily and weekly tests and rewards for students</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-center">
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setFilterType('daily')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${filterType === 'daily' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}
            >
              Daily
            </button>
            <button
              onClick={() => setFilterType('weekly')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${filterType === 'weekly' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}
            >
              Weekly
            </button>
          </div>
          <button
            onClick={() => handleOpenModal('add')}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center w-full sm:w-auto"
          >
            <span className="mr-2">🏆</span> Create Challenge
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {challenges.filter(c => (c.challengeType || 'daily') === filterType).map((challenge) => {
          const subjectName = subjects.find(s => s.id === challenge.subject)?.name || 'Unknown Subject';
          
          return (
            <div key={challenge.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col">
              <div className={`h-2 ${challenge.active ? 'bg-green-500' : 'bg-gray-300'}`}></div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded uppercase tracking-wider">
                    {subjectName}
                  </span>
                  <div className="text-right">
                    <div className="text-xs font-medium text-gray-500">
                      Starts: {new Date(challenge.startTime).toLocaleString()}
                    </div>
                    <div className="text-xs font-medium text-gray-500">
                      Ends: {new Date(challenge.endTime).toLocaleString()}
                    </div>
                  </div>
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">{challenge.title}</h3>
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">{challenge.description}</p>
                
                <div className="grid grid-cols-2 gap-4 mt-auto mb-4">
                  <div className="bg-gray-50 p-2 rounded text-center">
                    <div className="text-xs text-gray-500 mb-1">Duration</div>
                    <div className="font-semibold text-gray-800">
                      {formatChallengeDurationLabel(
                        challenge.questionIds?.length ?? challenge.questionCount ?? Math.round((challenge.duration || 60) / 60)
                      )}
                      {' '}
                      <span className="text-xs font-normal text-gray-500">
                        ({(challenge.questionIds?.length ?? challenge.questionCount ?? '?')} Q)
                      </span>
                    </div>
                  </div>
                  <div className="bg-yellow-50 p-2 rounded text-center">
                    <div className="text-xs text-yellow-600 mb-1">Reward</div>
                    <div className="font-semibold text-yellow-700">{challenge.rewardPoints} pts</div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                  <button
                    onClick={() => toggleStatus(challenge)}
                    className={`text-sm font-medium ${challenge.active ? 'text-red-600 hover:text-red-800' : 'text-green-600 hover:text-green-800'}`}
                  >
                    {challenge.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleOpenModal('edit', challenge)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => setConfirmModal({ show: true, id: challenge.id, title: challenge.title })}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        
        {challenges.length === 0 && (
          <div className="col-span-full p-12 text-center text-gray-500 bg-white rounded-xl border border-dashed border-gray-300">
            <div className="text-4xl mb-4">🏆</div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">No challenges yet</h3>
            <p>Create your first daily challenge to engage students.</p>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-xl font-bold text-gray-800">
                {modalMode === 'add' ? 'Create Challenge' : 'Edit Challenge'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                ✖️
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6">
              <form id="challengeForm" onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
                    <select
                      required
                      value={currentChallenge.subject}
                      onChange={(e) => handleSubjectChange(e.target.value)}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    >
                      {subjects.length === 0 ? <option value="">No active subjects</option> : null}
                      {subjects.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Challenge Type *</label>
                    <select
                      required
                      value={currentChallenge.challengeType || 'daily'}
                      onChange={(e) => setCurrentChallenge({...currentChallenge, challengeType: e.target.value})}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Activation Time (Starts) *</label>
                    <input
                      type="datetime-local"
                      required
                      value={currentChallenge.startTime || ''}
                      onChange={(e) => setCurrentChallenge({...currentChallenge, startTime: e.target.value})}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Deactivation Time (Ends) *</label>
                    <input
                      type="datetime-local"
                      required
                      value={currentChallenge.endTime || ''}
                      onChange={(e) => setCurrentChallenge({...currentChallenge, endTime: e.target.value})}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={currentChallenge.title}
                    onChange={(e) => setCurrentChallenge({...currentChallenge, title: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g. Quick Algebra Challenge"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={currentChallenge.description}
                    onChange={(e) => setCurrentChallenge({...currentChallenge, description: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    rows="2"
                    placeholder="Describe the challenge..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Time limit (auto)</label>
                    <div className="w-full p-3 border border-indigo-200 bg-indigo-50 rounded-lg text-sm text-indigo-900">
                      <span className="font-bold">
                        {formatChallengeDurationLabel(currentChallenge.questionIds.length)}
                      </span>
                      <span className="block text-xs text-indigo-700 mt-1">
                        1 question = 1 minute ({currentChallenge.questionIds.length} selected)
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Reward Points *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={currentChallenge.rewardPoints}
                      onChange={(e) => setCurrentChallenge({...currentChallenge, rewardPoints: Number(e.target.value)})}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2 py-2">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={currentChallenge.active}
                    onChange={(e) => setCurrentChallenge({...currentChallenge, active: e.target.checked})}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="isActive" className="text-sm font-medium text-gray-700">
                    Challenge is active
                  </label>
                </div>

                <div className="border-t border-gray-200 pt-4 mt-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-3">
                    <label className="block text-sm font-medium text-gray-700">
                      Select Questions ({currentChallenge.questionIds.length} selected —{' '}
                      {formatChallengeDurationLabel(currentChallenge.questionIds.length)} total)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewQuestionForm(!showNewQuestionForm)}
                      className="text-xs px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-md font-medium transition-colors border border-indigo-200 flex items-center justify-center w-max"
                    >
                      {showNewQuestionForm ? 'Cancel New Question' : '+ Create New Question'}
                    </button>
                  </div>

                  {showNewQuestionForm && (
                    <div className="mb-4 p-4 bg-indigo-50/50 border border-indigo-100 rounded-lg space-y-3">
                      <h4 className="text-sm font-bold text-indigo-900 border-b border-indigo-100 pb-2">Inline Question Creator</h4>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Question Text *</label>
                        <textarea
                          value={newQuestion.question}
                          onChange={e => setNewQuestion({...newQuestion, question: e.target.value})}
                          className="w-full p-2 border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 text-sm"
                          rows="2"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Option A *</label>
                          <input type="text" value={newQuestion.optionA} onChange={e => setNewQuestion({...newQuestion, optionA: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Option B *</label>
                          <input type="text" value={newQuestion.optionB} onChange={e => setNewQuestion({...newQuestion, optionB: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Option C *</label>
                          <input type="text" value={newQuestion.optionC} onChange={e => setNewQuestion({...newQuestion, optionC: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Option D *</label>
                          <input type="text" value={newQuestion.optionD} onChange={e => setNewQuestion({...newQuestion, optionD: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm" />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Correct Answer *</label>
                          <select value={newQuestion.answer} onChange={e => setNewQuestion({...newQuestion, answer: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm bg-white">
                            <option value="">Select...</option>
                            {newQuestion.optionA && <option value={newQuestion.optionA}>A: {newQuestion.optionA}</option>}
                            {newQuestion.optionB && <option value={newQuestion.optionB}>B: {newQuestion.optionB}</option>}
                            {newQuestion.optionC && <option value={newQuestion.optionC}>C: {newQuestion.optionC}</option>}
                            {newQuestion.optionD && <option value={newQuestion.optionD}>D: {newQuestion.optionD}</option>}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Topic *</label>
                          <input type="text" value={newQuestion.topic} onChange={e => setNewQuestion({...newQuestion, topic: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm" placeholder="e.g. Algebra" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Difficulty *</label>
                          <select value={newQuestion.difficulty} onChange={e => setNewQuestion({...newQuestion, difficulty: e.target.value})} className="w-full p-1.5 border border-gray-300 rounded text-sm bg-white">
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                          </select>
                        </div>
                      </div>
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={handleCreateInlineQuestion}
                          className="px-4 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-md hover:bg-indigo-700 shadow-sm"
                        >
                          Save & Add to Challenge
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-2 bg-gray-50">
                    {questions.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-4">No questions found for this subject.</p>
                    ) : (
                      <div className="space-y-2">
                        {questions.map(q => (
                          <label key={q.id} className="flex items-start space-x-3 p-2 bg-white border border-gray-200 rounded cursor-pointer hover:bg-gray-50">
                            <input
                              type="checkbox"
                              checked={currentChallenge.questionIds.includes(q.id)}
                              onChange={() => handleQuestionToggle(q.id)}
                              className="mt-1 w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                            />
                            <div className="flex-1">
                              <p className="text-sm text-gray-800 font-medium line-clamp-1">{q.question}</p>
                              <p className="text-xs text-gray-500">Difficulty: {q.difficulty}</p>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="challengeForm"
                disabled={loading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Save Challenge'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast.show && (
        <ToastNotification
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ show: false, message: '', type: 'success' })}
        />
      )}

      {confirmModal.show && (
        <ConfirmModal
          isOpen={confirmModal.show}
          onClose={() => setConfirmModal({ show: false, id: null, title: '' })}
          onConfirm={handleDelete}
          title="Delete Challenge"
          message={`Are you sure you want to delete "${confirmModal.title}"?`}
        />
      )}
    </div>
  );
};

export default DailyChallenges;
