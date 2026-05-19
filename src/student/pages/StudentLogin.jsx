import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Input from '../../components/shared/Input';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { Mail, Lock, ArrowRight, Eye, EyeOff, LogIn } from 'lucide-react';
import { logActivity } from '../../utils/auditLogger';

const StudentLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { currentUser, isAdmin, loading: authLoading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Redirect to correct page if already logged in
  useEffect(() => {
    if (currentUser && !authLoading) {
      if (isAdmin) {
        navigate('/admin/dashboard');
      } else if (!currentUser.emailVerified) {
        navigate('/verify-email');
      } else {
        navigate('/student/dashboard');
      }
    }
  }, [currentUser, isAdmin, authLoading, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      toast.error('Please enter both email and password.');
      return;
    }

    setLoading(true);
    
    const result = await login(trimmedEmail, password);
    
    if (result.success) {
      await logActivity('Student Login');
      if (result.isAdmin) {
        toast.success('Successfully logged in!');
        navigate('/admin/dashboard');
      } else if (!result.user.emailVerified) {
        toast.warning('Please verify your email before continuing.');
        navigate('/verify-email');
      } else {
        toast.success('Successfully logged in!');
        navigate('/student/dashboard');
      }
    } else {
      // Map Firebase login errors to professional, user-friendly copy
      let friendlyError = result.error || 'Failed to sign in';
      if (result.error?.includes('auth/invalid-credential') || 
          result.error?.includes('auth/user-not-found') || 
          result.error?.includes('auth/wrong-password') ||
          result.error?.includes('invalid-credential') ||
          result.error?.includes('user-not-found') || 
          result.error?.includes('wrong-password')) {
        friendlyError = 'Incorrect email or password.';
      } else if (result.error?.includes('auth/invalid-email') || result.error?.includes('invalid-email')) {
        friendlyError = 'Please enter a valid email address.';
      } else if (result.error?.includes('network') || result.error?.includes('connection')) {
        friendlyError = 'Connection issue detected. Please try again.';
      }
      toast.error(friendlyError);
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
        <span className="text-4xl">🎓</span>
        <h2 className="mt-2 text-3xl font-black text-gray-950 dark:text-white tracking-tight">
          Welcome Back
        </h2>
        <p className="mt-2 text-sm font-medium text-gray-500 dark:text-gray-400">
          Sign in to continue your learning journey.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="p-8 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-xl shadow-indigo-50/10">
          <form className="space-y-5" onSubmit={handleLogin}>
            <Input
              label="Email Address"
              id="email"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail className="w-4.5 h-4.5 text-gray-400" />}
            />

            <div className="space-y-1">
              <Input
                label="Password"
                id="password"
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<Lock className="w-4.5 h-4.5 text-gray-400" />}
              />
              <div className="text-right">
                <Link 
                  to="/forgot-password" 
                  className="text-xs font-bold text-indigo-650 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-350 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              variant="gradient"
              fullWidth
              isLoading={loading}
              icon={<LogIn className="w-4.5 h-4.5" />}
            >
              Sign In
            </Button>
          </form>

          <div className="mt-6 border-t border-gray-100 dark:border-gray-800/60 pt-6">
            <div className="relative flex justify-center text-xs uppercase font-bold tracking-wider text-gray-400 mb-4">
              <span>New student?</span>
            </div>
            
            <Link to="/register">
              <Button variant="outline" fullWidth>
                Create an account
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default StudentLogin;
