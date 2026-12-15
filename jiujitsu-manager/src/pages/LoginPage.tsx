import React, { useState } from 'react';
import { Shield, User, Lock, Phone, KeyRound, ArrowRight } from 'lucide-react';
import { sql } from '../lib/db';

export interface AuthSession {
  role: 'admin' | 'instructor' | 'student';
  userId: string;
  name: string;
  studentId?: string;
}

interface LoginPageProps {
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [loginMode, setLoginMode] = useState<'student' | 'staff'>('student');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Campos Aluno
  const [phoneInput, setPhoneInput] = useState('');
  const [pinInput, setPinInput] = useState('');

  // Campos Equipe (Admin / Instrutor)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanPhone = phoneInput.replace(/\D/g, '');
    if (!cleanPhone || !pinInput.trim()) {
      setErrorMsg('Informe seu WhatsApp e o PIN de 4 dígitos.');
      return;
    }

    setLoading(true);
    try {
      const rows = await sql`
        SELECT id, full_name, status, access_pin
        FROM students
        WHERE REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g') = ${cleanPhone}
          AND COALESCE(access_pin, RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g'), 4)) = ${pinInput.trim()}
        LIMIT 1
      `;

      if (rows.length === 0) {
        setErrorMsg('WhatsApp ou PIN incorreto. Verifique com seu professor.');
        return;
      }

      const student = rows[0];
      if (student.status === 'inactive') {
        setErrorMsg('Sua matrícula está inativa. Procure a secretaria da equipe.');
        return;
      }

      onLoginSuccess({
        role: 'student',
        userId: student.id,
        name: student.full_name,
        studentId: student.id,
      });
    } catch (err) {
      console.error('Erro no login do aluno:', err);
      setErrorMsg('Erro de conexão com o servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!username.trim() || !password.trim()) {
      setErrorMsg('Preencha usuário e senha.');
      return;
    }

    setLoading(true);
    try {
      const rows = await sql`
        SELECT id, full_name, role, active
        FROM app_users
        WHERE LOWER(username) = LOWER(${username.trim()})
          AND password_hash = ${password.trim()}
        LIMIT 1
      `;

      if (rows.length === 0) {
        setErrorMsg('Usuário ou senha inválidos.');
        return;
      }

      const staff = rows[0];
      if (!staff.active) {
        setErrorMsg('Acesso desativado. Contate o administrador.');
        return;
      }

      onLoginSuccess({
        role: staff.role as 'admin' | 'instructor',
        userId: staff.id,
        name: staff.full_name,
      });
    } catch (err) {
      console.error('Erro no login da equipe:', err);
      setErrorMsg('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Identidade da Plataforma */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 to-sky-400 text-zinc-950 font-black text-xl flex items-center justify-center mx-auto shadow-lg shadow-blue-600/25">
            OSS
          </div>
          <h1 className="text-2xl font-black tracking-tight">Plataforma Jiu-Jitsu</h1>
          <p className="text-xs text-zinc-400">
            Acesse seu Passaporte Digital ou o Painel de Gestão
          </p>
        </div>

        {/* Cartão de Login */}
        <div className="bg-zinc-900/90 border border-blue-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
          {/* Seletor de Perfil */}
          <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setLoginMode('student');
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                loginMode === 'student'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <User className="w-4 h-4" /> Sou Aluno
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode('staff');
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                loginMode === 'staff'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Shield className="w-4 h-4" /> Equipe / Mestre
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 text-xs font-semibold text-center">
              {errorMsg}
            </div>
          )}

          {loginMode === 'student' ? (
            <form onSubmit={handleStudentLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                  Seu WhatsApp (com DDD)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-3.5 text-zinc-500" />
                  <input
                    type="tel"
                    required
                    placeholder="Ex: 86999990001"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                  PIN de Acesso (4 últimos dígitos do celular)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-3.5 text-zinc-500" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="••••"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white tracking-widest focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-black text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-blue-600/20"
              >
                {loading ? 'Entrando...' : 'Abrir Meu Passaporte'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleStaffLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Usuário</label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-3.5 text-zinc-500" />
                  <input
                    type="text"
                    required
                    placeholder="admin ou instrutor"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-zinc-500" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-white hover:bg-slate-200 text-zinc-950 disabled:opacity-50 font-black text-sm flex items-center justify-center gap-2 transition"
              >
                {loading ? 'Verificando...' : 'Acessar Painel Técnico'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};