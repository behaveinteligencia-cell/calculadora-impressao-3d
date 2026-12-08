import { CONFIG_PADRAO, EXPLICA, calcular, completo, derivados, n, normalizarConfig } from "./calc.js";

const CHAVE_CONFIG = "calc3d:config";
const CHAVE_PECAS = "calc3d:pecas";
const CAMPOS_PECA = ["nome", "filamento", "gramas", "horas", "minutos", "pecasMesa", "preparoMin", "acabamentoMin", "insumos", "embalagem", "canal", "precoManual"];
const EXEMPLO = { nome: "Chaveiro coração (exemplo)", filamento: "PLA", gramas: "48", horas: "1", minutos: "30", pecasMesa: "6", preparoMin: "5", acabamentoMin: "2", insumos: "0,80", embalagem: "0,50", canal: "", precoManual: "" };

// ---------- estado ----------
function ler(chave, padrao) {
  try { const v = JSON.parse(localStorage.getItem(chave)); return v ?? padrao; } catch { return padrao; }
}
function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* modo privado: segue sem salvar */ }
}

let config = normalizarConfig(ler(CHAVE_CONFIG, null));
let pecas = (ler(CHAVE_PECAS, []) || []).filter((p) => p && p.id);
let editandoId = null;

const salvarConfig = () => gravar(CHAVE_CONFIG, config);
const salvarPecas = () => gravar(CHAVE_PECAS, pecas);

