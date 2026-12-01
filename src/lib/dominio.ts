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
