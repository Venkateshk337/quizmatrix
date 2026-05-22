// Admin Login Page
// Provides secure admin authentication using Firebase
import { sendPasswordResetEmail } from 'firebase/auth';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { auth } from '../../firebase/config';
import { useTheme } from '../../context/ThemeContext';
import { adminAlertError, adminAlertSuccess, adminBtnPrimary, adminInput, adminLabel } from '../styles/adminClasses';

const AdminLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [error, setError] = useState('');
  
  const { currentUser, isAdmin, loading: authLoading, login, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  // Redirect to dashboard if already logged in as admin
  useEffect(() => {
    if (currentUser && isAdmin && !authLoading) {
      navigate('/admin/dashboard');
    }
  }, [currentUser, isAdmin, authLoading, navigate]);

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validate inputs
    if (!email || !password) {
      setError('Please fill in all fields');
      setLoading(false);
      return;
    }

    try {
      const result = await login(email, password);
      if (result.success) {
        if (result.isAdmin) {
          // Redirect to dashboard on successful login
          navigate('/admin/dashboard');
        } else {
          setError('You do not have administrator permissions.');
          await logout();
        }
      } else {
        // Format Firebase authentication errors for better user experience
        let friendlyError = result.error;
        if (result.error.includes('auth/invalid-credential')) {
          friendlyError =
            'Invalid email or password. Use your current password (e.g. Peddu@123) or click Reset password below.';
        } else if (result.error.includes('auth/user-not-found')) {
          friendlyError = 'No admin account found with this email.';
        } else if (result.error.includes('auth/wrong-password')) {
          friendlyError = 'Incorrect password. Please try again.';
        }
        setError(friendlyError);
      }
    } catch (err) {
      setError('Failed to login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      setError('Enter your admin email first, then click Reset password.');
      return;
    }
    setResetLoading(true);
    setResetMessage('');
    setError('');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetMessage(`Password reset email sent to ${email.trim()}. Check your inbox (and spam).`);
    } catch (err) {
      setError(err.message || 'Could not send reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-950 dark:to-gray-900 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full min-w-0">
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-white/60 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-700"
            aria-label="Toggle theme"
          >
            {isDark ? '☀️' : '🌙'}
          </button>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8">
          <div className="text-center mb-6 sm:mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-indigo-600 rounded-full mb-4">
              <svg
                className="w-8 h-8 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Admin Login</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2 text-sm sm:text-base">Maths Test Platform</p>
          </div>

          {error && (
            <div className={`${adminAlertError} mb-4 sm:mb-6`}>
              <p>{error}</p>
            </div>
          )}
          {resetMessage && (
            <div className={`${adminAlertSuccess} mb-4 sm:mb-6`}>
              <p>{resetMessage}</p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
            <div>
              <label htmlFor="email" className={adminLabel}>Email Address</label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={adminInput}
                placeholder="admin@example.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className={adminLabel}>Password</label>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={adminInput}
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`${adminBtnPrimary} w-full py-3`}
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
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
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={handleResetPassword}
              disabled={resetLoading}
              className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 disabled:opacity-50"
            >
              {resetLoading ? 'Sending reset email...' : 'Forgot password? Reset via email'}
            </button>
          </div>

          <div className="mt-6 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg text-xs text-gray-600 dark:text-gray-400 space-y-1 border border-gray-100 dark:border-gray-700">
            <p className="font-bold text-gray-700 dark:text-gray-200">First-time admin setup</p>
            <p>URL: <span className="font-mono">/admin/login</span> (not /login)</p>
            <p>Email: <span className="font-mono">peddu2004@gmail.com</span></p>
            <p>Password: your Firebase password (e.g. <span className="font-mono">Peddu@123</span>)</p>
            <p>After reset, set Firestore <span className="font-mono">users → your UID → role = admin</span></p>
          </div>

          {/* Footer */}
          <div className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
            <p>Secure admin access only</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