// ---------- formatos ----------
const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl = (v) => (v == null || !Number.isFinite(v) ? "—" : fmtBRL.format(v));
const pct = (v) => (v == null || !Number.isFinite(v) ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const num = (v, casas = 2) => (v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: casas }));
const horasTxt = (h) => {
  const tot = Math.round(h * 60);
  const hh = Math.floor(tot / 60), mm = tot % 60;
  return hh ? `${hh}h${String(mm).padStart(2, "0")}` : `${mm} min`;
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const paraCampo = (v) => (v == null || v === "" ? "" : String(+Number(v).toFixed(6)).replace(".", ","));
const SELO = { "Prejuízo": "ruim", "Margem baixa": "alerta", "Abaixo da meta": "info", "Atinge a meta": "bom" };
const selo = (s) => (s ? `<span class="selo ${SELO[s]}" title="${esc(EXPLICA.situacao)}">${esc(s)}</span>` : "—");
const explica = (texto, chave) => `<span class="explica" title="${esc(EXPLICA[chave] ?? "")}">${texto}</span>`;

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

// ---------- abas ----------
function abrirAba(nome) {
  $$(".abas button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === nome)));
  $$(".aba").forEach((s) => s.classList.toggle("ativa", s.id === `aba-${nome}`));
  if (nome === "pecas") renderLista();
  if (nome === "config") renderConfig();
  if (nome === "calcular") { preencherOpcoes(); atualizarResultado(); }
}
$$(".abas button").forEach((b) => b.addEventListener("click", () => abrirAba(b.dataset.aba)));

// ---------- formulário da peça ----------
const formPeca = $("#form-peca");

function preencherOpcoes() {
  const selFil = formPeca.filamento, selCanal = formPeca.canal;
  const fil = selFil.value, canal = selCanal.value;
  selFil.innerHTML = config.filamentos.map((f) => `<option value="${esc(f.nome)}">${esc(f.nome)} · ${brl(f.precoKg)}/kg</option>`).join("");
  selCanal.innerHTML = config.canais.map((c) => `<option value="${esc(c.nome)}">${esc(c.nome)}</option>`).join("") || `<option value="">Sem canal</option>`;
  if (config.filamentos.some((f) => f.nome === fil)) selFil.value = fil;
  if (config.canais.some((c) => c.nome === canal)) selCanal.value = canal;
}

function lerPeca() {
  const p = {};
  for (const k of CAMPOS_PECA) p[k] = (formPeca[k]?.value ?? "").trim();
  return p;
}

function preencherPeca(p) {
  preencherOpcoes();
  for (const k of CAMPOS_PECA) if (formPeca[k]) formPeca[k].value = p[k] ?? "";
  if (!formPeca.filamento.value) formPeca.filamento.selectedIndex = 0;
  if (!formPeca.canal.value) formPeca.canal.selectedIndex = 0;
  if (!formPeca.pecasMesa.value) formPeca.pecasMesa.value = "1";
  atualizarResultado();
}

function atualizarResultado() {
  const alvo = $("#resultado");
  const p = lerPeca();
  const r = calcular(p, config);
  if (!r) {
    alvo.innerHTML = `<div class="cartao vazio">
      <p><b>Preencha o nome, as gramas e as peças na mesa</b> para ver o custo real e o preço de venda.</p>
      <button type="button" class="secundario" id="ver-exemplo">Ver um exemplo</button>
    </div>`;
    $("#ver-exemplo").addEventListener("click", () => { editandoId = null; preencherPeca({ ...EXEMPLO, canal: config.canais[0]?.nome ?? "" }); });
    return;
  }
  const c = r.canal;
  const partes = [
    ["Material", r.material, "#ff5a1f", "material"],
    ["Máquina", r.maquina, "#2b5fb8", "maquina"],
    ["Perdas", r.perda, "#a86400", "perda"],
    ["Insumos e embalagem", r.insumosEmbalagem, "#7a5af8", "insumos"],
    ["Mão de obra", r.maoDeObra, "#1f8a4c", "maoDeObra"],
  ];
  const total = r.cmv || 1;
  alvo.innerHTML = `
    <div class="destaque">
      <div><div class="rotulo">${explica("Custo real por peça", "cmv")}</div><div class="valor">${brl(r.cmv)}</div><div class="sub">${horasTxt(r.horasPorPeca)} de máquina por peça</div></div>
      <div class="principal"><div class="rotulo">${n(p.precoManual) > 0 ? "Seu preço" : explica("Preço recomendado", "precoRecomendado")} · ${esc(c.canal)}</div><div class="valor">${brl(c.precoUsado)}</div><div class="sub">mínimo sem prejuízo: ${brl(c.precoMinimo)}</div></div>
      <div><div class="rotulo">${explica("Sobra por peça", "sobra")}</div><div class="valor">${brl(c.sobra)}</div><div class="sub">margem ${pct(c.margem)} · ${c.situacao ?? ""}</div></div>
    </div>

    <div class="cartao">
      <h2>De onde vem o custo</h2>
      <div class="barra">${partes.map(([, v, cor]) => `<span style="width:${Math.max(0, (v / total) * 100)}%;background:${cor}"></span>`).join("")}</div>
      <div class="legenda">${partes.map(([nome, , cor]) => `<span><i style="background:${cor}"></i>${nome}</span>`).join("")}</div>
      <table>
        <tbody>
          ${partes.map(([nome, v, , chave]) => `<tr><td>${explica(nome, chave)}</td><td class="num">${brl(v)}</td><td class="num">${pct(v / total)}</td></tr>`).join("")}
          <tr class="total"><td>Custo real</td><td class="num">${brl(r.cmv)}</td><td class="num">100%</td></tr>
        </tbody>
      </table>
    </div>

    <div class="cartao">
      <h2>Preço em cada canal</h2>
      <div class="tabela-rolagem"><table>
        <thead><tr><th>Canal</th><th class="num">${explica("Mínimo", "precoMinimo")}</th><th class="num">${n(p.precoManual) > 0 ? "Seu preço" : explica("Recomendado", "precoRecomendado")}</th><th class="num">${explica("Sobra", "sobra")}</th><th class="num">${explica("Margem", "margem")}</th><th>${explica("Situação", "situacao")}</th></tr></thead>
        <tbody>
          ${r.canais.map((k) => `<tr class="${k.canal === c.canal ? "escolhido" : ""}"><td>${esc(k.canal)}<br><small style="color:var(--suave)">taxa ${pct(k.taxa)}${k.fixo ? ` + ${brl(k.fixo)}` : ""}</small></td><td class="num">${brl(k.precoMinimo)}</td><td class="num"><b>${brl(k.precoUsado)}</b></td><td class="num">${brl(k.sobra)}</td><td class="num">${pct(k.margem)}</td><td>${selo(k.situacao)}</td></tr>`).join("")}
        </tbody>
      </table></div>
      <p class="dica" style="margin-top:12px">${explica("Preço para bater a meta da máquina", "precoMeta")}: <b>${brl(r.precoMeta)}</b>. Faturamento por hora com o preço do canal escolhido: <b>${brl(c.faturamentoHora)}</b> (meta: ${brl(derivados(config).faturamentoHora)}).</p>
    </div>`;
}

formPeca.addEventListener("input", () => { $("#aviso-salvo").hidden = true; atualizarResultado(); });
formPeca.addEventListener("submit", (e) => {
  e.preventDefault();
  const p = lerPeca();
  if (!completo(p)) { formPeca.reportValidity(); atualizarResultado(); return; }
  const agora = new Date().toISOString();
  if (editandoId && pecas.some((x) => x.id === editandoId)) {
    pecas = pecas.map((x) => (x.id === editandoId ? { ...p, id: editandoId, atualizadoEm: agora } : x));
  } else {
    editandoId = (crypto.randomUUID?.() ?? String(Date.now()));
    pecas.unshift({ ...p, id: editandoId, atualizadoEm: agora });
  }
  salvarPecas();
  atualizarContador();
  const aviso = $("#aviso-salvo");
  aviso.textContent = `“${p.nome}” salva em Minhas peças.`;
  aviso.hidden = false;
});
$("#nova-peca").addEventListener("click", () => {
  editandoId = null;
  formPeca.reset();
  preencherPeca({});
  formPeca.nome.focus();
});

// ---------- minhas peças ----------
function atualizarContador() { $("#qtd-pecas").textContent = pecas.length || ""; }

function renderLista() {
  const alvo = $("#lista-pecas");
  if (!pecas.length) {
    alvo.innerHTML = `<p class="vazio">Nenhuma peça salva ainda. Calcule uma e toque em <b>Salvar peça</b>.</p>`;
    return;
  }
  const linhas = pecas.map((p) => {
    const r = calcular(p, config);
    return `<tr>
      <td><b>${esc(p.nome)}</b><br><small style="color:var(--suave)">${esc(p.filamento)} · ${r ? horasTxt(r.horasPorPeca) : "—"} por peça</small></td>
      <td class="num">${brl(r?.cmv)}</td>
      <td>${esc(r?.canal.canal ?? p.canal)}</td>
      <td class="num"><b>${brl(r?.canal.precoUsado)}</b></td>
      <td class="num">${pct(r?.canal.margem)}</td>
      <td>${selo(r?.canal.situacao)}</td>
      <td class="num"><div class="acoes" style="margin:0;justify-content:flex-end">
        <button class="secundario mini" data-abrir="${esc(p.id)}">Abrir</button>
        <button class="secundario mini" data-duplicar="${esc(p.id)}">Duplicar</button>
        <button class="perigo mini" data-apagar="${esc(p.id)}">Apagar</button>
      </div></td></tr>`;
  }).join("");
  alvo.innerHTML = `<div class="tabela-rolagem"><table>
    <thead><tr><th>Peça</th><th class="num">Custo real</th><th>Canal</th><th class="num">Preço</th><th class="num">Margem</th><th>Situação</th><th></th></tr></thead>
    <tbody>${linhas}</tbody></table></div>
    <p class="dica" style="margin-top:12px">Os valores são recalculados com as Configurações atuais. Mudou o preço do filamento? Todas as peças se atualizam.</p>`;
}

$("#lista-pecas").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.abrir) {
    const p = pecas.find((x) => x.id === b.dataset.abrir);
    if (!p) return;
    editandoId = p.id;
    abrirAba("calcular");
    preencherPeca(p);
  } else if (b.dataset.duplicar) {
    const p = pecas.find((x) => x.id === b.dataset.duplicar);
    if (!p) return;
    const copia = { ...p, id: crypto.randomUUID?.() ?? String(Date.now()), nome: `${p.nome} (cópia)`, atualizadoEm: new Date().toISOString() };
    pecas.splice(pecas.indexOf(p) + 1, 0, copia);
    salvarPecas(); atualizarContador(); renderLista();
  } else if (b.dataset.apagar) {
    const p = pecas.find((x) => x.id === b.dataset.apagar);
    if (!p || !confirm(`Apagar “${p.nome}”?`)) return;
    pecas = pecas.filter((x) => x.id !== p.id);
    if (editandoId === p.id) editandoId = null;
    salvarPecas(); atualizarContador(); renderLista();
  }
});

