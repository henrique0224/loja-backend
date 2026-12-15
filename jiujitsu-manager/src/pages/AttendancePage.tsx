import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Circle,
  Search,
  Award,
  AlertTriangle,
  QrCode,
} from 'lucide-react';
import { sql } from '../lib/db';
import type { StudentDashboard } from '../types/database';
import { BeltBadge } from '../components/BeltBadge';
import { QrScannerModal } from '../components/QrScannerModal';

interface ScanFeedback {
  type: 'success' | 'warning' | 'error';
  title: string;
  subtitle: string;
}

export const AttendancePage: React.FC = () => {
  const [students, setStudents] = useState<StudentDashboard[]>([]);
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<ScanFeedback | null>(null);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const rows = await sql`
        SELECT 
          v.*,
          EXISTS (
            SELECT 1 FROM attendances a 
            WHERE a.student_id = v.id AND a.attendance_date = CURRENT_DATE
          ) AS is_present_today
        FROM vw_students_dashboard v
        WHERE v.status IN ('active', 'scholarship')
        ORDER BY v.full_name ASC
      `;
      setStudents(rows as StudentDashboard[]);
    } catch (error) {
      console.error('Erro ao carregar chamada:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const toggleAttendance = async (
    student: StudentDashboard,
    method: 'manual' | 'qrcode' = 'manual'
  ) => {
    // Se vier do QR Code e o aluno já estiver presente hoje, não desmarca
    if (method === 'qrcode' && student.is_present_today) {
      return;
    }

    const newState = method === 'qrcode' ? true : !student.is_present_today;

    // Atualização otimista na interface (resposta instantânea no toque ou leitura)
    setStudents((prev) =>
      prev.map((s) =>
        s.id === student.id
          ? {
              ...s,
              is_present_today: newState,
              classes_since_last_promotion:
                Number(s.classes_since_last_promotion) + (newState ? 1 : -1),
            }
          : s
      )
    );

    try {
      if (newState) {
        await sql`
          INSERT INTO attendances (student_id, unit_id, attendance_date, check_in_method)
          SELECT id, unit_id, CURRENT_DATE, ${method}
          FROM students WHERE id = ${student.id}
          ON CONFLICT DO NOTHING
        `;
      } else {
        await sql`
          DELETE FROM attendances 
          WHERE student_id = ${student.id} AND attendance_date = CURRENT_DATE
        `;
      }
    } catch (error) {
      console.error('Erro ao salvar presença:', error);
      loadStudents(); // Reverte em caso de falha
    }
  };

  // Processa o QR Code lido pela câmera
  const handleQrDecoded = useCallback(
    async (token: string) => {
      const matchedStudent = students.find(
        (s) => s.qr_code_token === token || s.id === token
      );

      if (!matchedStudent) {
        setScanFeedback({
          type: 'error',
          title: 'QR Code não reconhecido',
          subtitle: 'Este código não pertence a nenhum aluno ativo.',
        });
        return;
      }

      const hasOverdue = Number(matchedStudent.overdue_payments_count) > 0;

      if (matchedStudent.is_present_today) {
        setScanFeedback({
          type: hasOverdue ? 'warning' : 'success',
          title: `${matchedStudent.full_name} já está presente hoje!`,
          subtitle: hasOverdue
            ? 'Atenção: possui mensalidade em atraso.'
            : `${matchedStudent.current_belt} · Presença já confirmada.`,
        });
        return;
      }

      await toggleAttendance(matchedStudent, 'qrcode');

      setScanFeedback({
        type: hasOverdue ? 'warning' : 'success',
        title: `Oss! Check-in de ${matchedStudent.full_name}`,
        subtitle: hasOverdue
          ? 'Presença registrada, mas consta mensalidade em atraso.'
          : `${matchedStudent.current_belt} · Presença confirmada via QR Code.`,
      });
    },
    [students]
  );

  // Esconde automaticamente o banner de aviso após 5 segundos
  useEffect(() => {
    if (!scanFeedback) return;
    const timer = setTimeout(() => setScanFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [scanFeedback]);

  const units = ['ALL', ...Array.from(new Set(students.map((s) => s.unit_name).filter(Boolean)))];

  const filteredStudents = students.filter((s) => {
    const matchesSearch = s.full_name.toLowerCase().includes(search.toLowerCase());
    const matchesUnit = unitFilter === 'ALL' || s.unit_name === unitFilter;
    return matchesSearch && matchesUnit;
  });

  const presentCount = filteredStudents.filter((s) => s.is_present_today).length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho, Botão de Scanner QR e Contador ao Vivo */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-zinc-950 text-white p-5 rounded-3xl border border-blue-500/30 shadow-lg">
        <div>
          <span className="text-xs font-black uppercase tracking-[0.2em] text-sky-400">
            Controle de Frequência
          </span>
          <h1 className="text-xl font-black mt-0.5">Chamada do Tatame</h1>
          <p className="text-xs text-zinc-400">
            Toque no card do aluno ou escaneie o Passaporte QR na entrada
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowScanner(true)}
            className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-md transition"
          >
            <QrCode className="w-5 h-5" /> Ler QR Code
          </button>

          <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-2xl text-right">
            <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold block">
              Presentes Hoje
            </span>
            <span className="text-2xl font-black text-white">
              {presentCount}{' '}
              <span className="text-sm font-normal text-zinc-400">/ {filteredStudents.length}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Banner de Feedback da Leitura QR */}
      {scanFeedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-sm ${
            scanFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : scanFeedback.type === 'warning'
              ? 'bg-amber-50 border-amber-400 text-amber-950'
              : 'bg-red-50 border-red-400 text-red-950'
          }`}
        >
          <div>
            <p className="font-black text-sm">{scanFeedback.title}</p>
            <p className="text-xs opacity-85">{scanFeedback.subtitle}</p>
          </div>
          <button
            onClick={() => setScanFeedback(null)}
            className="text-xs font-bold underline shrink-0"
          >
            Dispensar
          </button>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar aluno pelo nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <select
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700"
        >
          {units.map((u) => (
            <option key={u} value={u}>
              {u === 'ALL' ? 'Todas as Unidades' : u}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de Alunos */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Carregando lista de alunos...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredStudents.map((student) => {
            const readyForStripe = Number(student.classes_since_last_promotion) >= 30;
            const hasOverdue = Number(student.overdue_payments_count) > 0;

            return (
              <button
                key={student.id}
                onClick={() => toggleAttendance(student, 'manual')}
                className={`flex items-center justify-between p-4 rounded-2xl border text-left transition-all ${
                  student.is_present_today
                    ? 'bg-blue-50/80 border-blue-600 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{student.full_name}</span>
                    {hasOverdue && (
                      <span title="Mensalidade em atraso" className="text-red-600">
                        <AlertTriangle className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <BeltBadge belt={student.current_belt} stripes={student.current_stripes} />
                    <span className="text-xs text-slate-500">
                      {student.classes_since_last_promotion} treinos no grau
                    </span>
                    {readyForStripe && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        <Award className="w-3 h-3" /> Apto a grau
                      </span>
                    )}
                  </div>
                </div>

                <div className="ml-3">
                  {student.is_present_today ? (
                    <CheckCircle2 className="w-8 h-8 text-blue-600" />
                  ) : (
                    <Circle className="w-8 h-8 text-slate-300" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal da Câmera para Leitura de QR Code */}
      {showScanner && (
        <QrScannerModal
          onScanSuccess={handleQrDecoded}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};