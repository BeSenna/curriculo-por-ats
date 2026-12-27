import type { Secao } from '../dominio/curriculo'
import { normal, quaseIgual } from '../dominio/texto'

export { normal }

const lista = (s: string) => s.split(',').map((x) => normal(x))

/** Títulos de seção aceitos na leitura, em português e inglês. */
export const TITULOS_LIDOS: [Secao, string[]][] = [
  ['resumo', lista('resumo,resumo profissional,resumo de qualificações,qualificações,perfil,perfil profissional,sobre,sobre mim,apresentação,quem sou,síntese profissional,summary,professional summary,profile,about,about me')],
  ['objetivo', lista('objetivo,objetivo profissional,objetivos,cargo pretendido,cargo desejado,objective,career objective')],
  ['experiencia', lista('experiência,experiências,experiência profissional,experiências profissionais,histórico profissional,histórico de trabalho,trajetória profissional,atuação profissional,experiência acadêmica e profissional,experience,work experience,professional experience,employment history')],
  ['projetos', lista('projetos,projetos em destaque,projetos pessoais,projetos acadêmicos,projetos relevantes,principais projetos,principais obras,campanhas em destaque,portfólio de projetos,projects,personal projects')],
  ['formacao', lista('formação,formação acadêmica,formações,formação acadêmica e complementar,educação,escolaridade,histórico acadêmico,dados acadêmicos,education,academic background')],
  ['competencias', lista('competências comportamentais,habilidades comportamentais,habilidades interpessoais,soft skills,comportamental')],
  ['habilidades', lista('habilidades,habilidades técnicas,habilidades e competências,competências,competências técnicas,competências e habilidades,principais competências,conhecimentos,conhecimentos técnicos,conhecimentos em informática,informática,tecnologias,ferramentas,ferramentas e tecnologias,stack,skills,technical skills,hard skills,technologies')],
  ['certificacoes', lista('certificações,certificação,certificados,certificações e cursos,cursos e certificações,cursos,cursos complementares,cursos extracurriculares,cursos e treinamentos,treinamentos,treinamento,formação complementar,qualificações complementares,informações complementares,certifications,courses,licenses & certifications')],
  ['idiomas', lista('idiomas,línguas,languages')],
  ['disponibilidade', lista('disponibilidade,availability')],
  ['extras', lista('outros,outras atividades,outras experiências,diversos,mais informações,hobbies,hobbies e interesses,atividades complementares,conquistas,conquistas e prêmios,realizações,destaques,links,referências,experiência internacional,intercâmbio,hackathons,cursos livres,achievements,honors & awards,interests,activities,references,additional information,áreas de atuação,publicações,publicações selecionadas,produção científica,informações adicionais,outras informações,trabalho voluntário,voluntariado,atividades voluntárias,prêmios,prêmios e reconhecimentos,atividades extracurriculares,eventos,palestras,interesses,volunteering,publications,awards')],
]

/** Seção de um título com erro de digitação: "EXPERIÊCIAS". Só palavras longas, para não confundir com outra. */
export const tituloComErro = (t: string) => { const n = normal(t); return n.length < 8 ? undefined : TITULOS_LIDOS.find(([, ts]) => ts.some((x) => x.length >= 8 && quaseIgual(n, x)))?.[0] }

/** Título de seção ou de contatos, sozinho na linha. */
export const ehTitulo = (t: string) => { const n = normal(t); return /^(contatos?|contact|dados pessoais)$/.test(n) || TITULOS_LIDOS.some(([, ts]) => ts.includes(n)) }

