import React, { useState, useEffect } from 'react'
import { supabase } from './supabase'

function App() {
  const [nome, setNome] = useState('')
  const [faixa, setFaixa] = useState('Branca')
  const [vencimento, setVencimento] = useState(10)
  const [alunos, setAlunos] = useState([])
  const [historico, setHistorico] = useState([])
  const [abaAtiva, setAbaAtiva] = useState('ranking') // Controla qual tela aparece
  const [carregando, setCarregando] = useState(false)

  async function buscarAlunos() {
    const mesAtual = `${new Date().getMonth() + 1}/${new Date().getFullYear()}`
    
    const { data, error } = await supabase
      .from('alunos')
      .select(`
        *,
        presencas(count),
        mensalidades(status, mes_referencia)
      `)
      .order('created_at', { ascending: false })

    if (error) {
      console.log('Erro ao buscar:', error.message)
    } else {
      const diaHoje = new Date().getDate()
      
      const alunosFormatados = data.map(aluno => {
        const pagoEsteMes = aluno.mensalidades?.some(
          m => m.status === 'pago' && m.mes_referencia === mesAtual
        )

        return {
          ...aluno,
          totalPresencas: aluno.presencas?.[0]?.count || 0,
          statusPagamento: pagoEsteMes ? 'PAGO' : (diaHoje > (aluno.dia_vencimento || 10) ? 'PENDENTE' : 'EM DIA')
        }
      })
      setAlunos(alunosFormatados)
    }
  }

  // FUNÇÃO NOVA: Busca o histórico geral de pagamentos realizados
  async function buscarHistorico() {
    const { data, error } = await supabase
      .from('mensalidades')
      .select(`*, alunos(nome)`)
      .order('data_pagamento', { ascending: false })

    if (error) console.log('Erro ao buscar histórico:', error.message)
    else setHistorico(data)
  }

  useEffect(() => {
    buscarAlunos()
    buscarHistorico()
  }, [])

  async function cadastrarAluno(e) {
    e.preventDefault()
    setCarregando(true)
    const { error } = await supabase
      .from('alunos')
      .insert([{ nome, faixa, dia_vencimento: vencimento }])

    if (error) {
      alert('Erro ao cadastrar: ' + error.message)
    } else {
      alert('Aluno cadastrado com sucesso! OSS!')
      setNome(''); setVencimento(10); buscarAlunos()
    }
    setCarregando(false)
  }

  async function registrarPresenca(alunoId, status) {
    const { error } = await supabase
      .from('presencas')
      .insert([{ 
        aluno_id: alunoId, 
        presenca: status,
        data_treino: new Date().toISOString().split('T')[0] 
      }])

    if (error) {
      alert('Erro ao registrar: ' + error.message)
    } else {
      const acao = status ? 'Presença' : 'Falta'
      alert(`${acao} registrada com sucesso! OSS!`)
      buscarAlunos()
    }
  }

  async function confirmarPagamentoManual(alunoId) {
    const mesAtual = `${new Date().getMonth() + 1}/${new Date().getFullYear()}`
    
    const { error } = await supabase
      .from('mensalidades')
      .insert([{ 
        aluno_id: alunoId, 
        mes_referencia: mesAtual, 
        status: 'pago',
        metodo: 'manual'
      }])

    if (error) alert('Erro ao baixar mensalidade: ' + error.message)
    else {
      alert('Mensalidade baixada! OSS!')
      buscarAlunos()
      buscarHistorico()
    }
  }

  async function gerarCobrancaMP(aluno) {
    setCarregando(true);
    try {
      const response = await fetch('https://fzxezlyzmtsznwfyssgi.supabase.co/functions/v1/hyper-api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_preference',
          aluno_id: aluno.id,
          aluno_nome: aluno.nome
        })
      });
      
      const data = await response.json();
      
      if (data.url) {
        window.open(data.url, '_blank');
      } else {
        throw new Error();
      }
    } catch (error) {
      alert('Erro ao gerar cobrança. Verifique o Supabase.');
    } finally {
      setCarregando(false);
    }
  }

  async function removerAluno(id, nomeAluno) {
    if (window.confirm(`Tem certeza que deseja remover ${nomeAluno}?`)) {
      const { error } = await supabase.from('alunos').delete().eq('id', id)
      if (error) alert('Erro ao remover: ' + error.message)
      else { alert('Aluno removido!'); buscarAlunos() }
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 flex flex-col items-center">
      <header className="mb-10 text-center w-full max-w-6xl">
        <h1 className="text-4xl font-black text-yellow-500 italic uppercase leading-none">ADESC JIU-JITSU</h1>
        
        {/* MENU DE NAVEGAÇÃO */}
        <div className="flex gap-4 justify-center mt-8">
          <button 
            onClick={() => setAbaAtiva('ranking')}
            className={`px-6 py-2 rounded-xl font-bold uppercase text-xs transition-all border ${abaAtiva === 'ranking' ? 'bg-yellow-600 border-yellow-500' : 'bg-slate-900 border-slate-800 text-slate-500'}`}
          >
            Ranking & Presença
          </button>
          <button 
            onClick={() => { setAbaAtiva('financeiro'); buscarHistorico(); }}
            className={`px-6 py-2 rounded-xl font-bold uppercase text-xs transition-all border ${abaAtiva === 'financeiro' ? 'bg-yellow-600 border-yellow-500' : 'bg-slate-900 border-slate-800 text-slate-500'}`}
          >
            Histórico Financeiro
          </button>
        </div>
      </header>
      
      <div className="w-full max-w-6xl">
        {abaAtiva === 'ranking' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Formulário de Cadastro */}
            <div className="md:sticky md:top-6 h-fit">
              <form onSubmit={cadastrarAluno} className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl">
                <h2 className="text-2xl font-bold mb-6 text-slate-100 italic uppercase">Novo Guerreiro</h2>
                <div className="mb-5">
                  <label className="block text-sm font-medium mb-2 text-slate-300 uppercase italic">Nome Completo</label>
                  <input className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 focus:ring-2 focus:ring-yellow-500 outline-none" value={nome} onChange={(e) => setNome(e.target.value)} required />
                </div>
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-slate-300 uppercase italic">Faixa</label>
                    <select className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 outline-none" value={faixa} onChange={(e) => setFaixa(e.target.value)}>
                      <option>Branca</option><option>Azul</option><option>Roxa</option><option>Marrom</option><option>Preta</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-slate-300 uppercase italic">Vencimento</label>
                    <input type="number" min="1" max="31" className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 outline-none" value={vencimento} onChange={(e) => setVencimento(parseInt(e.target.value))} required />
                  </div>
                </div>
                <button type="submit" disabled={carregando} className="w-full py-4 rounded-xl font-black bg-yellow-600 hover:bg-yellow-500 transition-all uppercase tracking-widest shadow-lg shadow-yellow-900/20">
                  {carregando ? 'SALVANDO...' : 'CADASTRAR (OSS!)'}
                </button>
              </form>
            </div>

            {/* Ranking de Alunos */}
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl">
              <h2 className="text-2xl font-bold mb-6 text-slate-100 italic uppercase">Ranking Warriors Fighter</h2>
              <div className="space-y-4">
                {alunos.map((aluno) => (
                  <div key={aluno.id} className="flex flex-col p-4 bg-slate-800/50 rounded-xl border border-slate-700">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-slate-100 uppercase leading-tight">{aluno.nome}</p>
                          <button onClick={() => removerAluno(aluno.id, aluno.nome)} className="text-slate-600 hover:text-red-500 p-1 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${aluno.faixa === 'Preta' ? 'bg-black text-white' : 'bg-slate-100 text-black'}`}>{aluno.faixa}</span>
                          <span className="text-yellow-500 text-[10px] font-black border border-yellow-500/30 px-2 py-0.5 rounded uppercase">{aluno.totalPresencas} Treinos</span>
                          <span className={`text-[10px] font-black border px-2 py-0.5 rounded uppercase ${aluno.statusPagamento === 'PAGO' ? 'text-green-500 border-green-500/30' : 'text-red-500 border-red-500/30 animate-pulse'}`}>{aluno.statusPagamento}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 ml-4">
                        <button onClick={() => registrarPresenca(aluno.id, true)} className="bg-green-600/20 hover:bg-green-600 text-green-500 text-[10px] px-3 py-2 rounded-lg font-black transition-all border border-green-600/30">PRESENÇA</button>
                        <button onClick={() => registrarPresenca(aluno.id, false)} className="bg-red-600/20 hover:bg-red-600 text-red-500 text-[10px] px-3 py-2 rounded-lg font-black transition-all border border-red-600/30">FALTA</button>
                      </div>
                    </div>
                    {aluno.statusPagamento !== 'PAGO' && (
                      <div className="grid grid-cols-2 gap-2 mt-2 pt-4 border-t border-slate-800">
                        <button onClick={() => confirmarPagamentoManual(aluno.id)} className="text-[10px] bg-slate-700 hover:bg-slate-600 py-2 rounded-lg font-black uppercase border border-slate-600/20 transition-all">Manual</button>
                        <button onClick={() => gerarCobrancaMP(aluno)} className="text-[10px] bg-blue-600 hover:bg-blue-500 py-2 rounded-lg font-black uppercase border border-blue-400/20 transition-all shadow-lg shadow-blue-900/20">Mercado Pago</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* TELA DE HISTÓRICO FINANCEIRO */
          <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl">
            <h2 className="text-2xl font-bold mb-6 text-slate-100 italic uppercase">Relatório de Mensalidades</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase italic">
                    <th className="py-4 px-2">Guerreiro</th>
                    <th className="py-4 px-2">Mês</th>
                    <th className="py-4 px-2">Método</th>
                    <th className="py-4 px-2">Data</th>
                    <th className="py-4 px-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {historico.map((pg) => (
                    <tr key={pg.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-all">
                      <td className="py-4 px-2 font-bold uppercase text-slate-200">{pg.alunos?.nome}</td>
                      <td className="py-4 px-2 text-slate-400 italic">{pg.mes_referencia}</td>
                      <td className="py-4 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${pg.metodo === 'manual' ? 'bg-orange-900/30 text-orange-500' : 'bg-blue-900/30 text-blue-500'}`}>
                          {pg.metodo}
                        </span>
                      </td>
                      <td className="py-4 px-2 text-slate-500 text-xs">{new Date(pg.data_pagamento).toLocaleDateString()}</td>
                      <td className="py-4 px-2 text-right font-black text-green-500">R$ 100,00</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {historico.length === 0 && <p className="text-center text-slate-600 mt-10 italic">Nenhum pagamento registrado ainda...</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App