import React, { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw, BarChart3, LogOut, CheckCircle2, AlertCircle, Plug, Layers, Warehouse, Users
} from 'lucide-react';
import type { Piece, Project } from './types';
import {
  clearSession,
  createPieceApi,
  createProjectApi,
  deletePieceApi,
  deleteProjectApi,
  fetchPiecesApi,
  fetchProjectsApi,
  getStoredRole,
  getStoredToken,
  getStoredUser,
  updatePieceApi,
  updateProjectApi,
  uploadPieceImageApi,
  verifySessionApi,
} from './lib/api';
import { todayIso } from './lib/yieldLogic';
import Dashboard from './components/Dashboard';
import ResguardoView from './components/ResguardoView';
import LoginPanel from './components/LoginPanel';
import ReportModal from './components/ReportModal';
import McpConnectModal from './components/McpConnectModal';
import UsersModal from './components/UsersModal';
import { TpcMonogram } from './components/TpcBrand';

function App() {
  const [activeModule, setActiveModule] = useState<'produccion' | 'resguardo'>('produccion');
  const [projects, setProjects] = useState<Project[]>([]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<string>(getStoredUser());
  const [userRole, setUserRole] = useState<'admin' | 'member'>(getStoredRole());
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string>('');
  const [showReport, setShowReport] = useState<boolean>(false);
  const [showMcp, setShowMcp] = useState<boolean>(false);
  const [showUsers, setShowUsers] = useState<boolean>(false);

  useEffect(() => {
    const init = async () => {
      if (!getStoredToken()) {
        setCheckingAuth(false);
        return;
      }
      const res = await verifySessionApi();
      if (res.ok) {
        setIsAuthenticated(true);
        setCurrentUser(res.email || getStoredUser());
        setUserRole(res.role || getStoredRole());
      } else {
        clearSession();
      }
      setCheckingAuth(false);
    };
    init();
  }, []);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setIsSyncing(true);
    setSyncError('');
    try {
      const [projs, pcs] = await Promise.all([fetchProjectsApi(), fetchPiecesApi()]);
      setProjects(projs);
      setPieces(pcs);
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

  useEffect(() => {
    if (!isAuthenticated) return;
    loadAll(false);
    const interval = setInterval(() => loadAll(true), 60_000);
    return () => clearInterval(interval);
  }, [isAuthenticated, loadAll]);

  // ── Producción 3D CRUD ──
  const handleCreateProject = async (project: Project) => {
    setIsSyncing(true);
    try {
      const saved = await createProjectApi(project);
      setProjects((prev) => [...prev, saved]);
    } catch (err: any) {
      alert('Error al guardar: ' + (err?.message || 'Error de red'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleUpdateProject = async (project: Project) => {
    setIsSyncing(true);
    setProjects((prev) => prev.map((p) => (p.id === project.id ? project : p)));
    try {
      const saved = await updateProjectApi(project);
      setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    } catch (err: any) {
      alert('Error al actualizar en DB: ' + (err?.message || 'Error de red'));
      loadAll(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setIsSyncing(true);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    try {
      await deleteProjectApi(id);
    } catch (err: any) {
      alert('Error al eliminar en DB: ' + (err?.message || 'Error de red'));
      loadAll(true);
    } finally {
      setIsSyncing(false);
    }
  };

  // ── Puente: Entregar Producción → Alta en Resguardo 3D ──
  const handleDeliverToResguardo = async (project: Project) => {
    setIsSyncing(true);
    try {
      const today = todayIso();
      const now = new Date().toISOString();
      const updatedProj: Project = {
        ...project,
        lifecycle: 'Entregado',
        deliveredAt: today,
        phases: project.phases.map((ph) => ({ ...ph, status: 'Terminada' })),
      };
      const savedProj = await updateProjectApi(updatedProj);
      setProjects((prev) => prev.map((p) => (p.id === savedProj.id ? savedProj : p)));

      const pieceId = `SC-${Date.now()}`;
      let imageId = '';
      if (project.imageUrl && project.imageUrl.startsWith('data:image/')) {
        imageId = `${pieceId}_img`;
        await uploadPieceImageApi(imageId, project.imageUrl);
      }

      const newPiece: Piece = {
        id: pieceId,
        warehouseId: 'Sin ID',
        name: project.name,
        imageId,
        status: project.property ? 'propiedad' : 'almacen',
        location: project.property || 'SOLULOGIS',
        property: project.property || '',
        projectId: project.id,
        category: 'General',
        dimensions: project.dimensions || '',
        weight: '',
        quantity: '1 pza',
        modelUrl: '',
        dates: { repair: '', workshopReq: '', warehouseRet: '', propertyDue: '' },
        history: [
          {
            type: 'move',
            from: 'produccion',
            to: project.property ? 'propiedad' : 'almacen',
            location: project.property || 'SOLULOGIS',
            person: currentUser,
            date: now,
            notes: `Entregado desde Producción 3D${project.folioPulse ? ` (${project.folioPulse})` : ''}`,
          },
        ],
      };

      const savedPiece = await createPieceApi(newPiece);
      setPieces((prev) => [savedPiece, ...prev]);
    } catch (err: any) {
      alert('Error al transferir a Resguardo: ' + (err?.message || 'Error de red'));
      loadAll(true);
    } finally {
      setIsSyncing(false);
    }
  };

  // ── Resguardo 3D CRUD ──
  const handleCreatePiece = async (piece: Piece) => {
    setIsSyncing(true);
    try {
      const saved = await createPieceApi(piece);
      setPieces((prev) => [saved, ...prev]);
    } catch (err: any) {
      alert('Error al crear pieza: ' + (err?.message || 'Error de red'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleUpdatePiece = async (piece: Piece) => {
    setIsSyncing(true);
    setPieces((prev) => prev.map((p) => (p.id === piece.id ? piece : p)));
    try {
      const saved = await updatePieceApi(piece);
      setPieces((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    } catch (err: any) {
      alert('Error al actualizar pieza: ' + (err?.message || 'Error de red'));
      loadAll(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeletePiece = async (id: string) => {
    setIsSyncing(true);
    setPieces((prev) => prev.filter((p) => p.id !== id));
    try {
      await deletePieceApi(id);
    } catch (err: any) {
      alert('Error al eliminar pieza: ' + (err?.message || 'Error de red'));
      loadAll(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogin = (userName: string) => {
    setCurrentUser(userName);
    setUserRole(getStoredRole());
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    clearSession();
    setIsAuthenticated(false);
    setProjects([]);
    setPieces([]);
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

  const activeProdCount = projects.filter((p) => p.lifecycle !== 'Entregado').length;

  return (
    <div className="h-screen print:h-auto w-screen flex print:block flex-col font-sans relative">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-orange-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none" />

      <header className="glass-header px-5 py-3 flex items-center justify-between z-10 relative gap-3 flex-wrap">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-orange-500/30 flex items-center justify-center text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.2)]">
            <TpcMonogram className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100 tracking-tight leading-tight">
              Control 3D · YieldManager
            </h1>
            <p className="text-[10px] text-orange-400 font-semibold tracking-widest uppercase">
              Dirección de Diseño · The Palace Company
            </p>
          </div>
        </div>

        {/* Top-level sibling module switcher */}
        <div className="flex bg-slate-900/80 border border-white/10 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveModule('produccion')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
              activeModule === 'produccion'
                ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Producción 3D
            <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px]">{activeProdCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('resguardo')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
              activeModule === 'resguardo'
                ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Warehouse className="w-3.5 h-3.5" />
            Resguardo 3D
            <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px]">{pieces.length}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadAll(false)}
            title="Sincronizar ahora"
            className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-orange-400' : 'text-slate-400'}`} />
            {syncError ? (
              <span className="text-red-400 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
              </span>
            ) : (
              <span className="hidden lg:inline text-slate-400">
                <CheckCircle2 className="w-3 h-3 text-emerald-400 inline mr-1" />
                {currentUser}
              </span>
            )}
          </button>

          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setShowUsers(true)}
              title="Administrar accesos del equipo"
              className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-all"
            >
              <Users className="w-3.5 h-3.5 text-cyan-400" /> Usuarios
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowMcp(true)}
            title="Conectar MCP a Claude Enterprise"
            className="px-3 py-2 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-300 font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <Plug className="w-3.5 h-3.5" /> MCP Claude
          </button>

          <button
            type="button"
            onClick={() => setShowReport(true)}
            className="px-3 py-2 glass-panel hover:bg-slate-800 text-slate-200 hover:text-white font-semibold rounded-lg text-xs flex items-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4 text-orange-400" /> Reporte
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-2 bg-slate-800/50 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-700/50 hover:border-red-500/50 rounded-lg text-xs font-medium flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1 print:block p-4 overflow-hidden print:overflow-visible flex flex-col z-10 relative">
        {activeModule === 'produccion' ? (
          <Dashboard
            projects={projects}
            onCreateProject={handleCreateProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onDeliverToResguardo={handleDeliverToResguardo}
          />
        ) : (
          <ResguardoView
            pieces={pieces}
            onCreatePiece={handleCreatePiece}
            onUpdatePiece={handleUpdatePiece}
            onDeletePiece={handleDeletePiece}
          />
        )}
      </main>

      {showReport && <ReportModal projects={projects} onClose={() => setShowReport(false)} />}
      {showMcp && <McpConnectModal onClose={() => setShowMcp(false)} />}
      {showUsers && <UsersModal currentUserEmail={currentUser} onClose={() => setShowUsers(false)} />}
    </div>
  );
}

export default App;
