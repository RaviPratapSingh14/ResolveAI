import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Bot, ArrowRight, Lock, Mail, Sparkles, AlertCircle } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import type { AxiosError } from 'axios';

export const LoginPage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!email.trim()) errs.email = 'Work email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Please enter a valid email address';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 6) errs.password = 'Password must be at least 6 characters';
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setApiError('');
    setIsLoading(true);
    try {
      const res = await authService.login({ email, password });
      const user = {
        ...res.user,
        fullName: res.user.fullName || `${res.user.firstName} ${res.user.lastName}`.trim(),
      };
      login(res.token, user);
      navigate(from, { replace: true });
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setApiError(
        axiosErr.response?.data?.message ||
        (axiosErr.response?.status === 401
          ? 'Invalid email or password. Please try again.'
          : 'Sign-in failed. Please check your connection and try again.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-accent-violet/15 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-accent-blue/10 blur-[120px] rounded-full pointer-events-none" />

      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.3 }}
        className="w-full max-w-md relative z-10 space-y-6"
      >
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-accent-violet to-accent-blue flex items-center justify-center shadow-glow-violet mx-auto mb-3">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Welcome to ResolveAI
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Sign in to your organization support workspace
          </p>
        </div>

        <Card className="p-6 sm:p-8 space-y-5 bg-white border-slate-200 shadow-xl">
          {/* Demo hint */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-accent-violet/15 to-accent-blue/15 border border-accent-violet/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-violet" />
              <div className="text-xs">
                <span className="font-bold text-slate-800">First time?</span>
                <p className="text-[10px] text-slate-600">Register a workspace to get started</p>
              </div>
            </div>
          </div>

          {/* API-level error banner */}
          {apiError && (
            <motion.div
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.18 }}
              className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{apiError}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Work Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.rivera@acme.com"
              leftIcon={<Mail className="w-4 h-4" />}
              error={errors.email}
              autoComplete="email"
            />

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">Password</label>
              </div>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                leftIcon={<Lock className="w-4 h-4" />}
                error={errors.password}
                autoComplete="current-password"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In to Workspace
            </Button>
          </form>

          <p className="text-center text-xs text-slate-500 pt-2 border-t border-slate-200">
            Don't have an organization workspace?{' '}
            <Link to="/register" className="text-accent-violet hover:underline font-semibold">
              Create an organization
            </Link>
          </p>
        </Card>

        <p className="text-center text-[11px] text-slate-500">Secure sign-in for your organization workspace</p>
      </motion.div>
    </div>
  );
};
