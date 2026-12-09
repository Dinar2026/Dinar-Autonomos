import { calculateExpenseRule } from './expense-rules.js';

const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const nonNegative = (value, label) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label} debe ser un importe no negativo.`);
  return n;
};

/**
 * Builds an annual IRPF activity result from amounts the user explicitly marks
 * as tax-relevant. It does not decide deductibility or classify income legally.
 */
export function calculateActivityTaxBasis(input = {}) {
  const period = input.period === 'annual' ? 'annual' : 'monthly';
  const multiplier = period === 'annual' ? 1 : 12;
  if (input.mode === 'quick') {
    const income = nonNegative(input.income, 'Ingresos') * multiplier;
    const deductibleExpenses = nonNegative(input.deductibleExpenses, 'Gastos fiscalmente deducibles') * multiplier;
    const totalExpenses = nonNegative(input.totalExpenses ?? input.deductibleExpenses, 'Gastos totales') * multiplier;
    if (deductibleExpenses > totalExpenses + 0.001) throw new RangeError('Los gastos fiscalmente deducibles no pueden superar los gastos totales introducidos.');
    const retaPaid = nonNegative(input.retaPaid, 'Cuotas RETA') * multiplier;
    const withholding = nonNegative(input.withholding, 'Retenciones') * multiplier;
    const prepayments = nonNegative(input.prepayments, 'Pagos fraccionados') * multiplier;
    return {
      mode: 'quick', annualIncome: round(income), annualDeductibleExpenses: round(deductibleExpenses),
      annualRetaPaid: round(retaPaid), activityNetBeforeDifficultExpenses: round(income - deductibleExpenses - retaPaid),
      annualWithholding: round(withholding), annualPrepayments: round(prepayments),
      excludedExpenses: 0, unconfirmedExpenses: 0, excludedIncome: 0, annualAmortization: 0
    };
  }

  const incomes = Array.isArray(input.incomes) ? input.incomes : [];
  const expenses = Array.isArray(input.expenses) ? input.expenses : [];
  const assets = Array.isArray(input.assets) ? input.assets : [];
  let annualIncome = 0, annualWithholding = 0, excludedIncome = 0;
  for (const row of incomes) {
    const value = nonNegative(row.amount, 'Importe de ingreso') * multiplier;
    annualWithholding += nonNegative(row.withholding, 'Retención') * multiplier;
    // Provisions and suplidos in the user's catalogue are tracked separately,
    // not treated as turnover by this simplified activity basis.
    if (row.category === 'funds' || row.taxable !== true) excludedIncome += value;
    else annualIncome += value;
  }
  let annualDeductibleExpenses = 0, excludedExpenses = 0, unconfirmedExpenses = 0;
  let annualRetaPaid = 0;
  for (const row of expenses) {
    const value = nonNegative(row.amount, 'Importe de gasto') * multiplier;
    const use = Number(row.businessUse ?? 100);
    if (!Number.isFinite(use) || use < 0 || use > 100) throw new RangeError('El uso profesional debe estar entre 0 y 100 %.');
    if (row.category === 'owner-social-security') {
      if (row.status === 'confirmed') annualRetaPaid += value;
      else { excludedExpenses += value; unconfirmedExpenses += value; }
      continue;
    }
    if (['non-deductible', 'depreciation'].includes(row.category)) {
      excludedExpenses += value;
      continue;
    }
    if (row.status !== 'confirmed') {
      excludedExpenses += value;
      if (['pending', 'potential', 'partial'].includes(row.status)) unconfirmedExpenses += value;
      continue;
    }
    const rule = calculateExpenseRule({ ...row, amount: row.amount }, { period, year: input.year ?? 2026 });
    if (rule.status === 'pending') {
      excludedExpenses += value;
      unconfirmedExpenses += value;
      continue;
    }
    annualDeductibleExpenses += rule.annualAmount;
    excludedExpenses += Math.max(0, value - rule.annualAmount);
  }
  const explicitReta = nonNegative(input.retaPaid, 'Cuotas RETA') * multiplier;
  if (explicitReta > 0 && annualRetaPaid > 0) {
    throw new RangeError('Las cuotas RETA aparecen tanto en el campo específico como en el catálogo de gastos. Evita duplicarlas.');
  }
  annualRetaPaid += explicitReta;
  let annualAmortization = 0;
  for (const asset of assets) {
    const value = nonNegative(asset.annualAmortization, 'Amortización anual');
    const use = Number(asset.businessUse ?? 100);
    if (!Number.isFinite(use) || use < 0 || use > 100) throw new RangeError('La afectación profesional del activo debe estar entre 0 y 100 %.');
    if (asset.taxValidated === true) annualAmortization += value * use / 100;
  }
  annualDeductibleExpenses += annualAmortization;
  annualWithholding += nonNegative(input.withholding, 'Retenciones adicionales') * multiplier;
  const annualPrepayments = nonNegative(input.prepayments, 'Pagos fraccionados') * multiplier;
  return {
    mode: 'full', annualIncome: round(annualIncome), annualDeductibleExpenses: round(annualDeductibleExpenses),
    annualRetaPaid: round(annualRetaPaid), annualAmortization: round(annualAmortization),
    activityNetBeforeDifficultExpenses: round(annualIncome - annualDeductibleExpenses - annualRetaPaid),
    annualWithholding: round(annualWithholding), annualPrepayments: round(annualPrepayments),
    excludedExpenses: round(excludedExpenses), unconfirmedExpenses: round(unconfirmedExpenses),
    excludedIncome: round(excludedIncome)
  };
}
