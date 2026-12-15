import React, { useState } from 'react';
import { Users, Wallet, Award, FolderKanban, LogOut } from 'lucide-react';
import { AttendancePage } from './pages/AttendancePage';
import { FinancePage } from './pages/FinancePage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { ManagementPage } from './pages/ManagementPage';
import { LoginPage, type AuthSession } from './pages/LoginPage';

const STORAGE_KEY = 'bjj_platform_session_v1';

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AuthSession) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<'attendance' | 'management' | 'finance' | 'student'>(
    'attendance'
  );

  const handleLoginSuccess = (newSession: AuthSession) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newSession));
    setSession(newSession);
    if (newSession.role === 'student') {
      setActiveTab('student');
    } else {
      setActiveTab('attendance');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  };

  // Se não estiver autenticado, exibe a tela de Login
  if (!session) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Barra Superior */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center font-black shrink-0">
              OSS
            </div>
            <div className="truncate">
              <span className="font-bold text-sm sm:text-base tracking-tight block truncate">
                {session.role === 'student' ? 'Passaporte Digital' : 'Gestão Jiu-Jitsu'}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block truncate">
                {session.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Navegação exclusiva do ADMIN / MESTRE */}
            {session.role === 'admin' && (
              <nav className="flex gap-1 sm:gap-1.5">
                <button
                  onClick={() => setActiveTab('attendance')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                    activeTab === 'attendance'
                      ? 'bg-zinc-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span className="hidden md:inline">Chamada</span>
                </button>
                <button
                  onClick={() => setActiveTab('management')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                    activeTab === 'management'
                      ? 'bg-zinc-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FolderKanban className="w-4 h-4" />
                  <span className="hidden md:inline">Gestão</span>
                </button>
                <button
                  onClick={() => setActiveTab('finance')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                    activeTab === 'finance'
                      ? 'bg-zinc-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  <span className="hidden md:inline">Financeiro</span>
                </button>
                <button
                  onClick={() => setActiveTab('student')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                    activeTab === 'student'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Award className="w-4 h-4" />
                  <span className="hidden md:inline">Aluno</span>
                </button>
              </nav>
            )}

            {/* Indicador de perfil para INSTRUTOR */}
            {session.role === 'instructor' && (
              <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold">
                Modo Instrutor
              </span>
            )}

            {/* Botão Sair */}
            <button
              onClick={handleLogout}
              title="Sair da conta"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-red-50 hover:text-red-600 border border-slate-200 transition ml-1"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal Filtrado por Permissão */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {session.role === 'admin' && (
          <>
            {activeTab === 'attendance' && <AttendancePage />}
            {activeTab === 'management' && <ManagementPage />}
            {activeTab === 'finance' && <FinancePage />}
            {activeTab === 'student' && <StudentProfilePage />}
          </>
        )}

        {session.role === 'instructor' && <AttendancePage />}

        {session.role === 'student' && (
          <StudentProfilePage lockedStudentId={session.studentId} />
        )}
      </main>
    </div>
  );
}

export default App;