import React, { useState } from 'react';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { FirebaseFirestore } from '@capacitor-firebase/firestore';
import { Mail, Lock, GraduationCap, AlertCircle, CheckCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AuthProps {
  onSuccess: (user: any) => void;
}

const Auth: React.FC<AuthProps> = ({ onSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Check if a user is already signed in
  React.useEffect(() => {
    const checkInitialAuth = async () => {
      try {
        const result = await FirebaseAuthentication.getCurrentUser();
        if (result.user) {
          onSuccess(result.user);
        }
      } catch (err) {
        console.error('Check initial auth failed:', err);
      }
    };
    checkInitialAuth();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        const result = await FirebaseAuthentication.signInWithEmailAndPassword({ email, password });
        onSuccess(result.user);
      } else {
        if (password.length < 8) {
          setError('Password must be at least 8 characters long.');
          setLoading(false);
          return;
        }
        const result = await FirebaseAuthentication.createUserWithEmailAndPassword({ email, password });
        setSuccess('Account created! Logging you in…');
        setTimeout(() => onSuccess(result.user), 1500);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      setError(err.message || 'Authentication failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email first.');
      return;
    }
    setResetLoading(true);
    try {
      await FirebaseAuthentication.sendPasswordResetEmail({ email: email.trim() });
      setSuccess('Reset link sent to your email! ✨');
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      let result;
      try {
        // Use Android Credential Manager first (handles modern Play Services & shows all device accounts).
        result = await FirebaseAuthentication.signInWithGoogle({ useCredentialManager: true });
      } catch (credErr: any) {
        const credMsg = String(credErr?.message || '');
        if (/cancel|dismiss|abort/i.test(credMsg)) {
          throw credErr;
        }
        // Fallback to legacy GoogleSignInClient only if Credential Manager has no available credentials.
        if (/no credential|no matching credential|NoCredential/i.test(credMsg)) {
          result = await FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false });
        } else {
          throw credErr;
        }
      }

      if (!result.user) {
        throw new Error('Google sign-in was cancelled. Please choose an account to continue.');
      }
      onSuccess(result.user);
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      const message = String(err?.message || '');
      setError(
        /cancel|dismiss|abort/i.test(message)
          ? 'Google sign-in was cancelled.'
          : message || 'Could not sign in with Google. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-6 font-sans pt-safe pb-safe">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 mb-4 shadow-lg shadow-indigo-200">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 mb-1">LexiQuest</h1>
          <p className="text-slate-500 text-sm font-medium">Master your vocabulary daily</p>
        </div>

        {/* Card */}
        <div className="bg-white border border-slate-100 p-6 rounded-3xl shadow-xl shadow-slate-200/50 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.div key="auth" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Email Form */}
              <form onSubmit={handleAuth} className="space-y-3">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    id="lexi-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none transition-all placeholder:text-slate-400 font-medium text-slate-900 text-base"
                    placeholder="Email address"
                    required
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    id="lexi-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full pl-12 pr-12 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none transition-all placeholder:text-slate-400 font-medium text-slate-900 text-base"
                    placeholder="Password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {isLogin && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-colors ml-1"
                    >
                      {resetLoading ? 'Sending…' : 'Forgot Password?'}
                    </button>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-indigo-700 transition-all active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 shadow-lg shadow-indigo-200 disabled:shadow-none mt-2"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : isLogin ? 'Sign In' : 'Create Account'}
                </button>
              </form>

              <div className="flex items-center gap-3 my-5" aria-hidden="true">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full py-4 bg-white text-slate-700 border border-slate-200 rounded-2xl font-black text-sm hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95 disabled:bg-slate-100 disabled:text-slate-400 flex items-center justify-center gap-3 shadow-sm"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M21.35 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.24a4.48 4.48 0 0 1-1.94 2.94v2.52h3.14c1.84-1.69 2.91-4.18 2.91-7.29Z" />
                    <path fill="#34A853" d="M12 21.75c2.63 0 4.84-.87 6.45-2.36l-3.14-2.43c-.87.58-1.98.92-3.31.92-2.54 0-4.7-1.72-5.47-4.03H3.29v2.6A9.75 9.75 0 0 0 12 21.75Z" />
                    <path fill="#FBBC05" d="M6.53 13.85A5.87 5.87 0 0 1 6.22 12c0-.64.11-1.26.31-1.85v-2.6H3.29A9.75 9.75 0 0 0 2.25 12c0 1.57.38 3.06 1.04 4.45l3.24-2.6Z" />
                    <path fill="#EA4335" d="M12 6.13c1.43 0 2.72.49 3.73 1.45l2.8-2.8C16.84 3.2 14.63 2.25 12 2.25a9.75 9.75 0 0 0-8.71 5.3l3.24 2.6C7.3 7.85 9.46 6.13 12 6.13Z" />
                  </svg>
                )}
                Continue with Google
              </button>

              {/* Status Messages */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    key="error"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-4 p-3 rounded-xl bg-red-50 border border-red-100 flex gap-3 overflow-hidden"
                  >
                    <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                    <p className="text-xs font-bold text-red-600 leading-relaxed">{error}</p>
                  </motion.div>
                )}
                {success && (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-100 flex gap-3 overflow-hidden"
                  >
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    <p className="text-xs font-bold text-emerald-700 leading-relaxed">{success}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Toggle Login/Sign‑up */}
              <div className="mt-6 text-center text-sm font-bold">
                <span className="text-slate-500">
                  {isLogin ? 'New to LexiQuest?' : 'Already have an account?'}
                </span>{' '}
                <button
                  onClick={() => { setIsLogin(!isLogin); setError(''); }}
                  className="text-indigo-600 hover:text-indigo-700 ml-1"
                >
                  {isLogin ? 'Create one now' : 'Go to Sign In'}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer */}
        <p className="text-center mt-10 text-[10px] font-black uppercase tracking-widest text-slate-400">
          Made for Word Lovers
        </p>
      </motion.div>
    </div>
  );
};

export default Auth;
