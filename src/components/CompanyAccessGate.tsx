import React, { useState } from 'react';
import { ShieldCheck, Lock, AlertCircle } from 'lucide-react';
import { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { googleSignIn } from '../services/googleAuth';

interface CompanyAccessGateProps {
  onGoogleAuthenticate: (user: User, accessToken: string) => void;
}

export const CompanyAccessGate: React.FC<CompanyAccessGateProps> = ({
  onGoogleAuthenticate,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const result = await googleSignIn();
      if (!result) {
        setErrorMsg('Google sign-in was cancelled.');
        return;
      }
      onGoogleAuthenticate(result.user, result.accessToken);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in popup was closed before completing Google authentication.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else {
        setErrorMsg(err?.message || 'Google authentication failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 selection:bg-blue-600 selection:text-white">
      <div className="w-full max-w-md bg-slate-950 border border-slate-800 rounded-3xl p-8 space-y-6 shadow-2xl relative">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-400 mx-auto flex items-center justify-center shadow-inner">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              FIH Manufacturing Intelligence
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Google OAuth Protected · Spreadsheet Access Required
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-900/60 text-xs text-blue-300 space-y-1">
          <p className="font-semibold flex items-center gap-1.5 text-blue-200">
            <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
            <span>Google Account Identity &amp; Sheet Permission</span>
          </p>
          <p className="text-[11px] text-blue-300/80 leading-relaxed">
            Sign in with your Google account. Your profile, admin privileges, and live Google Sheets yield data are loaded directly from the signed-in Google account.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-300 flex items-start gap-2 text-xs">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          <GoogleSignInButton
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            label={googleLoading ? 'Connecting Google Account...' : 'Sign in with Google'}
            className="w-full py-3 justify-center text-xs"
          />
          <p className="text-[11px] text-slate-400 text-center">
            Only Google accounts granted viewer access to the target spreadsheet can load production metrics.
          </p>
        </div>

        <div className="pt-2 border-t border-slate-800/80 text-center text-[11px] text-slate-500">
          FIH Mobile &amp; Electronics Operations · Confidential
        </div>
      </div>
    </div>
  );
};