const CARGOS = 'analista,assistente,auxiliar,desenvolvedor,programador,engenheir,arquitet,estagi,tecnic,professor,docente,gerente,coordenador,supervisor,diretor,consultor,administrador,especialista,executiv,operador,vendedor,advogad,enfermeir,designer,contador,pesquisador,trainee,aprendiz,atendente,recepcionista,motorista,cozinheir,garcom,garconete,caixa,lider,chefe,secretari,psicolog,nutricionista,farmaceutic,fisioterapeuta,medic,dentista,biolog,quimic,economista,jornalista,redator,copywriter,social media,product,scrum,developer,engineer,manager,intern,analyst,freelancer,autonom,monitor,instrutor,tutor,bolsista,encarregado,mecanic,eletricista,soldador,pedreiro,porteiro,vigilante,repositor,estoquista,almoxarife,comprador,promotor,representante,corretor,gestor,cientista,residente,baba,escriturari,escrevente,soldado,sargento,tenente,policial,bombeiro,guarda,agente,balconista,copeir,faxineir,zelador,jardineir,ajudante,servente,cuidador,domestic,diarista,barista,padeir,confeiteir,acougueir,camareir,costureir,cabeleireir,manicure,esteticista,maquiador,fotograf,marceneir,carpinteir,pintor,encanador,torneir,ferramenteir,conferente,entregador,motoboy,taxista,cobrador,frentista,teleoperador,telefonista,digitador,bibliotecari,pedagog,veterinari,odontolog,socorrista,embalador,garagista,despachante,tradutor,interprete,recreador,treinador,mensageir,merendeir,inspetor,fiscal,auditor,tesoureir,leiturista,carteir'.split(',')
const EMPRESAS = 'ltda,s a,me,eireli,epp,inc,llc,prefeitura,procuradoria,secretaria,ministerio,tribunal,governo,municipio,hospital,clinica,escola,colegio,universidade,faculdade,instituto,banco,grupo,construtora,industria,comercio,distribuidora,transportes,escritorio,agencia,estudio,fundacao,associacao,cooperativa,consultoria,laboratorio,supermercado,restaurante,hotel,servicos,tecnologia,solucoes,sistemas'.split(',')
const INSTITUICOES = 'universidade,faculdade,centro universitario,instituto,escola,colegio,senac,senai,sesi,etec,fatec,cefet,puc,usp,unicamp,unesp,ufrj,uerj,uff,ufmg,ufrgs,ufsc,ufpr,ufba,ufpe,ufc,unb,ibmec,fgv,estacio,anhanguera,unip,uninter,unopar,mackenzie,infnet,fiap,cesumar,univesp,pucrs,ulbra,feevale,ufpa,ufam,ufes,ufrn,ufpb,ufal,ufs,ufg,ufms,ufmt,uel,uem,uepg,uece,uneb,udesc,utfpr,ifsp,ifrj,cruzeiro do sul,anhembi morumbi,sao judas,veiga de almeida,candido mendes,espm,belas artes,insper,academia,university,college,school'.split(',')

const temPalavra = (t: string, l: string[]) => { const n = ` ${normal(t)}`; return l.some((p) => n.includes(` ${p}`)) }
const temPalavraInteira = (t: string, l: string[]) => { const n = ` ${normal(t)} `; return l.some((p) => n.includes(` ${p} `)) }

export const pareceCargo = (t: string) => temPalavra(t, CARGOS)
export const pareceEmpresa = (t: string) => temPalavraInteira(t, EMPRESAS)
/** Sufixo jurídico ou nome que começa por tipo de organização: não é cargo, mesmo que contenha um. */
export const ehEmpresaCerta = (t: string) => /\b(ltda|s\/?\.?a|eireli|inc|llc)\.?$/i.test(t.trim()) || (/^(escrit[oó]rio|hospital|cl[ií]nica|col[eé]gio|escola|universidade|faculdade|instituto|banco|grupo|construtora|prefeitura|procuradoria|minist[eé]rio|tribunal|ag[eê]ncia|est[uú]dio|funda[cç][aã]o|associa[cç][aã]o|supermercado|restaurante|hotel|companhia|c[aâ]mara|defensoria|assembleia|sindicato|cart[oó]rio|farm[aá]cia|drogaria|padaria|condom[ií]nio|caixa econ[oô]mica|caixa seguradora|auto[ -]?escola|loja|mercado|mercearia|pol[ií]cia|ex[eé]rcito|marinha|for[cç]a a[eé]rea|corpo de bombeiros|igreja|clube|casa d[aeo]|mec[aâ]nica d[aeo]|conselho|m[eé]dicos sem fronteiras)(?!\p{L})/iu.test(t.trim())) ||
  // Sem acento é o órgão; "Secretária" e "Secretaria Executiva" são o cargo.
  /^secretaria (municipal|estadual|nacional|especial|geral|d[aeo]s?) /i.test(t.trim())
