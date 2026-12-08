// Motor de preço para peças impressas em 3D.
// Custo real (material, máquina, perdas, insumos e mão de obra) e preço por
// canal de venda, com taxa, imposto e margem-alvo. Roda no navegador e no Node.

export const n = (v) => {
  const x = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(x) ? x : 0;
};

export const CONFIG_PADRAO = {
  filamentos: [
    { nome: "PLA", precoKg: 100 },
    { nome: "PETG", precoKg: 110 },
  ],
  perdaExtra: 0.05, // fração do peso gasta a mais (purga, suporte, brim)
  tarifa: 0.76, // R$/kWh sem tributos
  pisCofins: 0.0484,
  icms: 0.17,
  bandeira: 0, // R$/kWh da bandeira tarifária
  kw: 0.2, // consumo médio da impressora
  valorMaquina: 2700,
  horasRecuperacao: 5000, // horas de uso para a máquina se pagar
  reposicao: 500, // R$ em peças de reposição nesse período
  falha: 0.05, // fração de impressões perdidas
  horaTrabalho: 20, // R$/h do seu trabalho
  imposto: 0, // fração da venda
  margemAlvo: 0.4, // fração da venda
  metaMaquina: 5000, // R$/mês que cada máquina deveria faturar
  horasDia: 14,
  aproveitamento: 0.7,
  diasSemana: 6,
  canais: [
    { nome: "Site próprio", taxa: 0.05, fixo: 0 },
    { nome: "Redes sociais (Pix)", taxa: 0.01, fixo: 0 },
    { nome: "Marketplace", taxa: 0.2, fixo: 4 },
  ],
};

export function derivados(c) {
  const tarifaFinal = (n(c.tarifa) + n(c.bandeira)) / (1 - n(c.pisCofins)) / (1 - n(c.icms));
  const hr = n(c.horasRecuperacao) || 1;
  const horaMaquina = tarifaFinal * n(c.kw) + n(c.valorMaquina) / hr + n(c.reposicao) / hr;
  const horasMes = (n(c.horasDia) * n(c.aproveitamento) * n(c.diasSemana) * 52) / 12;
  const faturamentoHora = horasMes > 0 ? n(c.metaMaquina) / horasMes : 0;
  return { tarifaFinal, horaMaquina, horasMes, faturamentoHora };
}

// Arredonda para cima, cortando antes o ruído de ponto flutuante.
function arredondarParaCima(x) {
  const limpo = Math.round(x * 1e9) / 1e9;
  return limpo >= 0 ? Math.ceil(limpo) : Math.floor(limpo);
}

const div = (a, b) => (b > 0 ? a / b : null);

export function completo(p) {
  return !!(p && p.nome && String(p.nome).trim()) && p.gramas !== "" && p.gramas != null && n(p.pecasMesa) > 0;
}

function precoNoCanal(cmv, horasPorPeca, canal, cfg, precoManual, fatHoraMeta) {
  const imposto = n(cfg.imposto);
  const taxa = n(canal.taxa);
  const fixo = n(canal.fixo);
  const precoMinimo = div(cmv + fixo, 1 - imposto - taxa);
  const precoMargem = div(cmv + fixo, 1 - imposto - taxa - n(cfg.margemAlvo));
  // termina em ,90
  const precoRecomendado = precoMargem == null ? null : arredondarParaCima(precoMargem + 0.1) - 0.1;
  const precoUsado = n(precoManual) > 0 ? n(precoManual) : precoRecomendado;
  let sobra = null, margem = null, faturamentoHora = null, situacao = null;
  if (precoUsado != null) {
    sobra = precoUsado * (1 - imposto - taxa) - cmv - fixo;
    margem = precoUsado !== 0 ? sobra / precoUsado : null;
    faturamentoHora = horasPorPeca === 0 ? 0 : precoUsado / horasPorPeca;
    situacao =
      sobra < 0 ? "Prejuízo"
      : (margem ?? 0) < n(cfg.margemAlvo) - 1e-9 ? "Margem baixa"
      : faturamentoHora < fatHoraMeta ? "Abaixo da meta"
      : "Atinge a meta";
  }
  return { canal: canal.nome, taxa, fixo, precoMinimo, precoMargem, precoRecomendado, precoUsado, sobra, margem, faturamentoHora, situacao };
}

