# Calculadora de preço para impressão 3D

Descubra o **custo real** de cada peça impressa em 3D e o **preço certo** para vender em cada canal (site, redes sociais, marketplace), com taxa, imposto e margem de lucro.

- Grátis, sem cadastro e sem instalar nada.
- Funciona no computador e no celular.
- Tudo fica salvo só no seu navegador: nenhum dado sai do seu aparelho.

**Usar agora:** https://calculadora3d-behave.vercel.app

## Como usar

1. Em **Configurações**, ajuste o preço dos seus filamentos, a conta de luz, o valor da impressora, a sua hora de trabalho, a margem desejada e as taxas dos seus canais de venda.
2. Em **Calcular**, informe o peso e o tempo que o fatiador mostra para a mesa inteira e quantas peças cabem nela. Some preparo, acabamento, insumos e embalagem.
3. Veja o custo real, o preço mínimo (sem prejuízo) e o preço recomendado em cada canal. Salve a peça para comparar depois.
4. Em **Minhas peças**, baixe a planilha (CSV, abre no Excel e no Google Planilhas) ou um backup para levar a outro aparelho.

## Como a conta é feita

| Parte | Fórmula |
|---|---|
| Material | gramas por peça × R$/kg ÷ 1.000 × (1 + perda extra) |
| Máquina | horas por peça × custo da hora (energia com tributos × kW + valor da impressora ÷ horas para se pagar + reposição ÷ horas) |
| Perdas | (material + máquina) × falha ÷ (1 − falha) |
| Mão de obra | (preparo ÷ peças na mesa + acabamento) ÷ 60 × valor da hora |
| **Custo real** | material + máquina + perdas + insumos + embalagem + mão de obra |
| Preço mínimo | (custo real + fixo do canal) ÷ (1 − imposto − taxa do canal) |
| Preço recomendado | (custo real + fixo) ÷ (1 − imposto − taxa − margem), arredondado para cima terminando em ,90 |

A **situação** de cada preço mostra se ele dá prejuízo, se fica abaixo da margem desejada, se rende pouco por hora de máquina (comparado com a meta mensal por impressora) ou se atinge a meta.

Os valores que vêm preenchidos são só exemplos. Troque pelos seus.

## Para desenvolvedores

Página estática em HTML, CSS e JavaScript puro, sem build nem dependências.

```bash
npm test      # testes da conta (Node 18+)
npm run dev   # abre em http://localhost:3000
```

- `calc.js`: motor de cálculo, testado em `tests/calc.test.js`.
- `app.js`: tela, salvamento no navegador e exportação.

Para publicar a sua própria cópia, faça um fork e ative o GitHub Pages (Settings → Pages → branch `main`), ou importe o repositório na Vercel ou na Netlify.

## Licença

MIT. Pode usar, copiar e adaptar à vontade.
