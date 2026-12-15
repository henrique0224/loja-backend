import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Building2,
  Award,
  Search,
  MapPin,
  Phone,
  Plus,
  X,
  CheckCircle2,
  SlidersHorizontal,
  Trophy,
  Sparkles,
  Check,
} from 'lucide-react';
import { sql } from '../lib/db';
import { BeltBadge } from '../components/BeltBadge';

interface UnitItem {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
}

interface PlanItem {
  id: string;
  name: string;
  price: number;
}

interface ManagedStudent {
  id: string;
  full_name: string;
  phone: string | null;
  current_belt: string;
  current_stripes: number;
  billing_day: number;
  status: 'active' | 'inactive' | 'suspended' | 'scholarship';
  unit_id: string;
  unit_name: string;
  plan_name: string | null;
  monthly_fee: number;
  classes_since_last_promotion: number;
  total_classes: number;
}

interface CatalogBadge {
  id: string;
  name: string;
  rarity: string;
  points_reward: number;
}

interface CatalogBorder {
  id: string;
  name: string;
  rarity: string;
  css_gradient: string;
}

const BELT_OPTIONS = [
  'Branca',
  'Cinza e Branca',
  'Cinza',
  'Cinza e Preta',
  'Amarela e Branca',
  'Amarela',
  'Amarela e Preta',
  'Laranja e Branca',
  'Laranja',
  'Laranja e Preta',
  'Verde e Branca',
  'Verde',
  'Verde e Preta',
  'Azul',
  'Roxa',
  'Marrom',
  'Preta',
  'Coral',
  'Vermelha',
];

const DEFAULT_POINTS_BY_PLACEMENT: Record<string, number> = {
  gold: 90,
  silver: 50,
  bronze: 20,
  participation: 10,
};

