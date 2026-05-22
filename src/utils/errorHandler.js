export function handleError(err, toast, userMessage) {
  try {
    if (toast && userMessage) {
      toast.error(userMessage);
    } else if (toast) {
      toast.error('Something went wrong. Please try again.');
    }
  } catch (e) {
    // ignore toast failures
  }

  // Still log for diagnostics (rely on console filtering in production)
  if (err && typeof console !== 'undefined' && console.error) {
    console.error(err);
  }
}
