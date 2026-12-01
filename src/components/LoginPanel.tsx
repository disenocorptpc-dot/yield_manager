import React, { useState } from 'react';
import { Lock, ChevronRight, User } from 'lucide-react';
import { TEAM_MEMBERS } from '../types';
import { loginApi } from '../lib/api';
import { TpcMonogram } from './TpcBrand';

interface LoginPanelProps {
  onLogin: (userName: string) => void;
}

export default function LoginPanel({ onLogin }: LoginPanelProps) {
  const [userName, setUserName] = useState<string>(TEAM_MEMBERS[0]);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setIsLoading(true);
    setError('');

    try {
      const res = await loginApi(password, userName);
      if (res.ok) {
        onLogin(userName);
      } else {
        setError(res.error || 'Contraseña incorrecta. Intenta de nuevo.');
        setIsLoading(false);
      }
    } catch {
      setError('No se pudo conectar con el servidor.');
      setIsLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen flex items-center justify-center relative overflow-hidden bg-[#020617]">
      <div className="absolute top-[18%] left-[18%] w-[420px] h-[420px] rounded-full bg-orange-500/15 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[18%] w-[480px] h-[480px] rounded-full bg-blue-600/10 blur-[150px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md p-8 glass-panel rounded-2xl border border-slate-700/50 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col items-center mb-7">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border border-orange-500/30 flex items-center justify-center text-orange-400 shadow-[0_0_30px_rgba(249,115,22,0.2)] mb-4">
            <TpcMonogram className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">YieldManager 3D</h1>
          <p className="text-[11px] text-orange-400 font-semibold tracking-widest uppercase mt-1">
            Dirección de Diseño · The Palace Company
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider ml-1">
              ¿Quién ingresa?
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {TEAM_MEMBERS.map((member) => (
                <button
                  key={member}
                  type="button"
                  onClick={() => setUserName(member)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-all ${
                    userName === member
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/50 shadow-sm'
                      : 'bg-[#0d111d] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {member}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider ml-1">
              Clave del Equipo
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                <Lock size={17} />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full bg-[#0a0f1d] border ${
                  error
                    ? 'border-red-500/50 focus:border-red-500'
                    : 'border-slate-700/50 focus:border-orange-500/50'
                } rounded-xl py-3 pl-11 pr-4 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-orange-500/50 transition-all`}
                placeholder="Ingresa la clave..."
                autoFocus
              />
            </div>
            {error && <p className="text-xs text-red-400 ml-1">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={isLoading || !password}
            className={`w-full relative group overflow-hidden rounded-xl py-3 px-4 font-semibold text-white transition-all duration-200 ${
              isLoading || !password
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 shadow-[0_0_20px_rgba(249,115,22,0.3)]'
            }`}
          >
            <div className="relative z-10 flex items-center justify-center gap-2">
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  Ingresar como {userName} <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </div>
          </button>
        </form>

        <div className="mt-7 pt-5 border-t border-slate-800/60 text-center">
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
            <User size={13} /> Control de Producción 3D · The Palace Company
          </p>
        </div>
      </div>
    </div>
  );
}
