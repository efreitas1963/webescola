export const TIPOS_ESCOLA = {
  idiomas: "Escola de idiomas",
  particular: "Escola particular",
  publica: "Escola pública",
  curso_livre: "Curso livre",
  outro: "Outro",
} as const;
export type TipoEscola = keyof typeof TIPOS_ESCOLA;

export const STATUS_ESCOLA = {
  teste: "Em teste",
  ativa: "Ativa",
  bloqueada: "Bloqueada",
} as const;
export type StatusEscola = keyof typeof STATUS_ESCOLA;

export const PERFIS = {
  diretor: "Diretor(a)",
  secretaria: "Secretaria",
  professor: "Professor(a)",
  aluno: "Aluno(a)",
  responsavel: "Responsável",
} as const;
export type Perfil = keyof typeof PERFIS;

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

export type Escola = {
  id: string;
  nome: string;
  razao_social: string | null;
  cnpj: string | null;
  codigo_inep: string | null;
  tipo: TipoEscola;
  email: string | null;
  telefone: string | null;
  logo_url: string | null;
  status: StatusEscola;
  plano: string;
  criado_em: string;
};

export type Unidade = {
  id: string;
  escola_id: string;
  nome: string;
  principal: boolean;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  telefone: string | null;
};

/** Apenas dígitos. */
export function soDigitos(v: string | null | undefined) {
  return (v ?? "").replace(/\D/g, "");
}

/** Valida CNPJ pelos dígitos verificadores. */
export function cnpjValido(valor: string) {
  const c = soDigitos(valor);
  if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false;
  const calc = (base: string, pesos: number[]) => {
    const soma = base.split("").reduce((s, d, i) => s + Number(d) * pesos[i], 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = calc(c.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(c.slice(0, 12) + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return c.endsWith(`${d1}${d2}`);
}

export function formatarCnpj(v: string | null) {
  const c = soDigitos(v);
  if (c.length !== 14) return v ?? "";
  return c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}

export function emailValido(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

// ---------------------------------------------------------------------------
// Etapa 3: pessoas, cursos, turmas e matrículas
// ---------------------------------------------------------------------------
export const TIPOS_PESSOA = {
  aluno: { singular: "Aluno", plural: "Alunos" },
  professor: { singular: "Professor", plural: "Professores" },
  responsavel: { singular: "Responsável", plural: "Responsáveis" },
} as const;
export type TipoPessoa = keyof typeof TIPOS_PESSOA;

export function tipoPessoaValido(v: string | undefined | null): v is TipoPessoa {
  return !!v && v in TIPOS_PESSOA;
}

export const SITUACOES_MATRICULA = {
  ativa: "Ativa",
  trancada: "Trancada",
  cancelada: "Cancelada",
  concluida: "Concluída",
} as const;
export type SituacaoMatricula = keyof typeof SITUACOES_MATRICULA;

export const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const DIAS_SEMANA_CURTO = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export type Pessoa = {
  id: string;
  escola_id: string;
  tipo: TipoPessoa;
  nome: string;
  cpf: string | null;
  nascimento: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  observacoes: string | null;
  usuario_id: string | null;
  ativo: boolean;
};

export type Curso = {
  id: string;
  escola_id: string;
  nome: string;
  nivel: string | null;
  carga_horaria: number | null;
  descricao: string | null;
  ativo: boolean;
};

export type Turma = {
  id: string;
  escola_id: string;
  unidade_id: string;
  curso_id: string;
  professor_id: string | null;
  nome: string;
  periodo_letivo: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  vagas: number | null;
  ativa: boolean;
};

export type Horario = { id: string; turma_id: string; dia_semana: number; inicio: string; fim: string };

/** Valida CPF pelos dígitos verificadores. */
export function cpfValido(valor: string) {
  const c = soDigitos(valor);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (n: number) => {
    const soma = c.slice(0, n).split("").reduce((s, d, i) => s + Number(d) * (n + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

export function formatarCpf(v: string | null) {
  const c = soDigitos(v);
  if (c.length !== 11) return v ?? "";
  return c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
}

/** "2026-03-01" -> "01/03/2026" sem problemas de fuso. */
export function formatarData(v: string | null) {
  if (!v) return "";
  const [a, m, d] = v.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function formatarHorarios(hs: Pick<Horario, "dia_semana" | "inicio" | "fim">[]) {
  return [...hs]
    .sort((a, b) => a.dia_semana - b.dia_semana || a.inicio.localeCompare(b.inicio))
    .map((h) => `${DIAS_SEMANA_CURTO[h.dia_semana]} ${h.inicio.slice(0, 5)}–${h.fim.slice(0, 5)}`)
    .join(" · ");
}
