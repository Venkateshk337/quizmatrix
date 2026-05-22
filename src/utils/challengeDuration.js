/** Challenge timing: 1 question = 1 minute (60 seconds). */

export const SECONDS_PER_QUESTION = 60;

export const getChallengeDurationSeconds = (questionCount) => {
  const count = Math.max(1, Number(questionCount) || 0);
  return count * SECONDS_PER_QUESTION;
};

export const getChallengeDurationMinutes = (questionCount) => {
  return Math.max(1, Number(questionCount) || 0);
};

/** Resolve timer length from stored challenge + loaded question count. */
export const resolveChallengeTimeSeconds = (challenge, loadedQuestionCount) => {
  const count = Math.max(
    1,
    loadedQuestionCount ??
      challenge?.questionIds?.length ??
      challenge?.questionCount ??
      0
  );

  const stored = Number(challenge?.duration);
  const expected = getChallengeDurationSeconds(count);

  // New format: duration in seconds matches 1 min per question
  if (stored >= count * SECONDS_PER_QUESTION && stored <= count * SECONDS_PER_QUESTION * 2) {
    return stored;
  }

  // Legacy: small values were sometimes saved as minutes
  if (stored > 0 && stored < 120 && stored === count) {
    return stored * SECONDS_PER_QUESTION;
  }

  return expected;
};

export const formatChallengeDurationLabel = (questionCountOrSeconds, { asSeconds = false } = {}) => {
  const minutes = asSeconds
    ? Math.max(1, Math.round((questionCountOrSeconds || 60) / SECONDS_PER_QUESTION))
    : getChallengeDurationMinutes(questionCountOrSeconds);
  return `${minutes} min${minutes === 1 ? '' : 's'}`;
};