function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const hoje = () => new Date().toISOString().slice(0, 10);

$("#exportar-csv").addEventListener("click", () => {
  const cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const dec = (v) => (v == null || !Number.isFinite(v) ? "" : v.toFixed(2).replace(".", ","));
  const nomesCanais = config.canais.map((c) => c.nome);
  const cab = ["Peça", "Filamento", "Gramas (mesa)", "Tempo (mesa)", "Peças na mesa", "Custo real", ...nomesCanais.flatMap((c) => [`Preço ${c}`, `Margem ${c}`, `Situação ${c}`])];
  const linhas = pecas.map((p) => {
    const r = calcular(p, config);
    return [p.nome, p.filamento, p.gramas, `${n(p.horas)}h${String(n(p.minutos)).padStart(2, "0")}`, p.pecasMesa, dec(r?.cmv),
      ...(r ? r.canais.flatMap((k) => [dec(k.precoUsado), k.margem == null ? "" : (k.margem * 100).toFixed(1).replace(".", ",") + "%", k.situacao ?? ""]) : nomesCanais.flatMap(() => ["", "", ""]))];
  });
  baixar(`precos-impressao-3d-${hoje()}.csv`, "﻿" + [cab, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n"), "text/csv;charset=utf-8");
});

$("#exportar-backup").addEventListener("click", () => {
  baixar(`calculadora-3d-backup-${hoje()}.json`, JSON.stringify({ versao: 1, config, pecas }, null, 2), "application/json");
});

$("#importar-backup").addEventListener("change", async (e) => {
  const arq = e.target.files?.[0];
  e.target.value = "";
  if (!arq) return;
  try {
    const dados = JSON.parse(await arq.text());
    if (!dados || typeof dados !== "object" || (!dados.config && !Array.isArray(dados.pecas))) throw new Error("formato");
    if (!confirm("Restaurar este backup? As configurações e peças atuais serão substituídas.")) return;
    if (dados.config) config = normalizarConfig(dados.config);
    if (Array.isArray(dados.pecas)) pecas = dados.pecas.filter((p) => p && p.id && p.nome).map((p) => Object.fromEntries(["id", "atualizadoEm", ...CAMPOS_PECA].map((k) => [k, String(p[k] ?? "")])));
    salvarConfig(); salvarPecas(); atualizarContador(); renderLista();
    alert("Backup restaurado.");
  } catch {
    alert("Esse arquivo não parece um backup desta calculadora.");
  }
});

// ---------- configurações ----------
const GRUPOS = [
  { titulo: "Energia", campos: [
    ["tarifa", "Tarifa de energia (R$/kWh, sem tributos)"],
    ["bandeira", "Bandeira tarifária (R$/kWh)"],
    ["pisCofins", "PIS/Cofins na conta de luz", "%"],
    ["icms", "ICMS na conta de luz", "%"],
    ["kw", "Consumo médio da impressora (kW)", null, "Uma impressora de mesa gasta de 0,1 a 0,3 kW."],
  ] },
  { titulo: "Máquina e perdas", campos: [
    ["valorMaquina", "Valor da impressora (R$)"],
    ["horasRecuperacao", "Horas de uso para ela se pagar"],
    ["reposicao", "Peças de reposição nesse período (R$)", null, "Bicos, correias, mesa, ventoinhas."],
    ["falha", "Impressões que dão errado", "%"],
    ["perdaExtra", "Filamento gasto a mais (purga, suporte)", "%"],
  ] },
  { titulo: "Trabalho e venda", campos: [
    ["horaTrabalho", "Valor da sua hora de trabalho (R$)"],
    ["imposto", "Imposto sobre a venda", "%", "MEI costuma ficar perto de 0%; Simples Nacional, a partir de 4%."],
    ["margemAlvo", "Margem de lucro desejada", "%"],
  ] },
  { titulo: "Meta por máquina", campos: [
    ["metaMaquina", "Faturamento desejado por máquina (R$/mês)"],
    ["horasDia", "Horas ligada por dia"],
    ["aproveitamento", "Aproveitamento dessas horas", "%"],
    ["diasSemana", "Dias de trabalho por semana"],
  ] },
];

function campoConfig([chave, rotulo, unidade, dica]) {
  const v = unidade === "%" ? config[chave] * 100 : config[chave];
  return `<label class="campo">${esc(rotulo)}${unidade === "%" ? " (%)" : ""}
    <input data-chave="${chave}" data-pct="${unidade === "%" ? 1 : 0}" inputmode="decimal" value="${esc(paraCampo(v))}" />
    ${dica ? `<small>${esc(dica)}</small>` : ""}</label>`;
}

function renderConfig() {
  const d = derivados(config);
  const form = $("#form-config");
  form.innerHTML = `
    <div class="cartao">
      <h2>Filamentos</h2>
      <div class="lista-editavel dois" id="lista-filamentos">
        <div class="item cab"><span>Nome</span><span>R$ por kg</span><span></span></div>
        ${config.filamentos.map((f, i) => `<div class="item">
          <input data-fil="${i}" data-campo="nome" value="${esc(f.nome)}" aria-label="Nome do filamento" />
          <input data-fil="${i}" data-campo="precoKg" inputmode="decimal" value="${esc(paraCampo(f.precoKg))}" aria-label="Preço por kg" />
          <button type="button" class="perigo mini" data-tirar-fil="${i}" ${config.filamentos.length < 2 ? "disabled" : ""} aria-label="Tirar">×</button></div>`).join("")}
      </div>
      <button type="button" class="secundario mini" id="mais-filamento">+ Filamento</button>
    </div>

    <div class="cartao">
      <h2>Canais de venda</h2>
      <div class="lista-editavel" id="lista-canais">
        <div class="item cab"><span>Canal</span><span>Taxa (%)</span><span>Fixo (R$)</span><span></span></div>
        ${config.canais.map((c, i) => `<div class="item">
          <input data-canal="${i}" data-campo="nome" value="${esc(c.nome)}" aria-label="Nome do canal" />
          <input data-canal="${i}" data-campo="taxa" inputmode="decimal" value="${esc(paraCampo(c.taxa * 100))}" aria-label="Taxa em porcentagem" />
          <input data-canal="${i}" data-campo="fixo" inputmode="decimal" value="${esc(paraCampo(c.fixo))}" aria-label="Valor fixo por venda" />
          <button type="button" class="perigo mini" data-tirar-canal="${i}" aria-label="Tirar">×</button></div>`).join("")}
      </div>
      <button type="button" class="secundario mini" id="mais-canal">+ Canal</button>
      <p class="dica" style="margin-top:10px">Taxa: comissão e taxa de pagamento, em % da venda. Fixo: valor cobrado por venda.</p>
    </div>

    ${GRUPOS.map((g) => `<div class="cartao"><h2>${esc(g.titulo)}</h2>${g.campos.map(campoConfig).join("")}</div>`).join("")}

    <div class="cartao">
      <h2>Contas que saem daqui</h2>
      <div class="resumo-config" id="resumo-config">
        Energia com tributos: <b>${brl(d.tarifaFinal)}</b>/kWh<br>
        Custo da hora de máquina: <b>${brl(d.horaMaquina)}</b><br>
        Horas produtivas por mês: <b>${num(d.horasMes, 0)} h</b><br>
        Faturamento por hora para bater a meta: <b>${brl(d.faturamentoHora)}</b>
      </div>
      <div class="acoes" style="margin-top:16px">
        <button type="button" class="perigo" id="restaurar-padrao">Voltar aos valores de exemplo</button>
      </div>
    </div>`;
}

function atualizarResumo() {
  const d = derivados(config);
  const r = $("#resumo-config");
  if (r) r.innerHTML = `Energia com tributos: <b>${brl(d.tarifaFinal)}</b>/kWh<br>Custo da hora de máquina: <b>${brl(d.horaMaquina)}</b><br>Horas produtivas por mês: <b>${num(d.horasMes, 0)} h</b><br>Faturamento por hora para bater a meta: <b>${brl(d.faturamentoHora)}</b>`;
}

const formConfig = $("#form-config");
formConfig.addEventListener("submit", (e) => e.preventDefault());
formConfig.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.chave) {
    const v = n(el.value);
    config[el.dataset.chave] = el.dataset.pct === "1" ? v / 100 : v;
  } else if (el.dataset.fil != null) {
    const f = config.filamentos[+el.dataset.fil];
    if (f) f[el.dataset.campo] = el.dataset.campo === "nome" ? el.value : n(el.value);
  } else if (el.dataset.canal != null) {
    const c = config.canais[+el.dataset.canal];
    if (c) c[el.dataset.campo] = el.dataset.campo === "nome" ? el.value : el.dataset.campo === "taxa" ? n(el.value) / 100 : n(el.value);
  } else return;
  salvarConfig();
  atualizarResumo();
});
formConfig.addEventListener("change", () => {
  // nomes vazios saem ao sair do campo
  const antes = config.filamentos.length + config.canais.length;
  config = normalizarConfig(config);
  salvarConfig();
  if (config.filamentos.length + config.canais.length !== antes) renderConfig();
});
formConfig.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "mais-filamento") config.filamentos.push({ nome: `Filamento ${config.filamentos.length + 1}`, precoKg: 100 });
  else if (b.id === "mais-canal") config.canais.push({ nome: `Canal ${config.canais.length + 1}`, taxa: 0, fixo: 0 });
  else if (b.dataset.tirarFil != null) config.filamentos.splice(+b.dataset.tirarFil, 1);
  else if (b.dataset.tirarCanal != null) config.canais.splice(+b.dataset.tirarCanal, 1);
  else if (b.id === "restaurar-padrao") {
    if (!confirm("Voltar todas as configurações aos valores de exemplo? Suas peças continuam salvas.")) return;
    config = normalizarConfig(structuredClone(CONFIG_PADRAO));
  } else return;
  salvarConfig();
  renderConfig();
});

// ---------- início ----------
atualizarContador();
preencherPeca({});
