import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ShieldCheck,
  Crown,
  Flame,
  Zap,
  Target,
  Swords,
  QrCode,
  ArrowLeft,
  Camera,
  Lock,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Trophy,
  Medal,
} from 'lucide-react';
import { sql } from '../lib/db';
import { BeltBadge } from '../components/BeltBadge';

interface BorderItem {
  id: string;
  name: string;
  css_gradient: string;
  rarity: 'Comum' | 'Rara' | 'Épica' | 'Lendária';
  unlock_rule: string;
  unlocked: boolean;
}

interface BadgeItem {
  id: string;
  name: string;
  description: string;
  icon_name: string;
  rarity: 'Comum' | 'Rara' | 'Épica' | 'Lendária';
  points_reward: number;
  earned: boolean;
  custom_subtitle?: string;
}

interface CompetitionResult {
  id: string;
  event_name: string;
  division: string;
  placement: 'gold' | 'silver' | 'bronze' | 'participation';
  points_earned: number;
  event_date: string;
}

interface RankingSummary {
  rank_position: number;
  competition_points: number;
  gold_count: number;
  silver_count: number;
  bronze_count: number;
}

interface TopCompetitor {
  student_id: string;
  full_name: string;
  current_belt: string;
  competition_points: number;
  rank_position: number;
}

interface StudentProfileData {
  id: string;
  full_name: string;
  current_belt: string;
  current_stripes: number;
  photo_url: string | null;
  qr_code_token: string;
  unit_name: string;
  season_points: number;
  equipped_border_id: string | null;
  classes_since_last_promotion: number;
  total_classes: number;
  overdue_payments_count: number;
}

const RARITY_STYLES: Record<string, string> = {
  Comum: 'bg-zinc-800 text-slate-200 border-zinc-600',
  Rara: 'bg-blue-950/90 text-sky-300 border-blue-500/60 shadow-[0_0_12px_rgba(37,99,235,0.3)]',
  Épica: 'bg-indigo-950/90 text-cyan-300 border-cyan-400/60 shadow-[0_0_16px_rgba(34,211,238,0.3)]',
  Lendária: 'bg-slate-900 text-white border-white/80 shadow-[0_0_20px_rgba(59,130,246,0.55)]',
};

