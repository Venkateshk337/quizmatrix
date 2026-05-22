import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import {
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    Clock,
    Flag,
    HelpCircle,
    Play,
    Sparkles,
    Target
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import Modal from '../../components/shared/Modal';
import Skeleton from '../../components/shared/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { db } from '../../firebase/config';
import { logActivity } from '../../utils/auditLogger';
import { getQuestionPool, getQuestionsByIds, pickRandomFromPool } from '../../services/questionPoolService';
import { orderQuestionsByIds } from '../../utils/questionShuffle';
import { submitTestResult } from '../services/resultService';
import { hasSubjectAccess } from '../../utils/authHelpers';
import { getUserSubscriptions } from '../services/studentService';

const TestPage = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { currentUser, userData } = useAuth();
  const toast = useToast();

  const [test, setTest] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showNavModal, setShowNavModal] = useState(false);

  // Exam States
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { questionId: "Option A" }
  const [markedQuestions, setMarkedQuestions] = useState({}); // { questionId: true }
  const [timeLeft, setTimeLeft] = useState(0); // in seconds
  const [isTestStarted, setIsTestStarted] = useState(false);
  const [timeTaken, setTimeTaken] = useState(0);
  const [windowBlurCount, setWindowBlurCount] = useState(0);

  const handleStartTest = async () => {
    setIsTestStarted(true);
    
    // Save starting timestamp to prevent cheat resets on reload
    const savedProgress = localStorage.getItem(`testProgress_${testId}`);
    let start = Date.now();
    let answers = {};
    let marked = {};
    if (savedProgress) {
      try {
        const parsed = JSON.parse(savedProgress);
        start = parsed.startTime || Date.now();
        answers = parsed.selectedAnswers || {};
        marked = parsed.markedQuestions || {};
      } catch (e) {}
    }
    
    localStorage.setItem(`testProgress_${testId}`, JSON.stringify({
      startTime: start,
      selectedAnswers: answers,
      markedQuestions: marked,
      timeLeft: timeLeft
    }));

    if (test) {
      await logActivity('Test Started', { testId: test.id, testName: test.testName });
    }
  };

  // Window Focus / Blur Tab Switching Security monitoring
  useEffect(() => {
    if (!isTestStarted || submitting) return;

    const handleFocusLoss = () => {
      setWindowBlurCount(prev => {
        const nextCount = prev + 1;
        setTimeout(() => {
          toast.warning(
            `Focus alert: Please stay on the active assessment window to maintain testing integrity. (Violation ${nextCount})`
          );
        }, 0);
        return nextCount;
      });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleFocusLoss();
      }
    };

    window.addEventListener('blur', handleFocusLoss);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('blur', handleFocusLoss);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isTestStarted, submitting]);

  // Fetch test details & question banks
  useEffect(() => {
    const loadTest = async () => {
      try {
        setLoading(true);
        const testRef = doc(db, 'tests', testId);
        const testSnap = await getDoc(testRef);
        
        if (!testSnap.exists()) {
          toast.error('Test not found');
          return;
        }

        const testData = testSnap.data();

        // Subject access check and free sample verification
        const subjectRef = doc(db, 'subjects', testData.subject);
        const subjectSnap = await getDoc(subjectRef);
        const subjectData = subjectSnap.exists() ? subjectSnap.data() : null;

         const isSubjectFree = subjectData?.isFree === true;
         const subs = await getUserSubscriptions(currentUser?.uid);
         const subjectAccess = hasSubjectAccess(userData, subs, testData.subject, isSubjectFree);

         if (!subjectAccess) {
           const testsQuery = query(
             collection(db, 'tests'),
             where('subject', '==', testData.subject)
           );
           const testsSnap = await getDocs(testsQuery);
           const testsList = testsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
           
           // Sort by creation date
           testsList.sort((a, b) => {
             const aTime = a.createdAt?.seconds || 0;
             const bTime = b.createdAt?.seconds || 0;
             return bTime - aTime;
           });
 
           const hasExplicitSample = testsList.some(t => t.isSample === true || t.testName?.toLowerCase().includes('sample'));
           const isSampleTest = testData.isSample === true || testData.testName?.toLowerCase().includes('sample') || (!hasExplicitSample && testId === testsList[0]?.id);
 
           if (!isSampleTest) {
             toast.error('This mock paper requires full subject access. Unlock full access to continue.');
             navigate(`/student/dashboard?unlock=${testData.subject}`);
             return;
           }
 
           // Verify that they have NOT already attempted any trial test for this subject
           if (currentUser) {
             const resultsQuery = query(
               collection(db, 'results'),
               where('userId', '==', currentUser.uid),
               where('subjectId', '==', testData.subject)
             );
             const resultsSnap = await getDocs(resultsQuery);
             if (!resultsSnap.empty) {
               toast.error('You have already taken your free trial for this subject. Unlock full access to attempt more papers!');
               navigate(`/student/dashboard?unlock=${testData.subject}`);
               return;
             }
           }
         }

        setTest({ id: testSnap.id, ...testData });
        
        // Restore progress from localStorage
        const savedProgress = localStorage.getItem(`testProgress_${testId}`);
        let initialTimeLeft = testData.duration * 60;
        
        if (savedProgress) {
          try {
            const parsed = JSON.parse(savedProgress);
            setSelectedAnswers(parsed.selectedAnswers || {});
            setMarkedQuestions(parsed.markedQuestions || {});
            
            if (parsed.startTime) {
              const elapsed = Math.floor((Date.now() - parsed.startTime) / 1000);
              initialTimeLeft = Math.max(0, (testData.duration * 60) - elapsed);
            } else {
              initialTimeLeft = parsed.timeLeft !== undefined ? parsed.timeLeft : (testData.duration * 60);
            }
            setTimeLeft(initialTimeLeft);
            toast.info('Test progress restored successfully.');
          } catch (e) {
            setTimeLeft(testData.duration * 60);
          }
        } else {
          setTimeLeft(testData.duration * 60);
        }

        const qIds = testData.questionIds || [];
        let finalQuestions = [];
        if (qIds.length > 0) {
          finalQuestions = await getQuestionsByIds(testData.subject, qIds);
          finalQuestions = orderQuestionsByIds(finalQuestions, qIds);
        } else {
          const pool = await getQuestionPool(testData.subject);
          const diff = testData.difficulty || 'medium';
          const diffKey = diff === 'mixed' ? 'mix' : diff;
          const { pickRandomFromPool } = await import('../../services/questionPoolService');
          const seed = testData.questionOrderSeed || `${testId}_${testData.subject}`;
          finalQuestions = pickRandomFromPool(
            pool,
            diffKey,
            testData.totalQuestions || 30,
            seed
          ) || [];
        }
        setQuestions(finalQuestions);

      } catch (error) {
        console.error("Error loading test:", error);
        toast.error('Failed to load mock assessment');
      } finally {
        setLoading(false);
      }
    };

    if (testId && currentUser) {
      loadTest();
    }
  }, [testId, userData, currentUser]);

  // Timer callbacks
  const handleTimeUp = useCallback(() => {
    if (!submitting) {
      toast.info('Time limit reached! Submitting your work.');
      handleSubmitTest();
    }
  }, [submitting, questions, selectedAnswers]);

  useEffect(() => {
    let timer;
    if (isTestStarted && timeLeft > 0 && !submitting) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev === 301) toast.warning('⚠️ 5 minutes remaining!');
          if (prev === 61) toast.error('⚠️ 1 minute remaining! Finalize your answers.');
          return prev - 1;
        });
        setTimeTaken(prev => prev + 1);
      }, 1000);
    } else if (isTestStarted && timeLeft === 0 && !submitting) {
      handleTimeUp();
    }

    return () => clearInterval(timer);
  }, [isTestStarted, timeLeft, submitting, handleTimeUp, toast]);

  // Auto-save progress to localStorage with secure start timestamp
  useEffect(() => {
    if (isTestStarted && !submitting) {
      const current = localStorage.getItem(`testProgress_${testId}`);
      let start = Date.now();
      if (current) {
        try {
          const parsed = JSON.parse(current);
          start = parsed.startTime || Date.now();
        } catch(e) {}
      }
      localStorage.setItem(`testProgress_${testId}`, JSON.stringify({
        startTime: start,
        selectedAnswers,
        markedQuestions,
        timeLeft
      }));
    }
  }, [selectedAnswers, markedQuestions, timeLeft, isTestStarted, submitting, testId]);

  // Alert on browser page exit / reload
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isTestStarted && !submitting) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isTestStarted, submitting]);

  // Keyboard Shortcuts for secure testing accessibility
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if test has not started, is submitting, or modal is active
      if (!isTestStarted || submitting || showConfirmModal) return;

      const activeElement = document.activeElement;
      // Do not trigger hotkeys if user is focusing an input (e.g. search bars)
      if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
        return;
      }

      const key = e.key;

      // 1. Prev / Next Question (Arrow keys)
      if (key === 'ArrowLeft') {
        setCurrentIndex(prev => Math.max(0, prev - 1));
      } else if (key === 'ArrowRight') {
        setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1));
      }

      // 2. Options selector (keys '1' - '4')
      if (['1', '2', '3', '4'].includes(key)) {
        const optionIdx = parseInt(key, 10) - 1;
        const currentQ = questions[currentIndex];
        if (currentQ && currentQ.options && optionIdx < currentQ.options.length) {
          handleSelectOption(currentQ.id, currentQ.options[optionIdx]);
        }
      }

      // 3. Clear Choice (key 'C' or 'c')
      if (key.toLowerCase() === 'c') {
        const currentQ = questions[currentIndex];
        if (currentQ) {
          handleClearOption(currentQ.id);
        }
      }

      // 4. Mark / Flag Question (key 'F' or 'f')
      if (key.toLowerCase() === 'f') {
        const currentQ = questions[currentIndex];
        if (currentQ) {
          toggleMarkQuestion(currentQ.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTestStarted, submitting, showConfirmModal, currentIndex, questions]);


  const handleSelectOption = (questionId, option) => {
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: option
    }));
  };

  const handleClearOption = (questionId) => {
    setSelectedAnswers(prev => {
      const newAnswers = { ...prev };
      delete newAnswers[questionId];
      return newAnswers;
    });
  };

  const toggleMarkQuestion = (questionId) => {
    setMarkedQuestions(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  const handleSubmitTest = async () => {
    setShowConfirmModal(false);
    if (submitting) return;
    setSubmitting(true);

    let score = 0;
    let correctAnswersCount = 0;
    let wrongAnswersCount = 0;
    let skippedAnswersCount = 0;

    const topicStats = {};

    questions.forEach(q => {
      const selected = selectedAnswers[q.id];
      const topic = q.topic || 'General';
      if (!topicStats[topic]) {
        topicStats[topic] = { total: 0, correct: 0 };
      }
      topicStats[topic].total += 1;

      if (!selected) {
        skippedAnswersCount++;
      } else if (selected === q.answer) {
        correctAnswersCount++;
        score += (q.marks || 1);
        topicStats[topic].correct += 1;
      } else {
        wrongAnswersCount++;
      }
    });

    const topicAccuracy = {};
    Object.keys(topicStats).forEach(topic => {
      topicAccuracy[topic] = (topicStats[topic].correct / topicStats[topic].total) * 100;
    });

    const totalQuestions = questions.length;
    const accuracy = totalQuestions > 0 ? ((correctAnswersCount / (totalQuestions - skippedAnswersCount || 1)) * 100).toFixed(2) : 0;

    const scoreData = {
      score,
      correctAnswers: correctAnswersCount,
      wrongAnswers: wrongAnswersCount,
      skippedAnswers: skippedAnswersCount,
      accuracy: Number(accuracy),
      timeTaken,
      totalQuestions,
      totalMarks: test.totalMarks || score,
      selectedAnswers: selectedAnswers,
      difficulty: test.difficulty || 'medium',
      questionIds: test.questionIds || questions.map(q => q.id),
      isCustomTest: !!test.isCustomTest,
      isDemo: test?.isDemo === true,
      isSample: test?.isSample === true,
      topicAccuracy
    };

    try {
      // Clear auto-save data
      localStorage.removeItem(`testProgress_${testId}`);
      const isDemoTest = test?.isDemo === true;
      const isAdminSample = test?.isSample === true && !test?.isPersonalTrial && !test?.generatedByUid;

      if (isAdminSample) {
        toast.success('Practice demo completed!');
        navigate(`/student/result/demo`, {
          replace: true,
          state: {
            resultData: { ...scoreData, id: 'demo', testId: test.id, subjectId: test.subject },
            testData: test,
            questions
          }
        });
        return;
      }

      const resultId = await submitTestResult(
        currentUser.uid,
        test.id,
        test.subject,
        scoreData
      );

      await logActivity('Test Submitted', {
        testId: test.id,
        testName: test.testName,
        score: scoreData.score,
        accuracy: scoreData.accuracy
      });

      toast.success('Assessment submitted successfully!');
      navigate(`/student/result/${resultId}`, { replace: true });
    } catch (error) {
      console.error("Error submitting test:", error);
      toast.error('Failed to submit test. Retrying...');
      setSubmitting(false);
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pt-12">
        <Skeleton variant="rect" height="h-28" />
        <Skeleton variant="line" height="h-6" width="w-48" />
        <Skeleton variant="rect" height="h-60" />
      </div>
    );
  }
  
  if (!test) {
    return (
      <div className="text-center py-12">
        <Card className="p-8 max-w-sm mx-auto space-y-4">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Test Not Found</h2>
          <Button onClick={() => navigate('/student/dashboard')} variant="primary" fullWidth>
            Return to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  // Pre-test Instruction Panel
  if (!isTestStarted) {
    return (
      <div className="max-w-2xl mx-auto mt-6">
        <Card className="overflow-hidden border border-gray-150 dark:border-gray-900/40 bg-white dark:bg-gray-900 shadow-2xl">
          <div className="bg-gradient-to-r from-indigo-650 to-purple-650 p-8 text-white text-center space-y-2">
            <h1 className="text-3xl font-black tracking-tight">{test.testName}</h1>
            <p className="text-indigo-100 font-semibold text-sm">Please review these instructions carefully before starting the assessment.</p>
          </div>
          
          <div className="p-8 space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Duration', val: `${test.duration} mins`, icon: <Clock className="w-4.5 h-4.5 text-indigo-600" /> },
                { label: 'Questions', val: test.totalQuestions, icon: <HelpCircle className="w-4.5 h-4.5 text-emerald-500" /> },
                { label: 'Total Marks', val: test.totalMarks, icon: <Target className="w-4.5 h-4.5 text-purple-500" /> },
                { label: 'Difficulty', val: test.difficulty, icon: <AlertCircle className="w-4.5 h-4.5 text-amber-500" /> }
              ].map((stat, i) => (
                <div key={i} className="bg-gray-50 dark:bg-gray-800/45 p-4 rounded-2xl border border-gray-100 dark:border-gray-800/30 text-center flex flex-col items-center gap-1.5">
                  <div className="p-2 bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-100/40">
                    {stat.icon}
                  </div>
                  <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">{stat.label}</span>
                  <span className="text-base font-black text-gray-900 dark:text-white capitalize">{stat.val}</span>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <h3 className="font-black text-gray-950 dark:text-white text-base">Key Guidelines:</h3>
              <ul className="space-y-3 text-sm text-gray-600 dark:text-gray-400 font-semibold">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-650">•</span>
                  Do not close or reload this window. Doing so will invalidate your attempt.
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-650">•</span>
                  The test will be submitted automatically when the timer reaches zero.
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-650">•</span>
                  Use the flag icon to mark questions for review before final submission.
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-650">•</span>
                  Ensure all answers are selected in the question palette grid.
                </li>
              </ul>
            </div>

            <Button
              onClick={handleStartTest}
              variant="gradient"
              fullWidth
              size="lg"
              icon={<Play className="w-4.5 h-4.5 fill-current" />}
            >
              Begin Assessment
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Active Exam Panel
  if (isTestStarted && questions.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <Card className="p-8 text-center border border-gray-200 dark:border-gray-800">
          <p className="text-base font-bold text-gray-900 dark:text-white">Unable to load questions for this assessment.</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Please refresh the page or return to the dashboard and try again.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={() => window.location.reload()} variant="outline">Reload</Button>
            <Button onClick={() => navigate('/student/dashboard')} variant="primary">Back to Dashboard</Button>
          </div>
        </Card>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(selectedAnswers).length;

  return (
    <div className="max-w-7xl mx-auto min-h-[75vh] px-4 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col bg-white dark:bg-gray-900 rounded-3xl border border-gray-150 dark:border-gray-900/40 overflow-hidden shadow-xl shadow-indigo-50/10 dark:shadow-none">
          {/* Test Header */}
          <div className="bg-gray-50 dark:bg-gray-800/40 px-6 py-4 border-b border-gray-150 dark:border-gray-900/40 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div className="min-w-0">
              <h2 className="font-black text-gray-950 dark:text-white truncate text-base">{test.testName}</h2>
              <div className="text-xs font-bold text-gray-500 mt-1">
                Answered: <span className="text-green-600 dark:text-green-400 font-bold">{answeredCount}</span> | Not Answered: <span className="text-amber-600 dark:text-amber-500 font-bold">{questions.length - answeredCount}</span>
              </div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
              {windowBlurCount > 0 && (
                <div className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-900/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 animate-pulse shrink-0">
                  ⚠️ Screen Exits: {windowBlurCount}
                </div>
              )}
              <div className={`px-4.5 py-2.5 rounded-xl font-bold font-mono text-lg flex items-center gap-2 border ${
                timeLeft < 60 
                  ? 'bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 border-red-100 dark:border-red-950/30 animate-pulse' 
                  : 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 border-indigo-100/40 dark:border-indigo-900/30'
              }`}>
                <Clock className="w-5 h-5 shrink-0" />
                {formatTime(timeLeft)}
              </div>
              <Button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                disabled={submitting}
                variant="gradient"
              >
                Submit
              </Button>
            </div>
          </div>

          {/* Question Area */}
          <div className="flex-1 p-6 md:p-8 lg:p-10 overflow-y-auto min-w-0">
            <div className="flex flex-col gap-4 lg:gap-6 max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-3 py-1 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-600 dark:text-gray-400 border border-gray-150 dark:border-gray-800/40 rounded-xl">
                    Marks: {currentQuestion?.marks || 1}
                  </span>
                  <button
                    onClick={() => toggleMarkQuestion(currentQuestion?.id)}
                    className={`p-2 rounded-xl border transition-all ${
                      markedQuestions[currentQuestion?.id]
                        ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-205 text-amber-600 dark:text-amber-400'
                        : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-850 hover:bg-gray-50 text-gray-400'
                    }`}
                    title="Mark for Review"
                  >
                    <Flag className={`w-4 h-4 ${markedQuestions[currentQuestion?.id] ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              <section className="space-y-6">
                <h3 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white leading-relaxed tracking-tight">
                  {currentQuestion?.question}
                </h3>

                <div className="space-y-4">
                  {currentQuestion?.options.map((option, idx) => {
                    const isSelected = selectedAnswers[currentQuestion.id] === option;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleSelectOption(currentQuestion.id, option)}
                        className={`p-4.5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-4 ${
                          isSelected 
                            ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/20 text-indigo-900 dark:text-indigo-300' 
                            : 'border-gray-200 dark:border-gray-800 hover:border-indigo-305 dark:hover:border-indigo-900/40 hover:bg-gray-50 dark:hover:bg-gray-850 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        <div className={`w-5.5 h-5.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-indigo-650 bg-indigo-600 text-white' : 'border-gray-300 dark:border-gray-700'
                        }`}>
                          {isSelected && (
                            <span className="w-2.5 h-2.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="text-sm font-semibold leading-relaxed break-words">
                          {option}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {selectedAnswers[currentQuestion?.id] && (
                  <div className="flex justify-end">
                    <button 
                      onClick={() => handleClearOption(currentQuestion.id)}
                      className="text-xs font-bold text-red-500 hover:text-red-650 transition-colors uppercase tracking-wider"
                    >
                      Clear Answer Choice
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Navigation Footer */}
          <div className="px-6 py-4.5 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-150 dark:border-gray-900/40 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 md:sticky md:bottom-0 md:z-20">
            <Button
              onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              variant="outline"
              icon={<ChevronLeft className="w-4.5 h-4.5" />}
              className="w-full sm:w-auto"
            >
              Previous
            </Button>
            {currentIndex === questions.length - 1 ? (
              <Button
                onClick={() => setShowConfirmModal(true)}
                disabled={submitting}
                variant="gradient"
                icon={<Sparkles className="w-4.5 h-4.5" />}
                className="w-full sm:w-auto"
              >
                Submit Assessment
              </Button>
            ) : (
              <Button
                onClick={() => setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1))}
                variant="primary"
                icon={<ChevronRight className="w-4.5 h-4.5" />}
                className="w-full sm:w-auto flex-row-reverse"
              >
                Next
              </Button>
            )}
          </div>
        </div>

        {/* Question Navigation Panel (desktop) */}
        <aside className="hidden lg:block border-l border-gray-150 dark:border-gray-900/40 bg-gray-50 dark:bg-gray-900/30 rounded-3xl overflow-hidden">
          <div className="p-4">
            <h4 className="text-sm font-black text-gray-700 dark:text-gray-200">Question Palette</h4>
            <p className="text-xxs text-gray-500 dark:text-gray-400 mt-1">Tap any number to jump. Flagged and unanswered states shown.</p>

            <div className="mt-4 grid grid-cols-6 gap-2">
              {questions.map((q, idx) => {
                const qid = q.id;
                const isCurrent = currentIndex === idx;
                const isAnswered = !!selectedAnswers[qid];
                const isMarked = !!markedQuestions[qid];
                return (
                  <button
                    key={qid}
                    onClick={() => setCurrentIndex(idx)}
                    title={`Go to Question ${idx + 1}`}
                    className={`w-full h-10 rounded-lg text-xs font-bold flex items-center justify-center transition-all ${
                      isCurrent ? 'bg-indigo-600 text-white border-indigo-700' : isAnswered ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : isMarked ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-white text-gray-700 border border-gray-150 dark:bg-gray-900 dark:text-gray-300'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-3 h-3 bg-emerald-100 rounded-sm border border-emerald-200" />
                <span className="text-gray-600 dark:text-gray-400">Answered</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-3 h-3 bg-amber-100 rounded-sm border border-amber-200" />
                <span className="text-gray-600 dark:text-gray-400">Marked</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-3 h-3 bg-white rounded-sm border border-gray-200" />
                <span className="text-gray-600 dark:text-gray-400">Unanswered</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile: Question Palette Modal Trigger & Modal */}
      <div>
        <button
          onClick={() => setShowNavModal(true)}
          className="md:hidden fixed right-4 bottom-24 z-50 bg-indigo-600 text-white p-3 rounded-full shadow-lg"
          title="Open question palette"
        >
          ☰
        </button>

        <Modal isOpen={showNavModal} onClose={() => setShowNavModal(false)} title="Question Palette" size="sm">
          <div className="grid grid-cols-6 gap-2">
            {questions.map((q, idx) => {
              const qid = q.id;
              const isCurrent = currentIndex === idx;
              const isAnswered = !!selectedAnswers[qid];
              const isMarked = !!markedQuestions[qid];
              return (
                <button
                  key={qid}
                  onClick={() => { setCurrentIndex(idx); setShowNavModal(false); }}
                  className={`w-full h-10 rounded-lg text-xs font-bold flex items-center justify-center transition-all ${
                    isCurrent ? 'bg-indigo-600 text-white' : isAnswered ? 'bg-emerald-50 text-emerald-800' : isMarked ? 'bg-amber-50 text-amber-800' : 'bg-white text-gray-700 border border-gray-150 dark:bg-gray-900 dark:text-gray-300'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </Modal>
      </div>

      {/* Confirmation Submit Modal */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Submit Assessment"
        size="md"
      >
        <div className="space-y-6 py-2">
          <div className="flex items-center justify-center p-3 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 rounded-2xl w-14 h-14 mx-auto border border-amber-100 dark:border-amber-900/30">
            <AlertCircle className="w-8 h-8" />
          </div>
          
          <div className="text-center space-y-2">
            <h4 className="text-lg font-black text-gray-950 dark:text-white">Are you absolutely sure?</h4>
            <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 leading-relaxed">
              You have answered <span className="text-green-600 dark:text-green-500 font-bold">{answeredCount} out of {questions.length}</span> questions.
            </p>
            
            {(() => {
              const unansweredIndices = [];
              questions.forEach((q, idx) => {
                if (!selectedAnswers[q.id]) {
                  unansweredIndices.push(idx);
                }
              });

              if (unansweredIndices.length > 0) {
                return (
                  <div className="mt-4 p-4 bg-amber-50/75 dark:bg-amber-950/20 border border-amber-200/50 rounded-2xl space-y-3">
                    <p className="text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wide text-center">
                      Unanswered questions remain. Jump directly to any unanswered question below to review it:
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {unansweredIndices.map(idx => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setCurrentIndex(idx);
                            setShowConfirmModal(false);
                          }}
                          className="px-3.5 py-1.5 bg-white hover:bg-amber-100 border border-amber-200 text-amber-700 dark:bg-gray-900 dark:hover:bg-gray-800 dark:border-gray-700 dark:text-amber-400 text-xs font-black rounded-xl transition-all shadow-sm flex items-center gap-1.5"
                          title={`Go to Question ${idx + 1}`}
                        >
                          Question {idx + 1} 🔍
                        </button>
                      ))}
                    </div>
                  </div>
                );
              } else {
                return (
                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-450 mt-2 block">
                    Excellent. You have provided answers to all questions.
                  </p>
                );
              }
            })()}

            <p className="text-xxs font-semibold text-gray-400 dark:text-gray-500 pt-2 block">
              Once submitted, you will not be able to change your responses.
            </p>
          </div>

          <div className="flex gap-4">
            <Button
              onClick={() => setShowConfirmModal(false)}
              variant="outline"
              fullWidth
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitTest}
              isLoading={submitting}
              variant="gradient"
              fullWidth
            >
              Confirm Submit
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default TestPage;
