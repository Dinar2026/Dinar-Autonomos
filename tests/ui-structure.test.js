import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

test('main navigation exposes only calculator and parameters tabs', () => {
  assert.match(html, /data-tab="calculator"/);
  assert.match(html, /data-tab="parameters"/);
  assert.doesNotMatch(html, /data-tab="(?:results|taxes|vat)"/);
});

test('basic calculator contains only total income, expenses and RETA inputs', () => {
  const calculator = html.split('id="calculatorPanel"')[1].split('id="parametersPanel"')[0];
  for (const id of ['quickIncome', 'quickExpenses', 'quickReta', 'quickNetAnnual', 'quickNetMonthly']) {
    assert.ok(calculator.includes(`id="${id}"`), `Missing ${id} in calculator tab`);
  }
  assert.ok(!calculator.includes('quickTaxExpenses'));
  assert.ok(!calculator.includes('irpfApplyStartup'));
});

test('advanced activity breakdown and fiscal parameters live in parameters tab', () => {
  const parameters = html.split('id="parametersPanel"')[1];
  for (const id of ['fullPanel', 'incomeRows', 'expenseRows', 'retaMonths', 'irpfApplyStartup', 'region', 'vatSalesRows']) {
    assert.ok(parameters.includes(`id="${id}"`), `Missing ${id} in parameters tab`);
  }
});

test('net annual and monthly outputs are explicitly labelled', () => {
  assert.match(html, /NETO DISPONIBLE AL AÑO/);
  assert.match(html, /NETO DISPONIBLE AL MES/);
});

test('net outcome distinguishes annual amount from monthly average', () => {
  assert.match(html, /NETO DISPONIBLE AL AÑO/);
  assert.match(html, /NETO DISPONIBLE AL MES/);
  assert.match(html, /Media anual ÷ 12/);
  assert.match(html, /los ingresos y pagos reales pueden variar entre meses/);
});

test('simple calculator keeps advanced settings outside its tab', () => {
  const calculator = html.split('id="calculatorPanel"')[1].split('id="parametersPanel"')[0];
  for (const id of ['irpfApplyStartup','retaMonths','vatSalesRows','quickTaxExpenses','incomeRows','expenseRows']) {
    assert.ok(!calculator.includes(`id="${id}"`), `Advanced control ${id} leaked into calculator tab`);
  }
});

test('net breakdown compares annual and monthly-average figures for all components', () => {
  for (const prefix of ['quick', 'full']) {
    for (const id of [
      `${prefix}IncomeMonthlyOut`, `${prefix}ExpensesMonthlyOut`, `${prefix}RetaMonthlyOut`,
      `${prefix}BeforeTaxAnnual`, `${prefix}BeforeTaxMonthly`, `${prefix}IrpfMonthlyImpact`,
      `${prefix}NetAnnualBreakdown`, `${prefix}NetMonthlyBreakdown`
    ]) assert.ok(html.includes(`id="${id}"`), `Missing ${id}`);
  }
  assert.match(html, /<th>Anual<\/th><th>Media mensual<\/th>/);
  assert.match(html, /NETO DISPONIBLE/);
});

test('calculator explains estimate assumptions and local-only saved data', () => {
  assert.match(html, /id=\"quickNetEstimateNotice\"/);
  assert.match(html, /id=\"fullNetEstimateNotice\"/);
  assert.match(html, /id=\"clearLocalData\"/);
  assert.match(html, /id=\"localSaveStatus\"/);
  assert.match(html, /No se envían a DINAR ni a ningún servidor/);
});

test('RETA estimate is connected to the fiscal activity basis, not cash profit', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /function updateReta\(activityBasis\)/);
  assert.match(app, /taxableNetAnnual: Math\.max\(0, activityBasis\.activityNetBeforeDifficultExpenses\)/);
  assert.match(app, /retaPaidAnnual: activityBasis\.annualRetaPaid/);
});
