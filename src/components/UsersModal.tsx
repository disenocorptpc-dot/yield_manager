import React, { useEffect, useState } from 'react';
import { X, Users, Plus, Trash2, KeyRound, Shield, RefreshCw } from 'lucide-react';
import { deleteUserApi, fetchUsersApi, saveUserApi, type AppUser } from '../lib/api';

interface UsersModalProps {
  currentUserEmail: string;
  onClose: () => void;
}

function generatePassword(): string {
  const words = ['Palace', 'Studio', 'Taller', 'Design', 'Resort', 'Model'];
  const w = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  const sym = ['!', '#', '$', '*'][Math.floor(Math.random() * 4)];
  return `${w}3D${sym}${num}`;
}

export default function UsersModal({ currentUserEmail, onClose }: UsersModalProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [password, setPassword] = useState(generatePassword());
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchUsersApi();
      setUsers(list);
    } catch (e: any) {
      setMsg(e?.message || 'Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setSaving(true);
    setMsg('');
    try {
      await saveUserApi({
        email: email.trim().toLowerCase(),
        name: name.trim() || email.trim().split('@')[0],
        role,
        password: password.trim(),
      });
      setMsg(`Usuario ${email.trim().toLowerCase()} guardado. Contraseña: ${password.trim()}`);
      setEmail('');
      setName('');
      setPassword(generatePassword());
      await load();
    } catch (err: any) {
      setMsg(err?.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (targetEmail: string) => {
    if (!window.confirm(`¿Revocar acceso a ${targetEmail}?`)) return;
    try {
      await deleteUserApi(targetEmail);
      await load();
    } catch (err: any) {
      setMsg(err?.message || 'No se pudo eliminar');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/10 shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-slate-950/70 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Accesos del Equipo</h2>
              <p className="text-[11px] text-slate-400">Crea usuarios corporativos o restablece contraseñas</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          <form onSubmit={handleCreate} className="bg-white/[0.03] border border-white/10 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-orange-400">
              Agregar usuario / Cambiar contraseña
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@thepalacecompany.com"
                className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
              />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre (ej. Homero)"
                className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña (min 6)"
                  className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-cyan-300 focus:outline-none focus:border-orange-500"
                />
                <button
                  type="button"
                  onClick={() => setPassword(generatePassword())}
                  title="Generar otra contraseña"
                  className="px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'admin' | 'member')}
                className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
              >
                <option value="member">Miembro (Equipo 3D)</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              {msg ? <p className="text-xs text-emerald-400 font-medium">{msg}</p> : <span />}
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white font-bold text-xs flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> {saving ? 'Guardando...' : 'Guardar Acceso'}
              </button>
            </div>
          </form>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Usuarios Activos ({users.length})
            </h3>
            {loading ? (
              <p className="text-xs text-slate-500">Cargando...</p>
            ) : (
              <div className="space-y-2">
                {users.map((u) => (
                  <div
                    key={u.email}
                    className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-100 flex items-center gap-2">
                        {u.name}
                        {u.role === 'admin' && (
                          <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-300 border border-orange-500/30 flex items-center gap-1">
                            <Shield className="w-2.5 h-2.5" /> Admin
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(u.email);
                          setName(u.name);
                          setRole(u.role);
                          setPassword(generatePassword());
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 flex items-center gap-1"
                        title="Cambiar contraseña"
                      >
                        <KeyRound className="w-3 h-3" /> Reset clave
                      </button>
                      {u.email.toLowerCase() !== currentUserEmail.toLowerCase() && (
                        <button
                          type="button"
                          onClick={() => handleDelete(u.email)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                          title="Revocar acceso"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
