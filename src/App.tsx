import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, BarChart3, LogOut, CheckCircle2, AlertCircle } from 'lucide-react';
import type { Project } from './types';
import {
  clearSession,
  createProjectApi,
  deleteProjectApi,
  fetchProjectsApi,
  getStoredToken,
  getStoredUser,
  updateProjectApi,
  verifySessionApi,
} from './lib/api';
import Dashboard from './components/Dashboard';
import LoginPanel from './components/LoginPanel';
import ReportModal from './components/ReportModal';
import { TpcMonogram } from './components/TpcBrand';

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<string>(getStoredUser());
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string>('');
  const [showReport, setShowReport] = useState<boolean>(false);

  // Verify existing token on mount
  useEffect(() => {
    const init = async () => {
      if (!getStoredToken()) {
        setCheckingAuth(false);
        return;
      }
      const valid = await verifySessionApi();
      if (valid) {
        setIsAuthenticated(true);
        setCurrentUser(getStoredUser());
      } else {
        clearSession();
      }
      setCheckingAuth(false);
    };
    init();
  }, []);

  const loadProjects = useCallback(async (silent = false) => {
    if (!silent) setIsSyncing(true);
    setSyncError('');
    try {
      const data = await fetchProjectsApi();
      setProjects(data);
    } catch (err: any) {
      if (err?.message === 'SESSION_EXPIRED') {
        setIsAuthenticated(false);
      } else {
        setSyncError(err?.message || 'Error al sincronizar');
      }
    } finally {
      if (!silent) setIsSyncing(false);
    }
  }, []);

  // Initial load + gentle 60s background sync for multi-user team awareness
  useEffect(() => {
    if (!isAuthenticated) return;
    loadProjects(false);
    const interval = setInterval(() => loadProjects(true), 60_000);
    return () => clearInterval(interval);
  }, [isAuthenticated, loadProjects]);

  const handleCreateProject = async (project: Project) => {
    setIsSyncing(true);
    setSyncError('');
    try {
      const saved = await createProjectApi(project);
      setProjects((prev) => [...prev, saved]);
    } catch (err: any) {
      setSyncError(err?.message || 'Error al crear proyecto');
      alert('Error al guardar: ' + (err?.message || 'Error de red'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleUpdateProject = async (project: Project) => {
    setIsSyncing(true);
    setSyncError('');
    // Optimistic update
    setProjects((prev) => prev.map((p) => (p.id === project.id ? project : p)));
    try {
      const saved = await updateProjectApi(project);
      setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    } catch (err: any) {
      setSyncError(err?.message || 'Error al actualizar');
      alert('Error al actualizar en DB: ' + (err?.message || 'Error de red'));
      loadProjects(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setIsSyncing(true);
    setSyncError('');
    setProjects((prev) => prev.filter((p) => p.id !== id));
    try {
      await deleteProjectApi(id);
    } catch (err: any) {
      setSyncError(err?.message || 'Error al eliminar');
      alert('Error al eliminar en DB: ' + (err?.message || 'Error de red'));
      loadProjects(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogin = (userName: string) => {
    setCurrentUser(userName);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    clearSession();
    setIsAuthenticated(false);
    setProjects([]);
  };

  if (checkingAuth) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#020617] text-slate-400 text-sm">
        Verificando sesión...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPanel onLogin={handleLogin} />;
  }

  return (
    <div className="h-screen print:h-auto w-screen flex print:block flex-col font-sans relative">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-orange-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none" />

      <header className="glass-header px-5 py-3 flex items-center justify-between z-10 relative gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-orange-500/30 flex items-center justify-center text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.2)]">
            <TpcMonogram className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100 tracking-tight leading-tight">
              YieldManager 3D
            </h1>
            <p className="text-[10px] text-orange-400 font-semibold tracking-widest uppercase">
              Dirección de Diseño · The Palace Company
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Sync status */}
          <button
            type="button"
            onClick={() => loadProjects(false)}
            title="Sincronizar con el equipo ahora"
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-orange-400' : 'text-slate-400'}`} />
            {syncError ? (
              <span className="text-red-400 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Error
              </span>
            ) : (
              <span className="hidden sm:inline flex items-center gap-1 text-slate-400">
                <CheckCircle2 className="w-3 h-3 text-emerald-400 inline mr-1" />
                {currentUser}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowReport(true)}
            className="px-3.5 py-2 glass-panel hover:bg-slate-800 text-slate-200 hover:text-white font-semibold rounded-lg transition-all text-xs flex items-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4 text-orange-400" /> Reporte
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-2 bg-slate-800/50 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-700/50 hover:border-red-500/50 rounded-lg transition-all text-xs font-medium flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        </div>
      </header>

      <main className="flex-1 print:block p-4 overflow-hidden print:overflow-visible flex flex-col z-10 relative">
        <Dashboard
          projects={projects}
          onCreateProject={handleCreateProject}
          onUpdateProject={handleUpdateProject}
          onDeleteProject={handleDeleteProject}
        />
      </main>

      {showReport && <ReportModal projects={projects} onClose={() => setShowReport(false)} />}
    </div>
  );
}

export default App;
