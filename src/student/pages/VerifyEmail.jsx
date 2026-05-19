import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { Mail, RefreshCw, LogOut, Send } from 'lucide-react';

const VerifyEmail = () => {
  const { currentUser, loading: authLoading, sendVerificationEmail, reloadUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  
  const [resending, setResending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // If user is already verified, redirect to dashboard. If not logged in, redirect to login.
  useEffect(() => {
    if (!authLoading) {
      if (!currentUser) {
        navigate('/login');
      } else if (currentUser.emailVerified) {
        navigate('/student/dashboard');
      }
    }
  }, [currentUser, authLoading, navigate]);

  // Handle countdown timer for resending
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    
    try {
      const result = await sendVerificationEmail();
      if (result.success) {
        toast.success('Verification email sent! Please check your inbox and spam folder.');
        setCooldown(60); // 60s cooldown to prevent API spamming
      } else {
        toast.error(result.error || 'Failed to resend verification email.');
      }
    } catch (err) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setResending(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const result = await reloadUser();
      if (result.success) {
        if (result.user?.emailVerified) {
          toast.success('Email verified successfully! Welcome to QuizMatrix.');
          navigate('/student/dashboard');
        } else {
          toast.info('Verification not yet detected. Please click the link sent to your email and try again.');
        }
      } else {
        toast.error(result.error || 'Failed to refresh status.');
      }
    } catch (err) {
      toast.error('Connection issue detected. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error('Failed to log out.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      {/* QuizMatrix Top Branding Link */}
      <div className="absolute top-8 left-8">
        <Link to="/" className="text-xl font-black bg-gradient-to-r from-indigo-600 to-purple-650 bg-clip-text text-transparent">
          🎓 QuizMatrix
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <h2 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">
          Verify Your Email
        </h2>
        <p className="mt-2 text-sm font-medium text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
          We have sent a verification email to your registered address. Please verify your account to continue.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="p-8 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-xl shadow-indigo-50/10">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center space-y-6"
          >
            {/* Elegant pulsed email icon */}
            <div className="relative">
              <div className="absolute inset-0 bg-indigo-100 dark:bg-indigo-950/40 rounded-full animate-ping opacity-75" />
              <div className="relative flex items-center justify-center p-5 bg-indigo-50 dark:bg-indigo-950 text-indigo-650 dark:text-indigo-400 rounded-full w-20 h-20 border border-indigo-100 dark:border-indigo-900/30">
                <Mail className="w-10 h-10" />
              </div>
            </div>

            {/* Display logged in email for confirmation */}
            {currentUser && (
              <div className="text-center p-3.5 bg-gray-50 dark:bg-gray-800/45 rounded-2xl border border-gray-100 dark:border-gray-850/50 w-full">
                <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">Registered Email</span>
                <span className="text-sm font-black text-gray-900 dark:text-white break-all">{currentUser.email}</span>
              </div>
            )}

            {/* Action buttons */}
            <div className="w-full space-y-3.5 pt-2">
              <Button
                onClick={handleRefresh}
                variant="gradient"
                fullWidth
                isLoading={refreshing}
                icon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />}
              >
                Refresh Verification Status
              </Button>

              <Button
                onClick={handleResend}
                variant="outline"
                fullWidth
                disabled={cooldown > 0}
                isLoading={resending}
                icon={<Send className="w-4 h-4" />}
              >
                {cooldown > 0 ? `Resend Email (${cooldown}s)` : 'Resend Email'}
              </Button>
            </div>

            {/* Logout/Back to Login option */}
            <div className="border-t border-gray-100 dark:border-gray-800/60 pt-4 w-full text-center">
              <button
                onClick={handleLogout}
                className="flex items-center justify-center gap-1.5 mx-auto text-sm font-bold text-gray-500 hover:text-red-500 dark:text-gray-400 dark:hover:text-red-400 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Back to Login
              </button>
            </div>
          </motion.div>
        </Card>
      </div>
    </div>
  );
};

export default VerifyEmail;
