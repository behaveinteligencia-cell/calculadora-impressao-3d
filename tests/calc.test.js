import { test } from "node:test";
import assert from "node:assert/strict";
import { CONFIG_PADRAO, calcular, completo, derivados, n, normalizarConfig } from "../calc.js";

const perto = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const cfg = normalizarConfig(structuredClone(CONFIG_PADRAO));
const peca = { nome: "Teste", filamento: "PLA", gramas: "60", horas: "2", minutos: "0", pecasMesa: "4", preparoMin: "8", acabamentoMin: "3", insumos: "1", embalagem: "0,5", canal: "Marketplace", precoManual: "" };

test("aceita vírgula como separador decimal", () => {
  assert.equal(n("0,5"), 0.5);
  assert.equal(n(""), 0);
  assert.equal(n("abc"), 0);
});

test("peça sem nome, gramas ou peças na mesa não calcula", () => {
  assert.equal(completo({ ...peca, nome: " " }), false);
  assert.equal(completo({ ...peca, gramas: "" }), false);
  assert.equal(completo({ ...peca, pecasMesa: "0" }), false);
  assert.equal(calcular({ ...peca, gramas: "" }, cfg), null);
});

test("custo da hora de máquina soma energia com tributos, desgaste e reposição", () => {
  const d = derivados(cfg);
  const tarifaFinal = 0.76 / (1 - 0.0484) / (1 - 0.17);
  perto(d.tarifaFinal, tarifaFinal);
  perto(d.horaMaquina, tarifaFinal * 0.2 + 2700 / 5000 + 500 / 5000);
  perto(d.horasMes, (14 * 0.7 * 6 * 52) / 12);
});

test("custo real divide a mesa pelas peças e soma as partes", () => {
  const r = calcular(peca, cfg);
  const d = derivados(cfg);
  const material = (60 / 4 / 1000) * 100 * 1.05;
  const maquina = 0.5 * d.horaMaquina;
  const perda = ((material + maquina) * 0.05) / 0.95;
  const maoDeObra = ((8 / 4 + 3) / 60) * 20;
  perto(r.horasPorPeca, 0.5);
  perto(r.material, material);
  perto(r.maquina, maquina);
  perto(r.perda, perda);
  perto(r.insumosEmbalagem, 1.5);
  perto(r.maoDeObra, maoDeObra);
  perto(r.cmv, material + maquina + perda + 1.5 + maoDeObra);
});

test("preço recomendado termina em ,90 e atinge a margem-alvo em todos os canais", () => {
  const r = calcular(peca, cfg);
  for (const k of r.canais) {
    perto((k.precoRecomendado * 100) % 100, 90, 1e-6);
    assert.ok(k.precoRecomendado >= k.precoMargem - 1e-9);
    assert.ok(k.margem >= cfg.margemAlvo - 1e-9, `${k.canal}: margem ${k.margem}`);
    assert.notEqual(k.situacao, "Prejuízo");
    assert.notEqual(k.situacao, "Margem baixa");
  }
});

test("preço mínimo zera a sobra, já descontados imposto, taxa e valor fixo", () => {
  const r = calcular(peca, { ...cfg, imposto: 0.06 });
  const mkt = r.canais.find((k) => k.canal === "Marketplace");
  perto(mkt.precoMinimo * (1 - 0.06 - 0.2) - r.cmv - 4, 0);
});

test("preço manual abaixo do mínimo dá prejuízo", () => {
  const r = calcular({ ...peca, precoManual: "1" }, cfg);
  assert.equal(r.canal.canal, "Marketplace");
  assert.equal(r.canal.precoUsado, 1);
  assert.equal(r.canal.situacao, "Prejuízo");
  assert.ok(r.canal.sobra < 0);
});

test("configuração salva incompleta ou estranha volta ao padrão sem quebrar", () => {
  const c = normalizarConfig({ tarifa: "0,9", filamentos: [{ nome: "" }], canais: [{ nome: " Loja ", taxa: "0.1" }, null] });
  assert.equal(c.tarifa, 0.9);
  assert.deepEqual(c.filamentos, CONFIG_PADRAO.filamentos);
  assert.deepEqual(c.canais, [{ nome: "Loja", taxa: 0.1, fixo: 0 }]);
  assert.equal(c.margemAlvo, CONFIG_PADRAO.margemAlvo);
  assert.equal(normalizarConfig(null).kw, CONFIG_PADRAO.kw);
});

test("sem canais cadastrados, calcula como venda sem taxa", () => {
  const r = calcular(peca, { ...cfg, canais: [] });
  assert.equal(r.canal.canal, "Sem canal");
  perto(r.canal.precoMinimo, r.cmv);
});
