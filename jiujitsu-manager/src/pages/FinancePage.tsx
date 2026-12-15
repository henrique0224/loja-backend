import React, { useEffect, useState } from 'react';
import {
  DollarSign,
  Check,
  MessageCircle,
  Clock,
  AlertCircle,
  CalendarPlus,
  Search,
} from 'lucide-react';
import { sql } from '../lib/db';
import type { PaymentRecord } from '../types/database';

export const FinancePage: React.FC = () => {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'pending' | 'overdue' | 'paid'>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Define por padrão o mês seguinte no formato YYYY-MM (ex: "2027-01")
  const getNextMonthDefault = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const year = next.getFullYear();
    const month = String(next.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  const [targetMonth, setTargetMonth] = useState<string>(getNextMonthDefault);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const rows = await sql`
        SELECT 
          p.id,
          p.student_id,
          s.full_name AS student_name,
          s.phone AS student_phone,
          u.name AS unit_name,
          p.reference_month::text,
          p.due_date::text,
          p.final_amount::float,
          CASE 
            WHEN p.status = 'pending' AND p.due_date < CURRENT_DATE THEN 'overdue'
            ELSE p.status
          END AS status,
          p.payment_method
        FROM payments p
        JOIN students s ON s.id = p.student_id
        JOIN units u ON u.id = p.unit_id
        ORDER BY p.due_date ASC, s.full_name ASC
      `;
      setPayments(rows as PaymentRecord[]);
    } catch (error) {
      console.error('Erro ao carregar financeiro:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  // =========================================================================
  // GERAÇÃO DE MENSALIDADES EM LOTE (SEM DUPLICAR QUEM JÁ TEM PARCELA NO MÊS)
  // =========================================================================
  const handleBatchGenerate = async () => {
    if (!targetMonth) return;
    const referenceDate = `${targetMonth}-01`; // Ex: '2027-01-01'

    const [yearStr, monthStr] = targetMonth.split('-');
    const formattedLabel = `${monthStr}/${yearStr}`;

    const confirmed = window.confirm(
      `Deseja gerar as mensalidades referentes a ${formattedLabel} para todos os alunos ativos que ainda não possuem cobrança neste mês?`
    );
    if (!confirmed) return;

    setGenerating(true);
    try {
      const insertedRows = await sql`
        INSERT INTO payments (
          student_id,
          unit_id,
          plan_id,
          reference_month,
          due_date,
          amount,
          status
        )
        SELECT 
          s.id,
          s.unit_id,
          s.plan_id,
          ${referenceDate}::date,
          (${referenceDate}::date + (LEAST(GREATEST(s.billing_day, 1), 28) - 1) * INTERVAL '1 day')::date,
          COALESCE(s.custom_price, pl.price, 0),
          'pending'
        FROM students s
        LEFT JOIN plans pl ON pl.id = s.plan_id
        WHERE s.status = 'active'
          AND COALESCE(s.custom_price, pl.price, 0) > 0
          AND NOT EXISTS (
            SELECT 1 
            FROM payments existing
            WHERE existing.student_id = s.id
              AND existing.reference_month = ${referenceDate}::date
              AND existing.status <> 'canceled'
          )
        RETURNING id
      `;

      const count = insertedRows.length;
      if (count > 0) {
        alert(`${count} mensalidade(s) gerada(s) com sucesso para ${formattedLabel}!`);
      } else {
        alert(`Todos os alunos ativos já possuem mensalidade gerada para ${formattedLabel}.`);
      }

      await loadPayments();
    } catch (error) {
      console.error('Erro ao gerar mensalidades em lote:', error);
      alert('Não foi possível gerar as mensalidades em lote. Verifique a conexão com o banco.');
    } finally {
      setGenerating(false);
    }
  };

  const markAsPaid = async (payment: PaymentRecord) => {
    try {
      await sql`
        UPDATE payments 
        SET status = 'paid', paid_at = NOW(), payment_method = 'pix'
        WHERE id = ${payment.id}
      `;
      await loadPayments();
    } catch (error) {
      console.error('Erro ao dar baixa:', error);
    }
  };

  const openWhatsAppReminder = (payment: PaymentRecord) => {
    if (!payment.student_phone) return alert('Aluno sem telefone cadastrado.');
    const cleanPhone = payment.student_phone.replace(/\D/g, '');
    const formattedAmount = payment.final_amount.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
    const dueDateFormatted = new Date(`${payment.due_date}T12:00:00`).toLocaleDateString('pt-BR');
    const text = encodeURIComponent(
      `Oss, ${payment.student_name.split(' ')[0]}! Tudo bem? Passando para lembrar da sua mensalidade do Jiu-Jitsu no valor de ${formattedAmount} (vencimento ${dueDateFormatted}). Qualquer dúvida estamos à disposição!`
    );
    window.open(`https://wa.me/55${cleanPhone}?text=${text}`, '_blank');
  };

  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((acc, p) => acc + p.final_amount, 0);

  const totalPending = payments
    .filter((p) => p.status === 'pending')
    .reduce((acc, p) => acc + p.final_amount, 0);

  const totalOverdue = payments
    .filter((p) => p.status === 'overdue')
    .reduce((acc, p) => acc + p.final_amount, 0);

  const filtered = payments.filter((p) => {
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    const matchesSearch = p.student_name.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Cabeçalho com Gerador de Mensalidades em Lote */}
      <div className="bg-zinc-950 text-white p-6 rounded-3xl border border-blue-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
        <div>
          <span className="text-xs font-black uppercase tracking-[0.2em] text-sky-400">
            Controle Financeiro
          </span>
          <h1 className="text-2xl font-black tracking-tight mt-0.5">
            Mensalidades e Cobranças
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Gere cobranças mensais em lote sem duplicar alunos que já possuem parcela aberta
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 bg-zinc-900/90 p-2.5 rounded-2xl border border-zinc-800">
          <div className="px-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Mês de Referência
            </label>
            <input
              type="month"
              value={targetMonth}
              onChange={(e) => setTargetMonth(e.target.value)}
              className="bg-transparent text-sm font-bold text-white focus:outline-none [color-scheme:dark]"
            />
          </div>

          <button
            onClick={handleBatchGenerate}
            disabled={generating || !targetMonth}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-bold shadow-md transition"
          >
            <CalendarPlus className="w-4 h-4" />
            {generating ? 'Gerando...' : 'Gerar Lote'}
          </button>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-sm font-bold">Recebido</span>
            <DollarSign className="w-5 h-5" />
          </div>
          <p className="text-2xl font-black text-slate-900">
            {totalPaid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-sm font-bold">A Vencer</span>
            <Clock className="w-5 h-5" />
          </div>
          <p className="text-2xl font-black text-slate-900">
            {totalPending.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-red-600 mb-2">
            <span className="text-sm font-bold">Em Atraso</span>
            <AlertCircle className="w-5 h-5" />
          </div>
          <p className="text-2xl font-black text-red-600">
            {totalOverdue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
        </div>
      </div>

      {/* Barra de Busca e Filtros Rápidos */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'Todos' },
            { key: 'overdue', label: 'Atrasados' },
            { key: 'pending', label: 'A Vencer' },
            { key: 'paid', label: 'Pagos' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key as 'ALL' | 'pending' | 'overdue' | 'paid')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition ${
                statusFilter === tab.key
                  ? 'bg-zinc-950 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar aluno..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Tabela de Mensalidades */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Carregando movimentações...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            Nenhuma mensalidade encontrada para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="p-4">Aluno</th>
                  <th className="p-4">Unidade</th>
                  <th className="p-4">Referência</th>
                  <th className="p-4">Vencimento</th>
                  <th className="p-4">Valor</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const refFormatted = new Date(`${item.reference_month}T12:00:00`).toLocaleDateString(
                    'pt-BR',
                    { month: '2-digit', year: 'numeric' }
                  );
                  const dueFormatted = new Date(`${item.due_date}T12:00:00`).toLocaleDateString(
                    'pt-BR'
                  );

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="p-4 font-bold text-slate-900">{item.student_name}</td>
                      <td className="p-4 text-slate-600">{item.unit_name}</td>
                      <td className="p-4 font-semibold text-slate-600">{refFormatted}</td>
                      <td className="p-4 text-slate-600">{dueFormatted}</td>
                      <td className="p-4 font-black text-slate-900">
                        {item.final_amount.toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })}
                      </td>
                      <td className="p-4">
                        {item.status === 'paid' && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                            Pago
                          </span>
                        )}
                        {item.status === 'pending' && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                            A Vencer
                          </span>
                        )}
                        {item.status === 'overdue' && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800">
                            Atrasado
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right space-x-2">
                        {item.status !== 'paid' && (
                          <>
                            <button
                              onClick={() => openWhatsAppReminder(item)}
                              title="Cobrar no WhatsApp"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Cobrar
                            </button>
                            <button
                              onClick={() => markAsPaid(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-950 text-white text-xs font-bold hover:bg-zinc-800 transition"
                            >
                              <Check className="w-3.5 h-3.5 text-sky-400" /> Baixar
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};