const PLACEMENT_META: Record<string, { label: string; badgeClass: string }> = {
  gold: { label: 'Ouro · 1º', badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/40' },
  silver: { label: 'Prata · 2º', badgeClass: 'bg-slate-200/15 text-slate-200 border-slate-300/40' },
  bronze: { label: 'Bronze · 3º', badgeClass: 'bg-orange-400/15 text-orange-300 border-orange-400/40' },
  participation: { label: 'Participação', badgeClass: 'bg-blue-500/15 text-sky-300 border-blue-400/30' },
};

interface StudentProfilePageProps {
  lockedStudentId?: string;
}

export const StudentProfilePage: React.FC<StudentProfilePageProps> = ({ lockedStudentId }) => {
  const [studentsList, setStudentsList] = useState<{ id: string; full_name: string }[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(lockedStudentId || '');
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [borders, setBorders] = useState<BorderItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [rankingSummary, setRankingSummary] = useState<RankingSummary | null>(null);
  const [competitions, setCompetitions] = useState<CompetitionResult[]>([]);
  const [topRanking, setTopRanking] = useState<TopCompetitor[]>([]);
  const [showQrSide, setShowQrSide] = useState(false);
  const [selectedBadgeModal, setSelectedBadgeModal] = useState<BadgeItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Se o acesso vier de um aluno logado, trava no ID dele e não carrega a lista dos outros alunos
    if (lockedStudentId) {
      setSelectedStudentId(lockedStudentId);
      return;
    }

    const fetchStudents = async () => {
      try {
        const rows = await sql`SELECT id, full_name FROM students ORDER BY full_name ASC`;
        setStudentsList(rows as { id: string; full_name: string }[]);
        if (rows.length > 0) {
          setSelectedStudentId(rows[0].id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Erro ao listar alunos:', err);
        setLoading(false);
      }
    };
    fetchStudents();
  }, [lockedStudentId]);

  // Carrega todos os blocos em paralelo (Promise.all) para máxima velocidade
  useEffect(() => {
    if (!selectedStudentId) return;

    const loadProfileData = async () => {
      setLoading(true);
      try {
        const [
          studentRows,
          borderRows,
          badgeRows,
          rankRows,
          compRows,
          topRows,
        ] = await Promise.all([
          sql`
            SELECT 
              v.id,
              v.full_name,
              v.current_belt,
              v.current_stripes,
              v.photo_url,
              v.qr_code_token,
              v.unit_name,
              v.classes_since_last_promotion,
              v.total_classes,
              v.overdue_payments_count,
              COALESCE(s.season_points, 0) AS season_points,
              s.equipped_border_id
            FROM vw_students_dashboard v
            JOIN students s ON s.id = v.id
            WHERE v.id = ${selectedStudentId}
          `,
          sql`
            SELECT 
              b.*,
              (sb.student_id IS NOT NULL OR b.rarity = 'Comum') AS unlocked
            FROM avatar_borders b
            LEFT JOIN student_borders sb 
              ON sb.border_id = b.id AND sb.student_id = ${selectedStudentId}
            ORDER BY b.created_at ASC
          `,
          sql`
            SELECT 
              bg.*,
              (sbg.id IS NOT NULL) AS earned,
              sbg.custom_subtitle
            FROM badges bg
            LEFT JOIN student_badges sbg 
              ON sbg.badge_id = bg.id AND sbg.student_id = ${selectedStudentId}
            ORDER BY (sbg.id IS NOT NULL) DESC, bg.points_reward ASC
          `,
          sql`
            SELECT rank_position, competition_points, gold_count, silver_count, bronze_count
            FROM vw_competition_ranking
            WHERE student_id = ${selectedStudentId}
          `,
          sql`
            SELECT id, event_name, division, placement, points_earned, event_date::text
            FROM competition_results
            WHERE student_id = ${selectedStudentId}
            ORDER BY event_date DESC
          `,
          sql`
            SELECT student_id, full_name, current_belt, competition_points, rank_position
            FROM vw_competition_ranking
            WHERE competition_points > 0
            ORDER BY rank_position ASC, full_name ASC
            LIMIT 3
          `,
        ]);

        setProfile((studentRows[0] as StudentProfileData) || null);
        setBorders(borderRows as BorderItem[]);
        setBadges(badgeRows as BadgeItem[]);
        setRankingSummary((rankRows[0] as RankingSummary) || null);
        setCompetitions(compRows as CompetitionResult[]);
        setTopRanking(topRows as TopCompetitor[]);
      } catch (err) {
        console.error('Erro ao carregar perfil:', err);
      } finally {
        setLoading(false);
      }
    };

    loadProfileData();
  }, [selectedStudentId]);

  const handleEquipBorder = async (border: BorderItem) => {
    if (!border.unlocked || !profile) return;
    setProfile({ ...profile, equipped_border_id: border.id });
    try {
      await sql`
        UPDATE students 
        SET equipped_border_id = ${border.id}
        WHERE id = ${profile.id}
      `;
    } catch (err) {
      console.error('Erro ao equipar borda:', err);
    }
  };

  // Redimensiona e comprime a foto para 300x300px antes de gravar no banco
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.src = objectUrl;

    img.onload = async () => {
      const canvas = document.createElement('canvas');
      const size = 300;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      URL.revokeObjectURL(objectUrl);

      const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
      setProfile({ ...profile, photo_url: compressedBase64 });

      try {
        await sql`
          UPDATE students 
          SET photo_url = ${compressedBase64}
          WHERE id = ${profile.id}
        `;
      } catch (err) {
        console.error('Erro ao salvar foto:', err);
      }
    };
  };

  const renderBadgeIcon = (iconName: string, earned: boolean) => {
    const colorClass = earned ? 'text-sky-400' : 'text-zinc-600';
    switch (iconName) {
      case 'Zap':
        return <Zap className={`w-7 h-7 ${colorClass}`} />;
      case 'ShieldCheck':
        return <ShieldCheck className={`w-7 h-7 ${colorClass}`} />;
      case 'Target':
        return <Target className={`w-7 h-7 ${colorClass}`} />;
      case 'Flame':
        return <Flame className={`w-7 h-7 ${colorClass}`} />;
      case 'Crown':
        return <Crown className={`w-7 h-7 ${earned ? 'text-white' : 'text-zinc-600'}`} />;
      case 'Swords':
        return <Swords className={`w-7 h-7 ${colorClass}`} />;
      default:
        return <Zap className={`w-7 h-7 ${colorClass}`} />;
    }
  };

  // Skeleton animado enquanto busca dados no banco
  if (loading) {
    return (
      <div className="max-w-lg mx-auto space-y-5 pb-12 animate-pulse">
        {!lockedStudentId && <div className="h-12 bg-white rounded-2xl border border-slate-200" />}
        <div className="rounded-3xl bg-zinc-950 p-6 space-y-6 border border-blue-500/20">
          <div className="h-16 bg-blue-900/40 rounded-2xl" />
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-zinc-800" />
            <div className="space-y-2 flex-1">
              <div className="h-5 bg-zinc-800 rounded-lg w-2/3" />
              <div className="h-4 bg-zinc-800 rounded-lg w-1/3" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="h-16 bg-zinc-900 rounded-2xl" />
            <div className="h-16 bg-zinc-900 rounded-2xl" />
            <div className="h-16 bg-zinc-900 rounded-2xl" />
          </div>
          <div className="h-24 bg-zinc-900 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
        <p className="text-slate-600 font-medium">Nenhum aluno cadastrado ainda.</p>
      </div>
    );
  }

  const equippedBorder =
    borders.find((b) => b.id === profile.equipped_border_id) ||
    borders[0] || { css_gradient: 'from-blue-600 via-cyan-400 to-blue-800' };

  const targetClassesForStripe = 30;
  const currentProgress = Math.min(Number(profile.classes_since_last_promotion), targetClassesForStripe);
  const progressPercent = Math.round((currentProgress / targetClassesForStripe) * 100);
  const earnedBadgesCount = badges.filter((b) => b.earned).length;
  const displayPoints =
    (profile.season_points > 0 ? profile.season_points : profile.total_classes * 15) +
    (rankingSummary?.competition_points || 0);

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-12">
      {/* Barra de Seleção de Aluno (Exibida apenas para o Admin/Mestre) */}
      {!lockedStudentId && (
        <div className="bg-white px-4 py-2.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-2 shadow-xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Atleta:</span>
          <select
            value={selectedStudentId}
            onChange={(e) => {
              setShowQrSide(false);
              setSelectedStudentId(e.target.value);
            }}
            className="text-sm font-bold text-slate-900 bg-slate-100 px-3 py-1.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {studentsList.map((st) => (
              <option key={st.id} value={st.id}>
                {st.full_name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* =====================================================================
          PASSAPORTE DO ATLETA (PRETO, AZUL E BRANCO)
      ===================================================================== */}
      {!showQrSide ? (
        <div className="relative overflow-hidden rounded-3xl bg-zinc-950 text-white border border-blue-500/30 shadow-2xl">
          {/* Faixa superior em degradê Azul Royal -> Preto */}
          <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-zinc-950 px-6 pt-5 pb-14 relative">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-white text-zinc-950 font-black text-xs tracking-wider">
                  OSS
                </span>
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-blue-100">
                  {profile.unit_name}
                </span>
              </div>

              <button
                onClick={() => setShowQrSide(true)}
                className="flex items-center gap-1.5 text-xs font-bold bg-zinc-950/70 hover:bg-zinc-950 text-white border border-white/15 px-3.5 py-1.5 rounded-full transition"
              >
                <QrCode className="w-3.5 h-3.5 text-sky-400" /> Passaporte QR
              </button>
            </div>
          </div>

          {/* Bloco Central com z-10 para o nome ficar sempre nítido à frente */}
          <div className="relative z-10 px-6 pb-6 -mt-10 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <div className="relative shrink-0">
                  <div className={`p-1 rounded-2xl bg-gradient-to-tr ${equippedBorder.css_gradient} shadow-xl`}>
                    <div className="w-20 h-20 rounded-xl bg-zinc-900 overflow-hidden flex items-center justify-center">
                      {profile.photo_url ? (
                        <img
                          src={profile.photo_url}
                          alt={profile.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl font-black text-blue-400">
                          {profile.full_name.charAt(0)}
                        </span>
                      )}
                    </div>
                  </div>
                  <label
                    title="Alterar foto"
                    className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer border-2 border-zinc-950 shadow-md transition"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>

                <div className="space-y-1.5 pb-1">
                  <h2 className="text-xl font-black tracking-tight text-white leading-tight drop-shadow-sm">
                    {profile.full_name}
                  </h2>
                  <BeltBadge belt={profile.current_belt} stripes={profile.current_stripes} />
                </div>
              </div>
            </div>

            {/* Bento Grid de Métricas */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3">
                <span className="text-[11px] font-semibold text-zinc-400 block">XP Geral</span>
                <span className="text-xl font-black text-sky-400">{displayPoints}</span>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3">
                <span className="text-[11px] font-semibold text-zinc-400 block">Treinos</span>
                <span className="text-xl font-black text-white">{profile.total_classes}</span>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3">
                <span className="text-[11px] font-semibold text-zinc-400 block">Ranking Comp.</span>
                <span className="text-xl font-black text-white">
                  {rankingSummary && rankingSummary.competition_points > 0
                    ? `#${rankingSummary.rank_position}`
                    : '—'}
                </span>
              </div>
            </div>

            {/* Medidor de Evolução para o Próximo Grau */}
            <div className="bg-gradient-to-r from-blue-950/60 to-zinc-900 border border-blue-500/25 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-sky-400" /> Jornada p/ Próximo Grau
                </span>
                <span className="font-extrabold text-sky-300">
                  {currentProgress}/{targetClassesForStripe} aulas ({progressPercent}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 via-sky-400 to-white rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Ranking de Competições & Quadro de Medalhas */}
            <div className="bg-zinc-900/90 border border-blue-500/30 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-sky-400" /> Ranking de Competições
                </h3>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-blue-600/20 text-sky-300 border border-blue-500/30">
                  {rankingSummary?.competition_points || 0} pts
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl py-2 px-1">
                  <span className="text-sm font-black text-amber-300 block">
                    {rankingSummary?.gold_count || 0}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Ouro</span>
                </div>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl py-2 px-1">
                  <span className="text-sm font-black text-slate-200 block">
                    {rankingSummary?.silver_count || 0}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Prata</span>
                </div>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl py-2 px-1">
                  <span className="text-sm font-black text-orange-300 block">
                    {rankingSummary?.bronze_count || 0}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Bronze</span>
                </div>
              </div>

              {competitions.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Últimos Resultados
                  </span>
                  {competitions.map((comp) => {
                    const meta = PLACEMENT_META[comp.placement] || PLACEMENT_META.participation;
                    return (
                      <div
                        key={comp.id}
                        className="flex items-center justify-between gap-2 bg-zinc-950/90 border border-zinc-800/90 rounded-xl px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{comp.event_name}</p>
                          <p className="text-[11px] text-zinc-400 truncate">
                            {comp.division} · {new Date(comp.event_date).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="block text-[10px] font-bold text-sky-400 mt-0.5">
                            +{comp.points_earned} pts
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-zinc-400 bg-zinc-950/70 rounded-xl p-3 text-center">
                  Nenhuma competição registrada para este atleta ainda.
                </p>
              )}

              {topRanking.length > 0 && (
                <div className="pt-2 border-t border-zinc-800 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                    <Medal className="w-3 h-3 text-sky-400" /> Top 3 da Equipe
                  </span>
                  {topRanking.map((item) => {
                    const isCurrent = item.student_id === profile.id;
                    return (
                      <div
                        key={item.student_id}
                        className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${
                          isCurrent ? 'bg-blue-600/20 border border-blue-500/40 font-bold' : 'bg-zinc-950/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="w-5 text-center font-black text-sky-400">
                            #{item.rank_position}
                          </span>
                          <span className="text-white truncate">{item.full_name}</span>
                        </div>
                        <span className="font-extrabold text-slate-200 shrink-0">
                          {item.competition_points} pts
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Vitrine de Conquistas do Tatame */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                  Conquistas ({earnedBadgesCount}/{badges.length})
                </h3>
                <span className="text-[11px] text-zinc-400">Toque para ver regra</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {badges.map((badge) => (
                  <button
                    key={badge.id}
                    onClick={() => setSelectedBadgeModal(badge)}
                    className={`relative flex flex-col items-center justify-between p-3 rounded-2xl border text-center transition hover:-translate-y-0.5 ${
                      badge.earned
                        ? 'bg-zinc-900 border-blue-500/40'
                        : 'bg-zinc-950 border-zinc-800/80 opacity-50'
                    }`}
                  >
                    {!badge.earned && (
                      <Lock className="w-3 h-3 text-zinc-500 absolute top-2.5 right-2.5" />
                    )}

                    <div className="w-11 h-11 rounded-xl bg-white/[0.04] flex items-center justify-center my-1">
                      {renderBadgeIcon(badge.icon_name, badge.earned)}
                    </div>

                    <div className="space-y-1.5 w-full mt-1">
                      <p className="text-[11px] font-bold text-white leading-tight line-clamp-2">
                        {badge.name}
                      </p>
                      <span
                        className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                          RARITY_STYLES[badge.rarity]
                        }`}
                      >
                        {badge.rarity}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =====================================================================
           VERSO BRANCO E AZUL: QR CODE DE CHECK-IN RÁPIDO
        ===================================================================== */
        <div className="rounded-3xl bg-white text-zinc-950 border-2 border-blue-600 shadow-2xl p-6 space-y-6 text-center">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-widest text-blue-600">
              Check-in Digital
            </span>
            <button
              onClick={() => setShowQrSide(false)}
              className="flex items-center gap-1.5 text-xs font-bold bg-zinc-950 text-white px-3.5 py-1.5 rounded-full hover:bg-zinc-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Voltar
            </button>
          </div>

          <div className="p-4 rounded-3xl bg-slate-50 border border-slate-200 inline-block mx-auto">
            <QRCodeSVG
              value={profile.qr_code_token || profile.id}
              size={185}
              fgColor="#09090b"
              bgColor="#f8fafc"
            />
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-black text-zinc-950">{profile.full_name}</h3>
            <p className="text-xs text-slate-500">
              Aproxime este código na recepção ou no celular do professor
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-950 text-white flex items-center justify-between text-xs">
            <span className="text-zinc-400">Status Financeiro</span>
            {Number(profile.overdue_payments_count) === 0 ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-sky-400">
                <CheckCircle2 className="w-4 h-4" /> Liberado p/ Treino
              </span>
            ) : (
              <span className="font-bold text-amber-400">Mensalidade em Aberto</span>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MOLDURAS DE PERFIL DESBLOQUEÁVEIS
      ===================================================================== */}
      <div className="bg-zinc-950 text-white rounded-3xl border border-zinc-800 p-5 space-y-3.5">
        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-sky-400" /> Molduras do Avatar
          </h4>
          <p className="text-xs text-zinc-400 mt-0.5">
            Desbloqueie novas bordas treinando e competindo
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {borders.map((border) => {
            const isEquipped = border.id === equippedBorder.id;
            return (
              <button
                key={border.id}
                onClick={() => handleEquipBorder(border)}
                disabled={!border.unlocked}
                className={`p-3 rounded-2xl border text-center space-y-2 transition ${
                  isEquipped
                    ? 'bg-blue-600/20 border-blue-500'
                    : border.unlocked
                    ? 'bg-zinc-900 border-zinc-800 hover:border-zinc-600'
                    : 'bg-zinc-950 border-zinc-900 opacity-45 cursor-not-allowed'
                }`}
              >
                <div className={`w-11 h-11 mx-auto rounded-xl p-1 bg-gradient-to-tr ${border.css_gradient}`}>
                  <div className="w-full h-full rounded-lg bg-zinc-950 flex items-center justify-center">
                    {!border.unlocked && <Lock className="w-3.5 h-3.5 text-zinc-500" />}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-bold leading-tight text-white">{border.name}</p>
                  <span className="text-[10px] text-sky-400 font-semibold block mt-0.5">
                    {isEquipped ? 'Equipada' : border.unlocked ? 'Equipar' : border.rarity}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal de Detalhes da Conquista */}
      {selectedBadgeModal && (
        <div
          onClick={() => setSelectedBadgeModal(null)}
          className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-zinc-950 border border-blue-500/40 text-white rounded-3xl max-w-xs w-full p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="mx-auto w-16 h-16 rounded-2xl bg-blue-950/60 border border-blue-500/30 flex items-center justify-center">
              {renderBadgeIcon(selectedBadgeModal.icon_name, selectedBadgeModal.earned)}
            </div>
            <div className="space-y-1.5">
              <span
                className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                  RARITY_STYLES[selectedBadgeModal.rarity]
                }`}
              >
                {selectedBadgeModal.rarity} · +{selectedBadgeModal.points_reward} XP
              </span>
              <h3 className="text-lg font-black">{selectedBadgeModal.name}</h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {selectedBadgeModal.description}
              </p>
            </div>
            <div className="text-xs font-bold py-2.5 px-3 rounded-xl bg-white/5 text-sky-300">
              {selectedBadgeModal.earned
                ? 'Conquistada por este atleta!'
                : 'Continue treinando para desbloquear'}
            </div>
            <button
              onClick={() => setSelectedBadgeModal(null)}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-bold text-sm transition"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};