export function calcular(p, cfg) {
  if (!completo(p)) return null;
  const d = derivados(cfg);
  const pecas = n(p.pecasMesa);
  const fil = cfg.filamentos.find((f) => f.nome === p.filamento) ?? cfg.filamentos[0];
  const precoKg = n(fil?.precoKg);
  const material = (n(p.gramas) / pecas / 1000) * precoKg * (1 + n(cfg.perdaExtra));
  const horasPorPeca = (n(p.horas) + n(p.minutos) / 60) / pecas;
  const maquina = horasPorPeca * d.horaMaquina;
  const falha = n(cfg.falha);
  const perda = falha < 1 ? ((material + maquina) * falha) / (1 - falha) : 0;
  const insumosEmbalagem = n(p.insumos) + n(p.embalagem);
  const custoSemMaoDeObra = material + maquina + perda + insumosEmbalagem;
  const maoDeObra = ((n(p.preparoMin) / pecas + n(p.acabamentoMin)) / 60) * n(cfg.horaTrabalho);
  const cmv = custoSemMaoDeObra + maoDeObra;
  const precoMeta = horasPorPeca * d.faturamentoHora;
  const lista = cfg.canais.length ? cfg.canais : [{ nome: "Sem canal", taxa: 0, fixo: 0 }];
  const canais = lista.map((c) => precoNoCanal(cmv, horasPorPeca, c, cfg, p.precoManual, d.faturamentoHora));
  const canal = canais.find((c) => c.canal === p.canal) ?? canais[0];
  return { horasPorPeca, material, maquina, perda, insumosEmbalagem, custoSemMaoDeObra, maoDeObra, cmv, precoMeta, canal, canais };
}

/** Junta uma configuração salva com o padrão, para nunca faltar campo. */
export function normalizarConfig(c) {
  const base = { ...CONFIG_PADRAO, ...(c && typeof c === "object" ? c : {}) };
  for (const k of Object.keys(CONFIG_PADRAO)) {
    if (typeof CONFIG_PADRAO[k] === "number") base[k] = n(base[k]);
  }
  base.filamentos = (Array.isArray(base.filamentos) ? base.filamentos : [])
    .filter((f) => f && String(f.nome ?? "").trim())
    .map((f) => ({ nome: String(f.nome).trim(), precoKg: n(f.precoKg) }));
  base.canais = (Array.isArray(base.canais) ? base.canais : [])
    .filter((x) => x && String(x.nome ?? "").trim())
    .map((x) => ({ nome: String(x.nome).trim(), taxa: n(x.taxa), fixo: n(x.fixo) }));
  if (!base.filamentos.length) base.filamentos = CONFIG_PADRAO.filamentos.map((f) => ({ ...f }));
  return base;
}

export const EXPLICA = {
  material: "Gramas por peça × R$/kg ÷ 1.000 × (1 + perda extra).",
  maquina: "Horas por peça × custo da hora de máquina (energia + desgaste + manutenção).",
  perda: "(Material + máquina) × falha ÷ (1 − falha): o custo das impressões que vão para o lixo.",
  insumos: "Insumos (argola, ímã, tinta…) e embalagem por peça.",
  maoDeObra: "(Preparo ÷ peças na mesa + acabamento) ÷ 60 × valor da sua hora.",
  cmv: "Custo real da peça: material, máquina, perda, insumos, embalagem e mão de obra.",
  precoMinimo: "Paga o custo real, o imposto e a taxa do canal, sem lucro. Abaixo dele, há prejuízo.",
  precoRecomendado: "O preço que atinge a margem-alvo, terminando em ,90. Compare sempre com o mercado.",
  precoMeta: "Quanto a peça precisaria custar para a máquina render a meta mensal. Se for alto demais, encurte a impressão ou imprima em lote.",
  sobra: "O que fica por peça depois de imposto, taxa do canal e custo real.",
  margem: "Sobra ÷ preço.",
  situacao: "Prejuízo: não paga o custo. Margem baixa: abaixo da margem-alvo. Abaixo da meta: dá margem, mas rende pouco por hora de máquina. Atinge a meta: passa nos dois testes.",
};
