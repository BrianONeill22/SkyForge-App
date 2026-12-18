import React, { useState } from 'react';
import { useForgeAuth } from '../../context/ForgeContext';
import WuuthradBannerIcon from '../common/WuuthradBannerIcon';

export default function LoginView() {
  const { loginWithAccount, loginWithPasscode } = useForgeAuth();
  const [loginMode, setLoginMode] = useState('account');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleAccountSubmit = (e) => {
    e.preventDefault();
    const res = loginWithAccount(username, password);
    if (!res.ok) {
      setError(res.error);
    } else {
      setUsername('');
      setPassword('');
      setError('');
    }
  };

  const handlePasscodeSubmit = (e) => {
    e.preventDefault();
    const res = loginWithPasscode(password);
    if (!res.ok) {
      setError(res.error);
    } else {
      setPassword('');
      setError('');
    }
  };

  return (
    <main className="max-w-sm mx-auto px-4 py-20">
      <div className="bg-[#0f0f12] border border-white/[0.08] rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="text-center space-y-2">
          <WuuthradBannerIcon className="w-10 h-10 mx-auto opacity-90" />
          <h2 className="text-lg font-semibold tracking-tight text-zinc-50">Sign in</h2>
          <p className="text-xs text-zinc-500">
            Access your Skyforge workspace.
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#09090b] border border-white/[0.07] text-xs">
          <button
            type="button"
            onClick={() => {
              setLoginMode('account');
              setError('');
            }}
            className={`py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
              loginMode === 'account'
                ? 'bg-white/[0.09] text-zinc-50'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Account
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('passcode');
              setError('');
            }}
            className={`py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
              loginMode === 'passcode'
                ? 'bg-white/[0.09] text-zinc-50'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Passcode
          </button>
        </div>

        {loginMode === 'account' ? (
          <form onSubmit={handleAccountSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                autoFocus
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer transition-colors"
            >
              Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasscodeSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Passcode
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter passcode"
                autoFocus
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.08] focus:border-white/25 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none transition-colors"
              />
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer transition-colors"
            >
              Sign In
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
