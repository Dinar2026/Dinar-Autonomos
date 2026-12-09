const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const amount = (value, label) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label} debe ser un importe no negativo.`);
  return n;
};
const rate = (value, label='Tipo de IVA') => {
  const n = amount(value, label);
  if (n > 100) throw new RangeError(`${label} no puede superar el 100%.`);
  return n;
};

/**
 * Ledger aritmético de IVA. La clasificación jurídica la selecciona el usuario;
 * esta función no decide localización, exención ni derecho a deducción.
 * sales: domestic | reverse | exempt | intra-goods | export | outside | pending
 * purchases: domestic | intra-acquisition | import-manual | reverse | no-vat | pending
 */
export function calculateVatLedger({ sales = [], purchases = [] } = {}) {
  const result = {
    outputVat: 0, selfAssessedOutputVat: 0, inputVat: 0,
    deductibleInputVat: 0, nonDeductibleInputVat: 0,
    netVat: 0, pendingSales: 0, pendingPurchases: 0,
    salesBase: 0, purchaseBase: 0, lines: []
  };
  for (const [index, row] of sales.entries()) {
    const base = amount(row.base ?? 0, `Base de venta ${index + 1}`);
    const pct = rate(row.rate ?? 0);
    const type = row.type || 'pending';
    const taxable = type === 'domestic' ? round(base * pct / 100) : 0;
    if (type === 'pending') result.pendingSales++;
    result.salesBase += base;
    result.outputVat += taxable;
    result.lines.push({ side: 'sale', type, base: round(base), vat: taxable, pending: type === 'pending' });
  }
  for (const [index, row] of purchases.entries()) {
    const base = amount(row.base ?? 0, `Base de compra ${index + 1}`);
    const pct = rate(row.rate ?? 0);
    const deductionPct = rate(row.deductionPercent ?? 0, 'Porcentaje deducible');
    const type = row.type || 'pending';
    const vat = type === 'no-vat' || type === 'pending' ? 0 :
      type === 'import-manual' ? amount(row.vatAmount ?? 0, `IVA de importación ${index + 1}`) : round(base * pct / 100);
    const selfAssessed = type === 'intra-acquisition' || type === 'reverse' ? vat : 0;
    const deductible = round(vat * deductionPct / 100);
    if (type === 'pending') result.pendingPurchases++;
    result.purchaseBase += base;
    result.inputVat += vat;
    result.selfAssessedOutputVat += selfAssessed;
    result.deductibleInputVat += deductible;
    result.nonDeductibleInputVat += vat - deductible;
    result.lines.push({ side: 'purchase', type, base: round(base), vat, selfAssessedOutputVat: selfAssessed, deductibleInputVat: deductible, nonDeductibleInputVat: round(vat - deductible), pending: type === 'pending' });
  }
  for (const key of ['outputVat','selfAssessedOutputVat','inputVat','deductibleInputVat','nonDeductibleInputVat','salesBase','purchaseBase']) result[key] = round(result[key]);
  result.netVat = round(result.outputVat + result.selfAssessedOutputVat - result.deductibleInputVat);
  return result;
}

/** Backwards-compatible arithmetic helper retained for existing integrations. */
export function calculateVat({ taxableBase = 0, outputRate = 0, deductibleInputVat = 0 }) {
  const base = amount(taxableBase, 'Base imponible');
  const pct = rate(outputRate);
  const inputVat = amount(deductibleInputVat, 'IVA soportado deducible');
  const outputVat = round(base * pct / 100);
  return { outputVat, deductibleInputVat: round(inputVat), netVat: round(outputVat - inputVat) };
}
