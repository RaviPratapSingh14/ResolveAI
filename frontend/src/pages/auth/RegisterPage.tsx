import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Bot, ArrowRight, Lock, Mail, Building2, User, AlertCircle } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import type { AxiosError } from 'axios';

export const RegisterPage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const { login } = useAuth();

  const [orgName, setOrgName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!orgName.trim()) errs.orgName = 'Organization name is required';
    if (!fullName.trim()) errs.fullName = 'Full name is required';
    if (!email.trim()) errs.email = 'Work email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Please enter a valid work email';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 8) errs.password = 'Password must be at least 8 characters';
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
      const res = await authService.register({
        fullName,
        email,
        password,
        organizationName: orgName,
      });
      const user = {
        ...res.user,
        fullName: res.user.fullName || `${res.user.firstName} ${res.user.lastName}`.trim(),
      };
      login(res.token, user);
      navigate('/');
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string }>;
      setApiError(
        axiosErr.response?.data?.message ||
        'Registration failed. Please check your details and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-accent-violet/15 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-[450px] h-[450px] bg-accent-blue/10 blur-[120px] rounded-full pointer-events-none" />

      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.3 }}
        className="w-full max-w-lg relative z-10 space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-accent-violet to-accent-blue flex items-center justify-center shadow-glow-violet mx-auto mb-3">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Create your ResolveAI Organization
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Set up a workspace for your customer support team
          </p>
        </div>

        <Card className="p-6 sm:p-8 space-y-5 bg-white border-slate-200 shadow-xl">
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
              label="Organization / Company Name"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Acme Corporation"
              leftIcon={<Building2 className="w-4 h-4" />}
              error={errors.orgName}
            />

            <Input
              label="Your Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Alex Rivera"
              leftIcon={<User className="w-4 h-4" />}
              error={errors.fullName}
            />

            <Input
              label="Work Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@acme.com"
              leftIcon={<Mail className="w-4 h-4" />}
              error={errors.email}
              autoComplete="email"
            />

            <div>
              <Input
                label="Create Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters..."
                leftIcon={<Lock className="w-4 h-4" />}
                error={errors.password}
                autoComplete="new-password"
              />
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`h-1 flex-1 rounded-full ${password.length >= 8 ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                <span className={`h-1 flex-1 rounded-full ${password.length >= 10 && /[A-Z]/.test(password) ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                <span className={`h-1 flex-1 rounded-full ${password.length >= 12 && /[0-9]/.test(password) ? 'bg-emerald-400' : 'bg-slate-700'}`} />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Launch Organization Workspace
            </Button>
          </form>

          <p className="text-center text-xs text-slate-500 pt-2 border-t border-slate-200">
            Already have an active account?{' '}
            <Link to="/login" className="text-accent-violet hover:underline font-semibold">
              Sign in to workspace
            </Link>
          </p>
        </Card>

        <p className="text-center text-[11px] text-slate-500">Create an account to continue to your new workspace</p>
      </motion.div>
    </div>
  );
};
