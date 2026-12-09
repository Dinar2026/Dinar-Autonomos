const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const valid = (value, label) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label}: introduce un importe igual o superior a cero.`);
  return n;
};
/** Aggregates user-entered activity amounts; no tax treatment is inferred. */
export function calculateFinancials(input) {
  const multiplier = input.period === 'annual' ? 1 : 12;
  const income = valid(input.income, 'Ingresos') * multiplier;
  const expenses = valid(input.expenses, 'Gastos') * multiplier;
  const reta = valid(input.reta, 'Cuota RETA') * multiplier;
  const withholding = valid(input.withholding ?? 0, 'Retenciones') * multiplier;
  const otherCashCosts = valid(input.otherCashCosts ?? 0, 'Otros pagos') * multiplier;
  const operatingResult = round(income - expenses);
  const resultAfterReta = round(operatingResult - reta);
  return {
    annualIncome: round(income), annualExpenses: round(expenses), annualReta: round(reta),
    annualWithholding: round(withholding), annualOtherCashCosts: round(otherCashCosts),
    operatingResult, resultAfterReta,
    cashBeforePersonalIncomeTax: round(resultAfterReta - otherCashCosts),
    periodMultiplier: multiplier
  };
}
export function sumRows(rows = []) {
  return round(rows.reduce((total, row) => {
    const amount = valid(row.amount ?? 0, row.label || 'Importe');
    return total + amount;
  }, 0));
}

/**
 * Cash net available after cash expenses, RETA and the incremental IRPF
 * attributed to the activity. Monthly value is an annual average / 12.
 * VAT is deliberately excluded; tax advances are not deducted twice.
 */
export function calculateNetAvailable({ resultAfterReta, incrementalIrpf }) {
  const beforeTax = Number(resultAfterReta);
  if (!Number.isFinite(beforeTax)) throw new RangeError('El resultado antes de IRPF debe ser un importe válido.');
  if (incrementalIrpf === null || incrementalIrpf === undefined || !Number.isFinite(Number(incrementalIrpf))) {
    return { status:'pending', annualBeforeTax:round(beforeTax), monthlyBeforeTax:round(beforeTax/12), annualNet:null, monthlyNet:null };
  }
  const tax = Number(incrementalIrpf);
  if (tax < 0) throw new RangeError('El IRPF incremental no puede ser negativo.');
  const annualNet = round(beforeTax - tax);
  return { status:'estimated', annualBeforeTax:round(beforeTax), monthlyBeforeTax:round(beforeTax/12), incrementalIrpf:round(tax), annualNet, monthlyNet:round(annualNet/12) };
}
