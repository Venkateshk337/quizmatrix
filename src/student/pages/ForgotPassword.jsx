import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Input from '../../components/shared/Input';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  
  const { resetPassword } = useAuth();
  const toast = useToast();

  const handleReset = async (e) => {
    e.preventDefault();
    
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      toast.error('Please enter your email address.');
      return;
    }
    
    // Email regex validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    
    setLoading(true);
    setSuccess(false);
    
    try {
      const result = await resetPassword(trimmedEmail);
      if (result.success) {
        setSuccess(true);
        toast.success('Password reset instructions have been sent to your email.');
        setEmail('');
      } else {
        // Map common Firebase password reset errors
        let friendlyError = result.error || 'Failed to send reset link';
        if (result.error?.includes('auth/user-not-found') || result.error?.includes('user-not-found')) {
          friendlyError = 'No account exists with this email address.';
        } else if (result.error?.includes('auth/invalid-email') || result.error?.includes('invalid-email')) {
          friendlyError = 'Please enter a valid email address.';
        } else if (result.error?.includes('network') || result.error?.includes('connection')) {
          friendlyError = 'Connection issue detected. Please try again.';
        }
        toast.error(friendlyError);
      }
    } catch (error) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300 relative">
      <div className="relative mb-8 sm:absolute sm:top-8 sm:left-8 text-center sm:text-left shrink-0">
        <Link to="/" className="text-xl font-black bg-gradient-to-r from-indigo-600 to-purple-650 bg-clip-text text-transparent">
          🎓 QuizMatrix
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <h2 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">
          Reset Password
        </h2>
        <p className="mt-2 text-sm font-medium text-gray-500 dark:text-gray-400">
          Enter your registered email address to receive secure recovery instructions.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="p-8 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-xl shadow-indigo-50/10">
          {success ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-4"
            >
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-55/10 dark:bg-green-950/20 text-green-600">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Email Sent Successfully</h3>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 leading-relaxed">
                Password reset instructions have been sent to your email.
              </p>
              <div className="pt-2">
                <Link to="/login" className="w-full block">
                  <Button variant="primary" fullWidth icon={<ArrowLeft className="w-4 h-4" />}>
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            </motion.div>
          ) : (
            <form className="space-y-6" onSubmit={handleReset}>
              <Input
                label="Email Address"
                id="email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4 text-gray-400" />}
              />

              <Button
                type="submit"
                variant="gradient"
                fullWidth
                isLoading={loading}
              >
                Send Reset Link
              </Button>
            </form>
          )}

          {!success && (
            <div className="mt-6 border-t border-gray-100 dark:border-gray-800/60 pt-6">
              <Link
                to="/login"
                className="w-full flex justify-center items-center gap-1.5 text-sm font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-350 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default ForgotPassword;
