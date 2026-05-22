import React, { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, setDoc, addDoc, increment } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Loader from '../../admin/components/Loader';
import ToastNotification from '../../admin/components/ToastNotification';
import {
  formatChallengeDurationLabel,
  resolveChallengeTimeSeconds,
} from '../../utils/challengeDuration';

const DailyChallenge = () => {
  const { currentUser, userData } = useAuth();
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  // State for active challenge attempt
  const [activeChallenge, setActiveChallenge] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchChallenges = async () => {
      try {
        setLoading(true);
        // In a real app, you'd filter by today's date.
        // For now, we fetch all active challenges.
        const q = query(collection(db, 'dailyChallenges'), where('active', '==', true));
        const snap = await getDocs(q);
        const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setChallenges(data);
      } catch (error) {
        console.error('Error fetching challenges:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchChallenges();
  }, []);

  const hasAttempted = (challengeId) => {
    // We could store attempted challenges in the user document or a subcollection
    // For this implementation, we will check if it's in a mock 'attemptedChallenges' array
    return userData?.attemptedChallenges?.includes(challengeId);
  };

  const startChallenge = async (challenge) => {
    if (hasAttempted(challenge.id)) {
      setToast({ show: true, message: 'You have already attempted this challenge today.', type: 'info' });
      return;
    }
    
    try {
      setLoading(true);
      // Fetch questions
      const qIds = challenge.questionIds || [];
      const subjectId = challenge.subjectId || challenge.subject;
      const qData = [];

      if (subjectId && qIds.length > 0) {
        const { getQuestionsByIds } = await import('../../services/questionPoolService');
        const loaded = await getQuestionsByIds(subjectId, qIds);
        qData.push(...loaded);
      }

      if (qData.length === 0) {
        setToast({ show: true, message: 'No questions found for this challenge.', type: 'error' });
        return;
      }

      setQuestions(qData);
      setActiveChallenge({ ...challenge, subjectId });
      setTimeLeft(resolveChallengeTimeSeconds(challenge, qData.length));
      setCurrentIndex(0);
      setSelectedAnswers({});
    } catch (error) {
      console.error("Error starting challenge:", error);
      setToast({ show: true, message: 'Failed to load challenge.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let timer;
    if (activeChallenge && timeLeft > 0 && !submitting) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (activeChallenge && timeLeft === 0 && !submitting) {
      handleSubmitChallenge();
    }
    return () => clearInterval(timer);
  }, [activeChallenge, timeLeft, submitting]);

  const handleSelectOption = (qId, option) => {
    setSelectedAnswers(prev => ({ ...prev, [qId]: option }));
  };

  const handleSubmitChallenge = async () => {
    if (submitting) return;
    setSubmitting(true);

    let correctAnswers = 0;
    questions.forEach(q => {
      if (selectedAnswers[q.id] === q.answer) {
        correctAnswers++;
      }
    });

    const isPerfect = correctAnswers === questions.length;
    let pointsEarned = 5; // Base participation
    if (isPerfect) pointsEarned = activeChallenge.rewardPoints;
    else if (correctAnswers > 0) pointsEarned += Math.floor((correctAnswers / questions.length) * (activeChallenge.rewardPoints / 2));

    try {
      const analyticsRef = doc(db, 'userAnalytics', currentUser.uid);
      const analyticsSnap = await getDoc(analyticsRef);
      const prev = analyticsSnap.exists() ? analyticsSnap.data() : {};
      const attempted = prev.attemptedChallenges || [];

      await setDoc(analyticsRef, {
        rewardPoints: increment(pointsEarned),
        attemptedChallenges: [...attempted, activeChallenge.id],
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      // Record challenge attempt details in challengeResults collection
      await addDoc(collection(db, 'challengeResults'), {
        userId: currentUser.uid,
        userName: userData?.name || currentUser.displayName || currentUser.email?.split('@')[0] || 'Student',
        challengeId: activeChallenge.id,
        challengeTitle: activeChallenge.title,
        challengeType: activeChallenge.challengeType || 'daily',
        pointsEarned: pointsEarned,
        submittedAt: new Date().toISOString(),
        correctAnswers: correctAnswers,
        totalQuestions: questions.length
      });

      setToast({ show: true, message: `Challenge Complete! You earned ${pointsEarned} points.`, type: 'success' });
      
      // Cleanup
      setTimeout(() => {
        setActiveChallenge(null);
        setSubmitting(false);
        // Refresh page or trigger context reload to show updated points/challenges
        window.location.reload(); 
      }, 3000);

    } catch (error) {
      console.error("Error submitting challenge:", error);
      setToast({ show: true, message: 'Error saving challenge result', type: 'error' });
      setSubmitting(false);
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (loading && !activeChallenge) {
    return (
      <Loader
        text="Loading daily challenges"
        hint="Fetching today's challenge and your progress."
        steps={['Checking active challenge…', 'Loading questions…']}
      />
    );
  }

  // Challenge execution view
  if (activeChallenge) {
    const currentQ = questions[currentIndex];
    if (!currentQ) {
      return (
        <Loader
          text="Loading challenge questions"
          hint="Preparing your question set. One moment."
        />
      );
    }

    return (
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-lg border border-yellow-200 overflow-hidden">
        <div className="bg-gradient-to-r from-yellow-500 to-orange-500 p-6 text-white flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold">{activeChallenge.title}</h2>
            <p className="text-yellow-100 opacity-90 text-sm">
              {questions.length} questions · {formatChallengeDurationLabel(questions.length)} · {activeChallenge.rewardPoints} pts
            </p>
          </div>
          <div className={`px-4 py-2 bg-white bg-opacity-20 rounded-lg text-xl font-bold font-mono ${timeLeft < 30 ? 'animate-pulse text-red-200' : ''}`}>
            ⏱️ {formatTime(timeLeft)}
          </div>
        </div>

        <div className="p-8">
          <div className="mb-6 flex justify-between items-center">
            <span className="text-gray-500 font-semibold text-sm">Question {currentIndex + 1} of {questions.length}</span>
          </div>

          <h3 className="text-xl font-medium text-gray-900 mb-8 leading-relaxed">
            {currentQ.question}
          </h3>

          <div className="space-y-4">
            {currentQ.options.map((option, idx) => {
              const isSelected = selectedAnswers[currentQ.id] === option;
              return (
                <div
                  key={idx}
                  onClick={() => handleSelectOption(currentQ.id, option)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex items-center ${
                    isSelected ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-orange-200 hover:bg-gray-50'
                  }`}
                >
                  <div className={`w-6 h-6 rounded-full border-2 mr-4 flex items-center justify-center ${
                    isSelected ? 'border-orange-500 bg-orange-500 text-white' : 'border-gray-300'
                  }`}>
                    {isSelected && <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                  </div>
                  <span className={`text-lg ${isSelected ? 'text-orange-900 font-medium' : 'text-gray-700'}`}>{option}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex justify-between">
            <button
              onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            {currentIndex === questions.length - 1 ? (
              <button
                onClick={handleSubmitChallenge}
                disabled={submitting}
                className="px-8 py-2 bg-orange-500 text-white rounded-lg font-bold hover:bg-orange-600 shadow-md disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Challenge'}
              </button>
            ) : (
              <button
                onClick={() => setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1))}
                className="px-6 py-2 bg-orange-100 text-orange-700 rounded-lg font-medium hover:bg-orange-200 transition"
              >
                Next
              </button>
            )}
          </div>
        </div>

        {toast.show && (
          <ToastNotification message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, show: false })} />
        )}
      </div>
    );
  }

  // Dashboard view
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="bg-gradient-to-r from-yellow-500 via-orange-500 to-red-500 rounded-2xl p-8 text-white shadow-lg flex flex-col md:flex-row items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2 flex items-center">
            <span className="text-4xl mr-3">⚡</span> Learning Challenges
          </h1>
          <p className="text-orange-100 max-w-xl">
            Complete daily and weekly problems to review core math concepts and earn points.
          </p>
        </div>
        <div className="mt-6 md:mt-0 text-center bg-white bg-opacity-20 backdrop-blur-md rounded-xl p-4 min-w-[150px]">
          <p className="text-sm font-semibold uppercase tracking-wider opacity-80">Total Earned Points</p>
          <p className="text-4xl font-bold">{userData?.rewardPoints || 0}</p>
        </div>
      </div>

      <h2 className="text-2xl font-bold text-gray-800">Available Challenges</h2>

      {challenges.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <div className="text-5xl mb-4">🌙</div>
          <h3 className="text-xl font-bold text-gray-800 mb-2">No Challenges Active</h3>
          <p className="text-gray-650">Please check back later for new academic challenges.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {challenges.map(challenge => {
            const attempted = hasAttempted(challenge.id);
            return (
              <div key={challenge.id} className={`bg-white rounded-xl shadow-sm border overflow-hidden transition-transform hover:-translate-y-1 ${attempted ? 'border-gray-200 opacity-75' : 'border-orange-200 ring-1 ring-orange-100'}`}>
                <div className={`p-4 border-b ${attempted ? 'bg-gray-50' : 'bg-orange-50'}`}>
                  <div className="flex justify-between items-start">
                    <h3 className="text-lg font-bold text-gray-900">{challenge.title}</h3>
                    {attempted && <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded font-bold">Completed</span>}
                  </div>
                </div>
                <div className="p-6">
                  <p className="text-gray-600 text-sm mb-6">{challenge.description}</p>
                  
                  <div className="flex justify-between text-sm text-gray-500 mb-6 font-medium">
                    <div className="flex items-center">
                      <span className="mr-1">⏱️</span>{' '}
                      {formatChallengeDurationLabel(challenge.questionIds?.length ?? 1)}
                      <span className="ml-1 text-gray-400">
                        ({challenge.questionIds?.length ?? 0} questions)
                      </span>
                    </div>
                    <div className="flex items-center"><span className="mr-1">🔥</span> {challenge.rewardPoints} pts</div>
                  </div>

                  <button
                    onClick={() => startChallenge(challenge)}
                    disabled={attempted}
                    className={`w-full py-3 rounded-lg font-bold transition-colors ${
                      attempted 
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                        : 'bg-orange-500 text-white hover:bg-orange-600 shadow-md hover:shadow-lg'
                    }`}
                  >
                    {attempted ? 'Completed' : 'Start Challenge'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      {toast.show && (
        <ToastNotification message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, show: false })} />
      )}
    </div>
  );
};

export default DailyChallenge;