/** Além da lista, nomes como Unicesumar, Uniasselvi e Unisinos. */
export const pareceInstituicao = (t: string) => !/\b(diploma|degree)$/i.test(t.trim()) && temPalavraInteira(t, INSTITUICOES) || /(^| )uni(?!d|vers[ao]s?( |$)|ao|fic|form|r|t[aá]r)[a-z]{3,}/.test(normal(t))

const GRAUS: [string, RegExp][] = [
  ['Doutorado', /^(doutorado|ph\.?d)/i], ['Mestrado', /^(mestrado|master)/i], ['MBA', /^mba\b/i],
  ['Especialização', /^(especializa[cç][aã]o|p[oó]s[- ]gradua[cç][aã]o|p[oó]s\b)/i],
  ['Bacharelado', /^(bacharel(ado)?|bachelor)/i], ['Licenciatura', /^licenciatura/i],
  ['Tecnólogo', /^(tecn[oó]log[oa]|superior de tecnologia|curso superior de tecnologia|cst\b)/i],
  ['Graduação', /^(gradua[cç][aã]o|ensino superior)/i], ['Técnico', /^(curso )?t[eé]cnic[oa]\b/i],
  ['Ensino Médio', /^(ensino m[eé]dio|high school|segundo grau|2[ºo] grau)/i], ['Ensino Fundamental', /^ensino fundamental/i],
]
export const grauDe = (t: string) => GRAUS.find(([, r]) => r.test(t.trim()))?.[0] ?? ''
export const pareceCurso = (t: string) => !!grauDe(t) || /\b(engenharia|direito|administra[cç][aã]o|ci[eê]ncias?|an[aá]lise e desenvolvimento|sistemas de informa[cç][aã]o|enfermagem|pedagogia|letras|psicologia|medicina|arquitetura|design|marketing|contabilidade|log[ií]stica|inform[aá]tica|redes)\b/i.test(t)

const SITUACAO = /\b(conclu[ií]d[oa]|completo|em andamento|cursando|trancad[oa]|curso trancado|incompleto|interrompido|previs[aã]o[^|]*|t[ií]tulo registrado[^|]*)\b/i
export const situacaoDe = (t: string) => SITUACAO.test(t)

