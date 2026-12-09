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
  assert.ok(calculator.includes('irpfApplyStartup'));
  assert.match(calculator, /Aplicar deducción del 20% sobre beneficios por inicio de actividad \(2 primeros años\)/);
});

test('advanced activity breakdown and fiscal parameters live in parameters tab', () => {
  const parameters = html.split('id="parametersPanel"')[1];
  for (const id of ['fullPanel', 'incomeRows', 'expenseRows', 'retaMonths', 'irpfStartDate', 'irpfFirstPositiveYear', 'region', 'vatSalesRows']) {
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
  for (const id of ['retaMonths','vatSalesRows','quickTaxExpenses','incomeRows','expenseRows']) {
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


test('quick calculator explains that business expenses exclude the separately entered RETA fee', () => {
  const calculator = html.split('id="calculatorPanel"')[1].split('id="parametersPanel"')[0];
  assert.match(calculator, /No incluyas aquí la cuota de autónomos/);
  assert.match(calculator, /se introduce en el campo siguiente/);
  assert.match(calculator, /id="quickDifficultExpenseOut"/);
});

test('detailed mode explains RETA is entered separately from ordinary business expenses', () => {
  const parameters = html.split('id="parametersPanel"')[1];
  assert.match(parameters, /No incluyas aquí la cuota RETA/);
  assert.match(parameters, /id="fullDifficultExpenseOut"/);
});

test('difficult-expense allowance is presented as an automatic fiscal adjustment, not cash expense', () => {
  assert.doesNotMatch(html, /id="irpfApplyDifficult"/);
  assert.match(html, /cálculo automático/);
  assert.match(html, /No son un gasto pagado/);
});


test('startup reduction toggle is available in calculator and eligibility details remain in parameters', () => {
  const calculator = html.split('id="calculatorPanel"')[1].split('id="parametersPanel"')[0];
  const parameters = html.split('id="parametersPanel"')[1];
  assert.equal((html.match(/id="irpfApplyStartup"/g) || []).length, 1);
  assert.ok(calculator.includes('id="irpfApplyStartup"'));
  assert.ok(parameters.includes('id="irpfStartDate"'));
  assert.ok(parameters.includes('id="irpfFirstPositiveYear"'));
  assert.ok(parameters.includes('id="irpfPreviousActivity"'));
  assert.ok(parameters.includes('id="irpfFormerEmployer"'));
});

test('startup checkbox explains the taxable-profit reduction and displays application status and tax saving', () => {
  const calculator = html.split('id=\"calculatorPanel\"')[1].split('id=\"parametersPanel\"')[0];
  assert.match(calculator, /id=\"quickStartupStatus\"/);
  assert.match(calculator, /id=\"quickStartupSaving\"/);
  assert.match(calculator, /no aumenta el neto un 20%/);
});

test('unsupported profile, activity, territory and tax-regime options remain visible but cannot be selected', () => {
  const parameters = html.split('id="parametersPanel"')[1];
  for (const value of ['societario','colaborador','agrario','artista','other']) {
    assert.match(parameters, new RegExp(`<option disabled value="${value}"`), `${value} should be visible but disabled`);
  }
  for (const value of ['agricultural','artistic']) {
    assert.match(parameters, new RegExp(`<option disabled value="${value}"`), `${value} should be visible but disabled`);
  }
  for (const value of ['ceuta','melilla','foral','objective','not-applicable','2027']) {
    assert.match(parameters, new RegExp(`<option disabled value="${value}"`), `${value} should be visible but disabled`);
  }
  assert.match(parameters, /<select disabled id="vatRegime"/);
  assert.match(parameters, /La selección de régimen aún no modifica esos cálculos/);
});

test('restored saved values cannot keep a disabled unsupported select option selected', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /element\.selectedOptions\[0\]\?\.disabled/);
  assert.match(app, /find\(option => !option\.disabled\)/);
});


test('startup reduction has a synchronized parameter toggle and manual calculator override state', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(html, /id="irpfStartupEnabled"/);
  assert.match(html, /id="irpfStartupManual"/);
  assert.match(app, /syncStartupControls\('quick'\)/);
  assert.match(app, /syncStartupControls\('parameter'\)/);
  assert.match(app, /syncStartupControls\('details'\)/);
  assert.match(app, /\$\('irpfStartDate'\)\.value='';/);
  assert.match(app, /\$\('irpfStartupManual'\)\.value='manual'/);
  assert.match(app, /startupManualConfirmation:\$\('irpfApplyStartup'\)\.checked && \['yes','manual'\]\.includes\(\$\('irpfStartupManual'\)\.value\)/);
});


test('startup reduction quick checkbox is authoritative and parameter checkbox is display-only', async () => {
  const fs = await import('node:fs/promises');
  const app = await fs.readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const html = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(app, /applyStartupReduction:\$\('irpfApplyStartup'\)\.checked/);
  assert.doesNotMatch(app, /applyStartupReduction:\$\('irpfApplyStartup'\)\.checked && \$\('irpfStartupEnabled'\)\.checked/);
  assert.match(app, /startupManualConfirmation:\$\('irpfApplyStartup'\)\.checked && \['yes','manual'\]\.includes\(\$\('irpfStartupManual'\)\.value\)/);
  assert.match(html, /id="irpfStartupEnabled" type="checkbox" disabled/);
  assert.match(html, /id="irpfStartDate" type="date"/);
  assert.match(app, /activityStartDate:updateStartupDateValue\(\)/);
});

test('startup eligibility uses a native date picker and normalizes its value for the tax engine', async () => {
  const fs = await import('node:fs/promises');
  const app = await fs.readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const html = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(app, /if \(!\['yes','manual'\]\.includes\(\$\('irpfStartupManual'\)\.value\)\) syncStartupControls\('details'\);/);
  assert.match(app, /function updateStartupDateValue\(\)/);
  assert.match(html, /id="irpfStartDate"/);
  assert.match(html, /type="date"/);
  assert.match(app, /const isoMatch = \/\^\(\\d\{4\}\)-/);
  assert.match(app, /const legacyMatch = \/\^\(\\d\{2\}\)\\\/\(\\d\{2\}\)\\\/\(\\d\{4\}\)\$\//);
});

test('manual startup confirmation survives local-state restoration and is not reset on boot', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const restoreStart = app.indexOf('const restored = restoreLocalState');
  const restoreBlock = app.slice(restoreStart, restoreStart + 1100);
  assert.match(restoreBlock, /const savedMode = \$\('irpfStartupManual'\)\.value/);
  assert.match(restoreBlock, /\$\('irpfStartupManual'\)\.value = 'manual'/);
  assert.doesNotMatch(restoreBlock, /\$\('irpfStartupManual'\)\.value='no'/);
  assert.match(restoreBlock, /\$\('irpfStartupEnabled'\)\.checked = true/);
});


test('startup reduction UI defines rounding used for incremental tax saving and passes a normalized ISO date', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(app, /const round = value => Math\.round/);
  assert.match(app, /activityStartDate:updateStartupDateValue\(\)/);
  assert.match(app, /function updateStartupDateValue\(\)[\s\S]*?return value;/);
  assert.match(html, /id="irpfStartDate" type="date"/);
  assert.doesNotMatch(app, /maskStartupDateInput/);
});


test('legacy saved startup dates are migrated before assignment to the native date input', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(id === 'irpfStartDate'\)[\s\S]*?if \(legacy\) restoredValue = `\$\{legacy\[3\]\}-\$\{legacy\[2\]\}-\$\{legacy\[1\]\}`/);
  assert.match(app, /element\.value = restoredValue/);
});
