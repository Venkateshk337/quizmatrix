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

const StudentRegister = () => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const { currentUser, isAdmin, loading: authLoading, loginWithGoogle, register } = useAuth();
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
    const trimmedName = fullName.trim();
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();
    const trimmedConfirm = confirmPassword.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

    if (!trimmedName) {
      nextErrors.fullName = 'Full name is required.';
    }
    if (!trimmedUsername) {
      nextErrors.username = 'Username is required.';
    } else if (trimmedUsername.length < 3) {
      nextErrors.username = 'Username must be at least 3 characters.';
    } else if (/\s/.test(trimmedUsername)) {
      nextErrors.username = 'Username cannot contain spaces.';
    }
    if (!trimmedEmail) {
      nextErrors.email = 'Email is required.';
    } else if (!emailRegex.test(trimmedEmail)) {
      nextErrors.email = 'Invalid email format.';
    }
    if (!trimmedPassword) {
      nextErrors.password = 'Password is required.';
    } else if (!strongPassword.test(trimmedPassword)) {
      nextErrors.password = 'Password must be at least 8 characters and include uppercase, lowercase, and a number.';
    }
    if (!trimmedConfirm) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (trimmedPassword !== trimmedConfirm) {
      nextErrors.confirmPassword = 'Passwords do not match.';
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
      const result = await register(fullName, username, email, password);
      if (result.success) {
        toast.success('Account created successfully. Redirecting...');
        await logActivity('Student Signup');
        navigate('/student/dashboard');
      } else {
        toast.error(result.error || 'Signup failed. Please try again.');
      }
    } catch (err) {
      console.error(err);
      toast.error('An unexpected error occurred during registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result.redirect) {
        return;
      }
      if (result.success) {
        await logActivity('Student Google Registration');
        toast.success('Google sign-in successful!');
        if (result.isAdmin) {
          navigate('/admin/dashboard');
        } else {
          navigate('/student/dashboard');
        }
      } else {
        toast.error(result.error || 'Google registration failed.');
      }
    } catch (err) {
      console.error(err);
      toast.error('An unexpected error occurred during Google registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-3xl grid gap-10 lg:grid-cols-[1.2fr_1fr] items-center">
        <div className="hidden lg:block rounded-[2rem] bg-gradient-to-br from-purple-650 via-indigo-700 to-slate-900 p-10 text-white shadow-2xl shadow-indigo-950/20">
          <div className="max-w-lg space-y-6">
            <div className="inline-flex items-center gap-3 rounded-3xl bg-white/10 px-4 py-2 text-sm font-semibold backdrop-blur-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
              Create your free student account
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.32em] text-indigo-200/80 font-bold">Join QuizMatrix</p>
              <h1 className="mt-4 text-4xl font-black leading-tight text-white">Start your personalised exam preparation.</h1>
            </div>
            <p className="text-sm leading-7 text-indigo-100/80">
              Sign up with username and password or continue with Google for a quick registration experience.
            </p>
            <ul className="space-y-4 text-sm text-indigo-100/90">
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
                Store progress and unlock premium tests.
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
                Responsive experience on mobile and desktop.
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
                Password recovery and secure authentication.
              </li>
            </ul>
          </div>
        </div>

        <div className="rounded-[2rem] bg-white dark:bg-gray-900 border border-slate-200/80 dark:border-gray-800 shadow-2xl shadow-slate-900/5 overflow-hidden">
          <Card className="p-8 sm:p-10 bg-transparent border-none shadow-none">
            <div className="mb-8 text-center">
              <p className="text-sm uppercase tracking-[0.28em] text-indigo-600 dark:text-indigo-300 font-semibold">Create Account</p>
              <h2 className="mt-4 text-3xl font-black text-slate-950 dark:text-white">Get started with QuizMatrix</h2>
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Sign up with your details and start practising right away.
              </p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <Input
                label="Full Name"
                id="fullName"
                type="text"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={errors.fullName}
              />
              <Input
                label="Username"
                id="username"
                type="text"
                placeholder="john_doe"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                error={errors.username}
              />
              <Input
                label="Email Address"
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />
              <Input
                label="Password"
                id="password"
                type="password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />
              <Input
                label="Confirm Password"
                id="confirmPassword"
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={errors.confirmPassword}
              />

              <Button type="submit" variant="gradient" fullWidth isLoading={loading}>
                Create Account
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
              onClick={handleGoogleRegister}
              isLoading={loading}
              className="text-slate-700 dark:text-slate-100"
            >
              <GoogleIcon />
              Continue with Google
            </Button>

            <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-slate-100 dark:border-gray-800 bg-slate-50 dark:bg-gray-950/40 p-4 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">Already have an account?</p>
              <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200 transition-colors">
                Sign in instead
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default StudentRegister;