const UF = /\s*[,/–—-]\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)(?![\p{L}\d])/gu
const PALAVRA = /^[\p{L}'.]{2,}$/u
const MAIUSCULA = /^\p{Lu}[\p{L}'.]+$/u

/** Do fim para o começo, quantas palavras seguidas servem. Devolve onde começa o trecho, que sempre abre com maiúscula. */
function inicioDoNome(trecho: string, serve: (p: string) => boolean): number {
  const ps = [...trecho.matchAll(/\S+/g)]
  let k = ps.length
  while (k > 0 && serve(ps[k - 1][0])) k--
  while (k < ps.length && !MAIUSCULA.test(ps[k][0])) k++
  return k < ps.length ? ps[k].index : -1
}

/**
 * "Botafogo – Rio de Janeiro, RJ", "Campinas/SP", "Belo Horizonte - MG".
 * Procura o estado e volta palavra por palavra: uma expressão regular única congelava a página em linhas longas.
 */
export function lerCidade(t: string): { texto: string; bruto: string } | undefined {
  for (const m of t.matchAll(UF)) {
    const antes = t.slice(0, m.index)
    const corte = Math.max(...[...antes.matchAll(/[^\p{L}'.\s]/gu)].slice(-1).map((x) => x.index + 1), 0)
    const c = inicioDoNome(antes.slice(corte), (p) => PALAVRA.test(p))
    if (c < 0) continue
    let inicio = corte + c
    // O bairro vem antes, separado por traço ou vírgula, e só vale se a cidade ocupar todo o seu trecho.
    if (corte && /[–—,-]/.test(antes[corte - 1]) && !antes.slice(corte, inicio).trim()) {
      const resto = antes.slice(0, corte - 1)
      const corte2 = Math.max(...[...resto.matchAll(/[^\p{L}'.\s]/gu)].slice(-1).map((x) => x.index + 1), 0)
      const trecho = resto.slice(corte2)
      const b = inicioDoNome(trecho, (p) => MAIUSCULA.test(p) || /^d[aeo]s?$/.test(p))
      if (b >= 0 && MAIUSCULA.test(trecho.trim().split(/\s+/).at(-1)!)) inicio = corte2 + b
    }
    return { texto: `${antes.slice(inicio).replace(/\s*[–—-]\s*/g, ', ')}, ${m[1]}`, bruto: t.slice(inicio, m.index + m[0].length) }
  }
  return undefined
}

export const LINGUA = /\b(portugu|ingl[eê]|espanho|castelhano|franc[eê]s|alem[aã]o|italian|japon|mandarim|chin[eê]s|canton|corean|[aá]rabe|russo|libras|l[ií]ngua|hebra|latim|grego|holand|sueco|norueg|dinamarqu|finland|polon|turco|ucran|h[ií]ndi|roma?eno|h[uú]ngar|catal|guarani|tupi|i[oó]rub|crioulo|esperanto|english|spanish|portuguese|french|german|italian|japanese|chinese|korean|arabic|russian)/i
export const NIVEL = /\b(b[aá]sic|intermedi|avan[cç]ad|fluen|nativ|t[eé]cnic|leitura|escrita|conversa|compreens|profici|instrumental|materna|basic|advanced|native|[abc][12])/i

const ESTADOS: Record<string, string> = { acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA', ceara: 'CE', 'distrito federal': 'DF', 'espirito santo': 'ES', goias: 'GO', maranhao: 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG', para: 'PA', paraiba: 'PB', parana: 'PR', pernambuco: 'PE', piaui: 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN', 'rio grande do sul': 'RS', rondonia: 'RO', roraima: 'RR', 'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE', tocantins: 'TO' }
const AREA = /(?<!\p{L})(vendas|marketing|atendimento|log[ií]stica|recursos|rh|tecnologia|sa[uú]de|financeir[oa]|comercial|jur[ií]dic[oa]|administrativ[oa]|opera[cç][oõ]es)(?!\p{L})/iu
/** O trecho inteiro é "Campinas - São Paulo", "Campinas, São Paulo, Brasil" ou "Curitiba, Brasil". */
export function cidadePorExtenso(t: string): string | undefined {
  if (t.length > 70) return undefined
  const ps = t.split(/\s*[,/]\s*|\s+[–—-]\s+/)
  const brasil = ps.length > 1 && /^bra[sz]il$/i.test(ps.at(-1)!)
  if (brasil) ps.pop()
  if (!ps.every((p) => /^\p{Lu}[\p{L}' ]+$/u.test(p))) return undefined
  // "Analista de Vendas - São Paulo" e "Marketing - São Paulo" são cargo e lugar.
  if (pareceCargo(ps[0]) || pareceCurso(ps[0]) || AREA.test(ps[0])) return undefined
  const uf = ps.length > 1 ? ESTADOS[normal(ps.at(-1)!)] : undefined
  if (uf) return [...ps.slice(0, -1), uf].join(', ')
  return brasil && ps.length === 1 ? `${ps[0]}, Brasil` : undefined
}
/** Endereço de rua e documentos: não vão no currículo e nunca são o cargo. */
export const PESSOAL = /^(rua|r\.|av\.?|avenida|travessa|alameda|rodovia|estrada|pra[cç]a|quadra|qd\.?|cpf|rg|cnpj|ctps|pis|t[ií]tulo de eleitor|habilita[cç][aã]o|passaporte)(?![\p{L}])|\bcep\b|\d{5}-\d{3}\b|\d{3}\.?\d{3}\.?\d{3}-\d{2}/iu

export const REGISTRO = /\b(COREN|OAB|CREA|CRC|CRA|CAU|CRM|CRP|CRO|CRF|CREF|CRBio|CREFITO|CRN|CRMV|CRESS|CRQ|Core)\b[^|•\n]*\d[^|•\n]*/i
export const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
export const TELEFONE = /(?:\+?55\s*)?\(?\b\d{2}\)?\s*9?\s?\d{4}[-.\s]?\d{4}\b/
export const LINK = /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|dev|io|br|net|org|me|app|site|tech|art|design)(?:\.br)?(?:\/[^\s|,;]*)?/gi