export const ManagementPage: React.FC = () => {
  const [subTab, setSubTab] = useState<'students' | 'units'>('students');
  const [students, setStudents] = useState<ManagedStudent[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [catalogBadges, setCatalogBadges] = useState<CatalogBadge[]>([]);
  const [catalogBorders, setCatalogBorders] = useState<CatalogBorder[]>([]);
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Modais existentes
  const [showNewStudentModal, setShowNewStudentModal] = useState(false);
  const [showNewUnitModal, setShowNewUnitModal] = useState(false);
  const [promoteModalStudent, setPromoteModalStudent] = useState<ManagedStudent | null>(null);

  // Novos Modais: Pódio e Conquistas/Molduras
  const [showPodiumModal, setShowPodiumModal] = useState(false);
  const [rewardsModalStudent, setRewardsModalStudent] = useState<ManagedStudent | null>(null);
  const [unlockedBadgeIds, setUnlockedBadgeIds] = useState<string[]>([]);
  const [unlockedBorderIds, setUnlockedBorderIds] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);

  // Formulário Novo Aluno
  const [studentForm, setStudentForm] = useState({
    full_name: '',
    phone: '',
    birth_date: '',
    unit_id: '',
    plan_id: '',
    current_belt: 'Branca',
    current_stripes: 0,
    billing_day: 10,
    custom_price: '',
    guardian_name: '',
    guardian_phone: '',
    generate_first_payment: true,
  });

  // Formulário Nova Unidade
  const [unitForm, setUnitForm] = useState({
    name: '',
    address: '',
    phone: '',
  });

  // Formulário Promoção
  const [promotionForm, setPromotionForm] = useState({
    belt: 'Branca',
    stripes: 0,
    status: 'active' as ManagedStudent['status'],
    notes: '',
  });

  // Formulário Lançamento de Pódio
  const [podiumForm, setPodiumForm] = useState({
    student_id: '',
    event_name: '',
    division: 'Peso · Gi',
    placement: 'gold' as 'gold' | 'silver' | 'bronze' | 'participation',
    points_earned: 90,
    event_date: new Date().toISOString().split('T')[0],
    grant_champion_rewards: true,
  });

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [studentsRows, unitsRows, plansRows, badgesRows, bordersRows] = await Promise.all([
        sql`
          SELECT 
            v.id,
            v.full_name,
            v.phone,
            v.current_belt,
            v.current_stripes,
            s.billing_day,
            v.status,
            s.unit_id,
            v.unit_name,
            v.plan_name,
            v.monthly_fee::float,
            v.classes_since_last_promotion,
            v.total_classes
          FROM vw_students_dashboard v
          JOIN students s ON s.id = v.id
          ORDER BY v.full_name ASC
        `,
        sql`SELECT id, name, address, phone, active FROM units ORDER BY name ASC`,
        sql`SELECT id, name, price::float FROM plans WHERE active = TRUE ORDER BY price DESC`,
        sql`SELECT id, name, rarity, points_reward FROM badges ORDER BY points_reward ASC`,
        sql`SELECT id, name, rarity, css_gradient FROM avatar_borders ORDER BY created_at ASC`,
      ]);

      setStudents(studentsRows as ManagedStudent[]);
      setUnits(unitsRows as UnitItem[]);
      setPlans(plansRows as PlanItem[]);
      setCatalogBadges(badgesRows as CatalogBadge[]);
      setCatalogBorders(bordersRows as CatalogBorder[]);

      if (unitsRows.length > 0 && !studentForm.unit_id) {
        setStudentForm((prev) => ({ ...prev, unit_id: unitsRows[0].id }));
      }
      if (plansRows.length > 0 && !studentForm.plan_id) {
        setStudentForm((prev) => ({ ...prev, plan_id: plansRows[0].id }));
      }
      if (studentsRows.length > 0 && !podiumForm.student_id) {
        setPodiumForm((prev) => ({ ...prev, student_id: studentsRows[0].id }));
      }
    } catch (err) {
      console.error('Erro ao carregar dados de gestão:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // =========================================================================
  // 1. CADASTRAR NOVO ALUNO + PRIMEIRA COBRANÇA
  // =========================================================================
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.full_name.trim() || !studentForm.unit_id) return;
    setSaving(true);

    try {
      const selectedPlan = plans.find((p) => p.id === studentForm.plan_id);
      const customPriceNumber =
        studentForm.custom_price.trim() !== '' ? Number(studentForm.custom_price) : null;
      const finalFee = customPriceNumber !== null ? customPriceNumber : selectedPlan?.price ?? 0;
      const isScholarship = finalFee === 0;

      const [createdStudent] = await sql`
        INSERT INTO students (
          unit_id, plan_id, full_name, phone, birth_date, guardian_name, guardian_phone,
          current_belt, current_stripes, billing_day, custom_price, status
        ) VALUES (
          ${studentForm.unit_id},
          ${studentForm.plan_id || null},
          ${studentForm.full_name.trim()},
          ${studentForm.phone.trim() || null},
          ${studentForm.birth_date || null},
          ${studentForm.guardian_name.trim() || null},
          ${studentForm.guardian_phone.trim() || null},
          ${studentForm.current_belt},
          ${Number(studentForm.current_stripes)},
          ${Number(studentForm.billing_day)},
          ${customPriceNumber},
          ${isScholarship ? 'scholarship' : 'active'}
        )
        RETURNING id
      `;

      if (studentForm.generate_first_payment && finalFee > 0 && createdStudent?.id) {
        await sql`
          INSERT INTO payments (
            student_id, unit_id, plan_id, reference_month, due_date, amount, status
          ) VALUES (
            ${createdStudent.id},
            ${studentForm.unit_id},
            ${studentForm.plan_id || null},
            DATE_TRUNC('month', CURRENT_DATE)::date,
            (DATE_TRUNC('month', CURRENT_DATE) + (${Number(studentForm.billing_day)} - 1) * INTERVAL '1 day')::date,
            ${finalFee},
            'pending'
          )
        `;
      }

      if (createdStudent?.id) {
        await sql`
          INSERT INTO student_badges (student_id, badge_id, is_featured)
          SELECT ${createdStudent.id}, id, TRUE
          FROM badges WHERE name = 'Primeiro Rola' LIMIT 1
          ON CONFLICT DO NOTHING
        `;
      }

      setShowNewStudentModal(false);
      setStudentForm({
        full_name: '',
        phone: '',
        birth_date: '',
        unit_id: units[0]?.id || '',
        plan_id: plans[0]?.id || '',
        current_belt: 'Branca',
        current_stripes: 0,
        billing_day: 10,
        custom_price: '',
        guardian_name: '',
        guardian_phone: '',
        generate_first_payment: true,
      });
      await loadAllData();
    } catch (err) {
      console.error('Erro ao matricular aluno:', err);
      alert('Não foi possível salvar a matrícula.');
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 2. GRADUAÇÃO (FAIXA E GRAUS)
  // =========================================================================
  const openPromotionModal = (student: ManagedStudent) => {
    setPromoteModalStudent(student);
    setPromotionForm({
      belt: student.current_belt,
      stripes: student.current_stripes,
      status: student.status,
      notes: '',
    });
  };

  const handleSavePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoteModalStudent) return;
    setSaving(true);

    const beltOrStripeChanged =
      promotionForm.belt !== promoteModalStudent.current_belt ||
      Number(promotionForm.stripes) !== promoteModalStudent.current_stripes;

    try {
      await sql`
        UPDATE students
        SET 
          current_belt = ${promotionForm.belt},
          current_stripes = ${Number(promotionForm.stripes)},
          status = ${promotionForm.status},
          last_promotion_date = CASE WHEN ${beltOrStripeChanged} THEN CURRENT_DATE ELSE last_promotion_date END
        WHERE id = ${promoteModalStudent.id}
      `;

      if (beltOrStripeChanged) {
        await sql`
          INSERT INTO belt_history (
            student_id, belt, stripes, promoted_at, classes_count_at_promotion, notes
          ) VALUES (
            ${promoteModalStudent.id},
            ${promotionForm.belt},
            ${Number(promotionForm.stripes)},
            CURRENT_DATE,
            ${Number(promoteModalStudent.classes_since_last_promotion)},
            ${promotionForm.notes.trim() || null}
          )
        `;
      }

      setPromoteModalStudent(null);
      await loadAllData();
    } catch (err) {
      console.error('Erro ao atualizar graduação:', err);
      alert('Erro ao salvar graduação.');
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 3. LANÇAMENTO DE PÓDIO NO RANKING DE COMPETIÇÕES
  // =========================================================================
  const openPodiumForStudent = (studentId?: string) => {
    setPodiumForm({
      student_id: studentId || students[0]?.id || '',
      event_name: '',
      division: 'Peso · Gi',
      placement: 'gold',
      points_earned: 90,
      event_date: new Date().toISOString().split('T')[0],
      grant_champion_rewards: true,
    });
    setShowPodiumModal(true);
  };

  const handleSavePodium = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podiumForm.student_id || !podiumForm.event_name.trim()) return;
    setSaving(true);

    try {
      await sql`
        INSERT INTO competition_results (
          student_id, event_name, division, placement, points_earned, event_date
        ) VALUES (
          ${podiumForm.student_id},
          ${podiumForm.event_name.trim()},
          ${podiumForm.division.trim() || 'Categoria'},
          ${podiumForm.placement},
          ${Number(podiumForm.points_earned)},
          ${podiumForm.event_date}
        )
      `;

      // Se conquistou Ouro e o checkbox estiver ativo, libera insígnia e moldura lendária automaticamente
      if (podiumForm.placement === 'gold' && podiumForm.grant_champion_rewards) {
        await sql`
          INSERT INTO student_badges (student_id, badge_id, is_featured, custom_subtitle)
          SELECT ${podiumForm.student_id}, id, TRUE, ${podiumForm.event_name.trim()}
          FROM badges WHERE name = 'Rei do Tatame' LIMIT 1
          ON CONFLICT DO NOTHING
        `;
        await sql`
          INSERT INTO student_borders (student_id, border_id)
          SELECT ${podiumForm.student_id}, id
          FROM avatar_borders WHERE name = 'Lenda do Pódio' LIMIT 1
          ON CONFLICT DO NOTHING
        `;
      }

      setShowPodiumModal(false);
      alert('Pódio registrado com sucesso no ranking!');
    } catch (err) {
      console.error('Erro ao registrar pódio:', err);
      alert('Não foi possível salvar o resultado.');
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 4. LIBERAR / REVOGAR INSÍGNIAS E MOLDURAS COM 1 CLIQUE
  // =========================================================================
  const openRewardsModal = async (student: ManagedStudent) => {
    setRewardsModalStudent(student);
    try {
      const [bRows, borRows] = await Promise.all([
        sql`SELECT badge_id FROM student_badges WHERE student_id = ${student.id}`,
        sql`SELECT border_id FROM student_borders WHERE student_id = ${student.id}`,
      ]);
      setUnlockedBadgeIds(bRows.map((r: any) => r.badge_id));
      setUnlockedBorderIds(borRows.map((r: any) => r.border_id));
    } catch (err) {
      console.error('Erro ao carregar conquistas do aluno:', err);
    }
  };

  const toggleStudentBadge = async (badgeId: string) => {
    if (!rewardsModalStudent) return;
    const hasBadge = unlockedBadgeIds.includes(badgeId);

    // Atualização otimista
    setUnlockedBadgeIds((prev) =>
      hasBadge ? prev.filter((id) => id !== badgeId) : [...prev, badgeId]
    );

    try {
      if (hasBadge) {
        await sql`
          DELETE FROM student_badges 
          WHERE student_id = ${rewardsModalStudent.id} AND badge_id = ${badgeId}
        `;
      } else {
        await sql`
          INSERT INTO student_badges (student_id, badge_id, is_featured)
          VALUES (${rewardsModalStudent.id}, ${badgeId}, TRUE)
          ON CONFLICT DO NOTHING
        `;
      }
    } catch (err) {
      console.error('Erro ao alternar insígnia:', err);
    }
  };

  const toggleStudentBorder = async (borderId: string) => {
    if (!rewardsModalStudent) return;
    const hasBorder = unlockedBorderIds.includes(borderId);

    setUnlockedBorderIds((prev) =>
      hasBorder ? prev.filter((id) => id !== borderId) : [...prev, borderId]
    );

    try {
      if (hasBorder) {
        await sql`
          DELETE FROM student_borders 
          WHERE student_id = ${rewardsModalStudent.id} AND border_id = ${borderId}
        `;
      } else {
        await sql`
          INSERT INTO student_borders (student_id, border_id)
          VALUES (${rewardsModalStudent.id}, ${borderId})
          ON CONFLICT DO NOTHING
        `;
      }
    } catch (err) {
      console.error('Erro ao alternar moldura:', err);
    }
  };

  // =========================================================================
  // 5. POLOS / UNIDADES
  // =========================================================================
  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitForm.name.trim()) return;
    setSaving(true);

    try {
      await sql`
        INSERT INTO units (name, address, phone, active)
        VALUES (${unitForm.name.trim()}, ${unitForm.address.trim() || null}, ${unitForm.phone.trim() || null}, TRUE)
      `;
      setShowNewUnitModal(false);
      setUnitForm({ name: '', address: '', phone: '' });
      await loadAllData();
    } catch (err) {
      console.error('Erro ao criar unidade:', err);
      alert('Erro ao salvar polo de treino.');
    } finally {
      setSaving(false);
    }
  };

  const toggleUnitStatus = async (unit: UnitItem) => {
    try {
      await sql`UPDATE units SET active = ${!unit.active} WHERE id = ${unit.id}`;
      await loadAllData();
    } catch (err) {
      console.error('Erro ao alterar status da unidade:', err);
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchesSearch = s.full_name.toLowerCase().includes(search.toLowerCase());
    const matchesUnit = unitFilter === 'ALL' || s.unit_id === unitFilter;
    return matchesSearch && matchesUnit;
  });

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Ações Rápidas */}
      <div className="bg-zinc-950 text-white p-6 rounded-3xl border border-blue-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
        <div>
          <span className="text-xs font-black uppercase tracking-[0.2em] text-sky-400">
            Administração
          </span>
          <h1 className="text-2xl font-black tracking-tight mt-0.5">
            Matrículas, Graduações e Pódios
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Gerencie alunos, lance resultados de campeonatos e libere conquistas especiais
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => openPodiumForStudent()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-blue-500/40 text-sky-300 text-sm font-bold transition"
          >
            <Trophy className="w-4 h-4 text-sky-400" /> Lançar Pódio
          </button>
          <button
            onClick={() => setShowNewUnitModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white text-sm font-bold transition"
          >
            <Building2 className="w-4 h-4 text-slate-300" /> Novo Polo
          </button>
          <button
            onClick={() => setShowNewStudentModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-md transition"
          >
            <UserPlus className="w-4 h-4" /> Matricular Aluno
          </button>
        </div>
      </div>

      {/* Sub-navegação: Alunos vs Polos */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setSubTab('students')}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition ${
            subTab === 'students'
              ? 'bg-zinc-950 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Alunos ({students.length})
        </button>
        <button
          onClick={() => setSubTab('units')}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition ${
            subTab === 'units'
              ? 'bg-zinc-950 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Polos / Unidades ({units.length})
        </button>
      </div>

      {/* =====================================================================
          ABA 1: LISTA DE ALUNOS
      ===================================================================== */}
      {subTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Filtrar aluno por nome..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
            >
              <option value="ALL">Todos os Polos</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            {loading ? (
              <div className="p-8 text-center text-slate-500">Carregando cadastros...</div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-slate-500 font-medium">Nenhum aluno encontrado.</p>
                <button
                  onClick={() => setShowNewStudentModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" /> Cadastrar Primeiro Aluno
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="p-4">Atleta</th>
                      <th className="p-4">Graduação</th>
                      <th className="p-4">Polo</th>
                      <th className="p-4">Treinos</th>
                      <th className="p-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/80">
                        <td className="p-4">
                          <div className="font-bold text-slate-900">{st.full_name}</div>
                          {st.phone && <div className="text-xs text-slate-500">{st.phone}</div>}
                        </td>
                        <td className="p-4">
                          <BeltBadge belt={st.current_belt} stripes={st.current_stripes} />
                        </td>
                        <td className="p-4 text-slate-700 font-medium">{st.unit_name}</td>
                        <td className="p-4">
                          <span className="font-bold text-slate-900">
                            {st.classes_since_last_promotion}
                          </span>{' '}
                          <span className="text-xs text-slate-500">
                            no grau ({st.total_classes} total)
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              onClick={() => openPodiumForStudent(st.id)}
                              title="Registrar pódio de competição"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-sky-300 text-xs font-bold transition"
                            >
                              <Trophy className="w-3.5 h-3.5" /> Pódio
                            </button>
                            <button
                              onClick={() => openRewardsModal(st)}
                              title="Liberar insígnias e molduras"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition"
                            >
                              <Sparkles className="w-3.5 h-3.5" /> Conquistas
                            </button>
                            <button
                              onClick={() => openPromotionModal(st)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                            >
                              <Award className="w-3.5 h-3.5" /> Graduar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          ABA 2: LISTA DE POLOS / UNIDADES
      ===================================================================== */}
      {subTab === 'units' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {units.map((unit) => (
            <div
              key={unit.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-xs"
            >
              <div className="space-y-2">
                <span
                  className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    unit.active ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {unit.active ? 'Polo Ativo' : 'Inativo'}
                </span>
                <h3 className="text-lg font-black text-slate-900">{unit.name}</h3>
                {unit.address && (
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" /> {unit.address}
                  </p>
                )}
                {unit.phone && (
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-blue-600 shrink-0" /> {unit.phone}
                  </p>
                )}
              </div>

              <button
                onClick={() => toggleUnitStatus(unit)}
                className="w-full py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
              >
                {unit.active ? 'Desativar Polo' : 'Reativar Polo'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* =====================================================================
          MODAL: LANÇAR PÓDIO DE COMPETIÇÃO
      ===================================================================== */}
      {showPodiumModal && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="bg-zinc-950 text-white border border-blue-500/40 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 text-sky-400 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black">Lançar Pódio</h2>
                  <p className="text-xs text-zinc-400">Soma pontos direto no Ranking da Equipe</p>
                </div>
              </div>
              <button
                onClick={() => setShowPodiumModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePodium} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Atleta *</label>
                <select
                  required
                  value={podiumForm.student_id}
                  onChange={(e) => setPodiumForm({ ...podiumForm, student_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.current_belt})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Nome do Campeonato / Etapa *
                </label>
                <input
                  required
                  type="text"
                  placeholder="Ex: 2ª Etapa Circuito Estadual"
                  value={podiumForm.event_name}
                  onChange={(e) => setPodiumForm({ ...podiumForm, event_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">
                    Categoria / Divisão
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Peso Médio · Gi"
                    value={podiumForm.division}
                    onChange={(e) => setPodiumForm({ ...podiumForm, division: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">Data</label>
                  <input
                    type="date"
                    value={podiumForm.event_date}
                    onChange={(e) => setPodiumForm({ ...podiumForm, event_date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-zinc-300 mb-1">Colocação</label>
                  <select
                    value={podiumForm.placement}
                    onChange={(e) => {
                      const newPlacement = e.target.value as any;
                      setPodiumForm({
                        ...podiumForm,
                        placement: newPlacement,
                        points_earned: DEFAULT_POINTS_BY_PLACEMENT[newPlacement] ?? 10,
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                  >
                    <option value="gold">🥇 Ouro (1º Lugar)</option>
                    <option value="silver">🥈 Prata (2º Lugar)</option>
                    <option value="bronze">🥉 Bronze (3º Lugar)</option>
                    <option value="participation">🥋 Participação</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">Pontos</label>
                  <input
                    type="number"
                    min={0}
                    value={podiumForm.points_earned}
                    onChange={(e) =>
                      setPodiumForm({ ...podiumForm, points_earned: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-sky-400 font-black"
                  />
                </div>
              </div>

              {podiumForm.placement === 'gold' && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-blue-950/60 border border-blue-500/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={podiumForm.grant_champion_rewards}
                    onChange={(e) =>
                      setPodiumForm({ ...podiumForm, grant_champion_rewards: e.target.checked })
                    }
                    className="w-4 h-4 accent-blue-500"
                  />
                  <span className="text-xs font-semibold text-sky-200">
                    Desbloquear automaticamente a insígnia <strong>Rei do Tatame</strong> e a
                    moldura <strong>Lenda do Pódio</strong>
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPodiumModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-zinc-700 font-bold text-zinc-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  {saving ? 'Salvando...' : 'Registrar Pódio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: LIBERAR INSÍGNIAS E MOLDURAS COM 1 CLIQUE
      ===================================================================== */}
      {rewardsModalStudent && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-zinc-950 text-white border border-blue-500/40 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-black flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-sky-400" /> Conquistas & Molduras
                </h2>
                <p className="text-xs text-zinc-400">
                  Toque para liberar ou remover do perfil de{' '}
                  <strong className="text-white">{rewardsModalStudent.full_name}</strong>
                </p>
              </div>
              <button
                onClick={() => setRewardsModalStudent(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Lista de Insígnias */}
            <div className="space-y-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-sky-400 block">
                Insígnias do Tatame
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {catalogBadges.map((b) => {
                  const active = unlockedBadgeIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => toggleStudentBadge(b.id)}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition ${
                        active
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold">{b.name}</p>
                        <span className="text-[10px] text-zinc-400">
                          {b.rarity} · +{b.points_reward} XP
                        </span>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          active ? 'bg-blue-600 text-white' : 'bg-zinc-800 text-zinc-600'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lista de Molduras */}
            <div className="space-y-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-sky-400 block">
                Molduras Desbloqueáveis
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {catalogBorders.map((bor) => {
                  const isDefault = bor.rarity === 'Comum';
                  const active = isDefault || unlockedBorderIds.includes(bor.id);
                  return (
                    <button
                      key={bor.id}
                      type="button"
                      disabled={isDefault}
                      onClick={() => toggleStudentBorder(bor.id)}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition ${
                        active
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      } ${isDefault ? 'opacity-75 cursor-default' : ''}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-lg bg-gradient-to-tr ${bor.css_gradient} shrink-0`}
                        />
                        <div>
                          <p className="text-xs font-bold">{bor.name}</p>
                          <span className="text-[10px] text-zinc-400">
                            {isDefault ? 'Padrão (Todos têm)' : bor.rarity}
                          </span>
                        </div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          active ? 'bg-blue-600 text-white' : 'bg-zinc-800 text-zinc-600'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setRewardsModalStudent(null)}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: MATRICULAR NOVO ALUNO
      ===================================================================== */}
      {showNewStudentModal && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-black text-slate-900">Nova Matrícula</h2>
              </div>
              <button
                onClick={() => setShowNewStudentModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome Completo do Aluno *
                </label>
                <input
                  required
                  type="text"
                  placeholder="Ex: Lucas Mendes"
                  value={studentForm.full_name}
                  onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp / Telefone
                  </label>
                  <input
                    type="text"
                    placeholder="86999990000"
                    value={studentForm.phone}
                    onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Data de Nascimento
                  </label>
                  <input
                    type="date"
                    value={studentForm.birth_date}
                    onChange={(e) => setStudentForm({ ...studentForm, birth_date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Polo de Treino *
                  </label>
                  <select
                    required
                    value={studentForm.unit_id}
                    onChange={(e) => setStudentForm({ ...studentForm, unit_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Plano Financeiro
                  </label>
                  <select
                    value={studentForm.plan_id}
                    onChange={(e) => setStudentForm({ ...studentForm, plan_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.price === 0 ? 'Isento' : `R$ ${p.price.toFixed(2)}`})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Faixa Inicial</label>
                  <select
                    value={studentForm.current_belt}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, current_belt: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    {BELT_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Graus</label>
                  <select
                    value={studentForm.current_stripes}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, current_stripes: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    {[0, 1, 2, 3, 4].map((g) => (
                      <option key={g} value={g}>
                        {g}º grau
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Dia de Vencimento
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={studentForm.billing_day}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, billing_day: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Valor Customizado (Opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 90.00"
                    value={studentForm.custom_price}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, custom_price: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-blue-50 border border-blue-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentForm.generate_first_payment}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, generate_first_payment: e.target.checked })
                  }
                  className="w-4 h-4 accent-blue-600"
                />
                <span className="text-xs font-bold text-blue-950">
                  Gerar automaticamente a mensalidade deste mês no Financeiro
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewStudentModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Salvando...' : 'Concluir Matrícula'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: GRADUAR / EDITAR FAIXA E GRAUS
      ===================================================================== */}
      {promoteModalStudent && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Graduação e Status</h2>
                <p className="text-xs text-slate-500">{promoteModalStudent.full_name}</p>
              </div>
              <button
                onClick={() => setPromoteModalStudent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePromotion} className="space-y-4 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Faixa</label>
                  <select
                    value={promotionForm.belt}
                    onChange={(e) => setPromotionForm({ ...promotionForm, belt: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    {BELT_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Graus</label>
                  <select
                    value={promotionForm.stripes}
                    onChange={(e) =>
                      setPromotionForm({ ...promotionForm, stripes: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        {g}º grau
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Situação da Matrícula
                </label>
                <select
                  value={promotionForm.status}
                  onChange={(e) =>
                    setPromotionForm({
                      ...promotionForm,
                      status: e.target.value as ManagedStudent['status'],
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="active">Ativo</option>
                  <option value="scholarship">Bolsa / Projeto Social</option>
                  <option value="suspended">Trancado / Suspenso</option>
                  <option value="inactive">Inativo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Observação da Graduação (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Exame de faixa Dezembro 2026"
                  value={promotionForm.notes}
                  onChange={(e) => setPromotionForm({ ...promotionForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPromoteModalStudent(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold flex items-center gap-2"
                >
                  <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                  {saving ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: CADASTRAR NOVO POLO
      ===================================================================== */}
      {showNewUnitModal && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-zinc-950 text-sky-400 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-black text-slate-900">Novo Polo de Treino</h2>
              </div>
              <button
                onClick={() => setShowNewUnitModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUnit} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome do Polo / CT *
                </label>
                <input
                  required
                  type="text"
                  placeholder="Ex: CT Zona Leste"
                  value={unitForm.name}
                  onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Endereço</label>
                <input
                  type="text"
                  placeholder="Rua, bairro, referência..."
                  value={unitForm.address}
                  onChange={(e) => setUnitForm({ ...unitForm, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Telefone / Responsável
                </label>
                <input
                  type="text"
                  placeholder="86999990000"
                  value={unitForm.phone}
                  onChange={(e) => setUnitForm({ ...unitForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewUnitModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  {saving ? 'Salvando...' : 'Cadastrar Polo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};