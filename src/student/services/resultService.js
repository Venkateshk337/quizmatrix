import { auth } from '../../firebase/config';
import { callCloudFunction } from '../../services/apiClient';
import { invalidateUserAnalyticsCache } from '../../services/userAnalyticsService';
import { invalidateCache } from '../../utils/cache';

export const submitTestResult = async (userId, testId, subjectId, scoreData) => {
  if (!userId || !testId) throw new Error('Invalid parameters');

  const {
    score,
    correctAnswers,
    wrongAnswers,
    skippedAnswers,
    accuracy,
    timeTaken,
    totalQuestions,
    totalMarks
  } = scoreData;

  const resultId = 'RES_' + Date.now();

  const finalResultData = {
    id: resultId,
    userId,
    testId,
    subjectId,
    score,
    correctAnswers,
    wrongAnswers,
    skippedAnswers,
    accuracy,
    timeTaken,
    totalQuestions,
    totalMarks,
    difficulty: scoreData.difficulty || 'medium',
    questionIds: scoreData.questionIds || [],
    selectedAnswers: scoreData.selectedAnswers || {},
    isCustomTest: scoreData.isCustomTest || false,
    isDemo: scoreData.isDemo || false,
    isSample: scoreData.isSample || false,
    submittedAt: new Date().toISOString()
  };
  localStorage.setItem(`latest_result_${resultId}`, JSON.stringify(finalResultData));

  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Not authenticated');

  const token = await currentUser.getIdToken();
  const response = await callCloudFunction('submitTestResult', {
    testId,
    subjectId,
    scoreData: {
      score,
      correctAnswers,
      wrongAnswers,
      skippedAnswers,
      accuracy,
      timeTaken,
      totalQuestions,
      totalMarks,
      difficulty: scoreData.difficulty || 'medium',
      isDemo: scoreData.isDemo || false,
      isSample: scoreData.isSample || false,
      topicAccuracy: scoreData.topicAccuracy || {},
    },
  }, token);

  invalidateUserAnalyticsCache(userId);
  invalidateCache(`userProfile_${userId}`, 'session');

  return response.resultId || resultId;
};
