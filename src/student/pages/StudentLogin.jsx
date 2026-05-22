import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import Input from '../../components/shared/Input';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { logActivity } from '../../utils/auditLogger';

const GoogleIcon = () => (
  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
  </svg>
);

const StudentLogin = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { currentUser, isAdmin, loading: authLoading, loginWithGoogle, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (currentUser && !authLoading) {
      if (isAdmin) {
        navigate('/admin/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    }
  }, [currentUser, isAdmin, authLoading, navigate]);

  const validateForm = () => {
    const nextErrors = {};
    const trimmedIdentifier = identifier.trim();
    const trimmedPassword = password.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmedIdentifier) {
      nextErrors.identifier = 'Email or username is required.';
    } else if (trimmedIdentifier.includes('@') && !emailRegex.test(trimmedIdentifier)) {
      nextErrors.identifier = 'Invalid email format.';
    }

    if (!trimmedPassword) {
      nextErrors.password = 'Password is required.';
    } else if (trimmedPassword.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      const result = await login(identifier, password);
      if (result.success) {
        toast.success('Login successful.');
        await logActivity('Student Login');
        if (result.isAdmin) {
          navigate('/admin/dashboard');
        } else {
          navigate('/student/dashboard');
        }
      } else {
        let friendlyMessage = result.error || 'Login failed. Please try again.';
        if (result.error?.includes('wrong-password')) {
          friendlyMessage = 'Incorrect password.';
        } else if (result.error?.includes('user-not-found') || result.error?.includes('No account found')) {
          friendlyMessage = 'No account found with this email or username.';
        }
        toast.error(friendlyMessage);
      }
    } catch (err) {
      console.error(err);
      toast.error('An unexpected error occurred during login.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result.redirect) {
        return;
      }
      if (result.success) {
        await logActivity('Student Google Login');
        toast.success('Google sign-in successful!');
        if (result.isAdmin) {
          navigate('/admin/dashboard');
        } else {
          navigate('/student/dashboard');
        }
      } else {
        toast.error(result.error || 'Google sign-in failed.');
      }
    } catch (err) {
      console.error(err);
      toast.error('An unexpected error occurred during Google sign-in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-3xl grid gap-10 lg:grid-cols-[1.2fr_1fr] items-center">
        <div className="hidden lg:block rounded-[2rem] bg-gradient-to-br from-indigo-700 via-purple-650 to-slate-900 p-10 text-white shadow-2xl shadow-indigo-950/20">
          <div className="max-w-lg space-y-6">
            <div className="inline-flex items-center gap-3 rounded-3xl bg-white/10 px-4 py-2 text-sm font-semibold backdrop-blur-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
              Secure access for QuizMatrix students
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.32em] text-indigo-200/80 font-bold">Welcome Back</p>
              <h1 className="mt-4 text-4xl font-black leading-tight text-white">Login to continue your learning journey.</h1>
            </div>
            <p className="text-sm leading-7 text-indigo-100/80">
              Securely sign in with your email, username, or Google. Access mock tests, analytics, and personalized progress tracking.
            </p>
            <ul className="space-y-4 text-sm text-indigo-100/90">
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
                Secure student authentication with Firebase
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
                Fast, responsive login experience across devices
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
                Password reset and account recovery included
              </li>
            </ul>
          </div>
        </div>

        <div className="rounded-[2rem] bg-white dark:bg-gray-900 border border-slate-200/80 dark:border-gray-800 shadow-2xl shadow-slate-900/5 overflow-hidden">
          <Card className="p-8 sm:p-10 bg-transparent border-none shadow-none">
            <div className="mb-8 text-center">
              <p className="text-sm uppercase tracking-[0.28em] text-indigo-600 dark:text-indigo-300 font-semibold">Sign In</p>
              <h2 className="mt-4 text-3xl font-black text-slate-950 dark:text-white">Welcome back</h2>
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Login with your email/password or continue with Google.
              </p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <Input
                label="Email or Username"
                id="identifier"
                type="text"
                placeholder="you@example.com or username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                error={errors.identifier}
              />
              <Input
                label="Password"
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />

              <div className="flex items-center justify-between gap-4">
                <Link
                  to="/forgot-password"
                  className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200 transition-colors"
                >
                  Forgot Password?
                </Link>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  Need an account? <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Create one</Link>
                </span>
              </div>

              <Button type="submit" variant="gradient" fullWidth isLoading={loading}>
                Login
              </Button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200 dark:bg-gray-800" />
              <div className="relative mx-auto w-fit px-3 bg-white dark:bg-gray-900 text-sm text-slate-500 dark:text-slate-400">OR</div>
            </div>

            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={handleGoogleLogin}
              isLoading={loading}
              className="text-slate-700 dark:text-slate-100"
            >
              <GoogleIcon />
              Continue with Google
            </Button>

            <div className="mt-6 rounded-3xl border border-slate-100 dark:border-gray-800 bg-slate-50 dark:bg-gray-950/40 p-4 text-sm text-slate-600 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-white">Need help?</div>
              <p className="mt-2 leading-6">
                If you're having trouble signing in, use the forgot password link or reach out to our support team.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default StudentLogin;
