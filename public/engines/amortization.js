import fiscal2026 from '../data/fiscal-years/2026.json' with { type: 'json' };

const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const amount = (value, label) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label} debe ser un importe no negativo.`);
  return n;
};

const yearTables = { 2026: fiscal2026.amortization };

export function getAmortizationCategories(regime = 'direct-simplified', year = 2026) {
  const table = yearTables[year];
  return table?.[regime] ?? [];
}

function dayOfYearFraction(dateValue, year) {
  const date = new Date(`${dateValue}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return null;
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const activeStart = Math.max(start, date.getTime());
  if (activeStart >= end) return 0;
  return (end - activeStart) / (end - start);
}

export function calculateAssetAmortization(input = {}) {
  const year = Number(input.year);
  const regime = input.regime || 'direct-simplified';
  const table = getAmortizationCategories(regime, year);
  if (!table.length) return { status:'pending', annualAmount:0, reason:`No hay una tabla de amortización validada para ${year} y ${regime}.` };
  const category = table.find(item => item.id === input.category);
  if (!category) return { status:'pending', annualAmount:0, reason:'Selecciona una categoría de amortización válida para el régimen IRPF.' };
  if (input.usedAsset === true) return { status:'pending', annualAmount:0, reason:'Los bienes usados pueden tener reglas específicas. La amortización automática de bienes usados está pendiente de implementar.' };
  if (input.specialIncentive === true) return { status:'pending', annualAmount:0, reason:'Los incentivos especiales (libertad o amortización acelerada) requieren una comprobación separada.' };

  const cost = amount(input.cost, 'Coste de adquisición');
  const residual = amount(input.residualValue, 'Valor residual');
  const accumulated = amount(input.accumulated, 'Amortización acumulada');
  const use = Number(input.businessUse ?? 100);
  if (!Number.isFinite(use) || use <= 0 || use > 100) throw new RangeError('La afectación profesional debe ser superior a 0 y no superar el 100 %.');
  if (cost <= 0) return { status:'pending', annualAmount:0, reason:'Introduce un coste de adquisición superior a cero.' };
  if (residual > cost) throw new RangeError('El valor residual no puede superar el coste de adquisición.');
  const depreciableBase = round((cost - residual) * use / 100);
  if (accumulated > depreciableBase + 0.01) throw new RangeError('La amortización acumulada no puede superar la base amortizable afecta.');
  const availableDate = String(input.availableDate || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(availableDate)) return { status:'pending', annualAmount:0, reason:'Indica la fecha en la que el bien estuvo en condiciones de funcionamiento.' };
  const acquiredDate = String(input.acquiredDate || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(acquiredDate)) return { status:'pending', annualAmount:0, reason:'Indica la fecha de adquisición del bien.' };
  if (availableDate < acquiredDate) {
    throw new RangeError('La fecha de puesta en funcionamiento no puede ser anterior a la adquisición.');
  }
  if (!Number.isInteger(year) || year < 2013 || year > 2100) throw new RangeError('Ejercicio fiscal no válido.');
  const fraction = dayOfYearFraction(availableDate, year);
  if (fraction === null) return { status:'pending', annualAmount:0, reason:'La fecha de puesta en funcionamiento no es válida.' };
  if (fraction === 0 || depreciableBase - accumulated <= 0) return { status:'calculated', annualAmount:0, rateMin:Math.ceil((100/category.maxYears)*100-1e-9)/100, rateMax:category.maxRate, fraction, remainingBase:round(Math.max(0,depreciableBase-accumulated)), reason:'No corresponde amortización en este ejercicio o la base amortizable está agotada.' };

  const minimumRate = 100 / category.maxYears;
  const minimumRateInput = Math.ceil(minimumRate * 100 - 1e-9) / 100;
  const rate = input.rate === '' || input.rate === undefined || input.rate === null ? category.maxRate : Number(input.rate);
  if (!Number.isFinite(rate) || rate < minimumRateInput - 0.000001 || rate > category.maxRate + 0.000001) {
    throw new RangeError(`El coeficiente debe estar entre ${minimumRateInput.toLocaleString('es-ES')} % y ${category.maxRate} % para esta categoría.`);
  }
  const annualBeforeCap = depreciableBase * rate / 100 * fraction;
  const annualAmount = round(Math.min(annualBeforeCap, Math.max(0, depreciableBase - accumulated)));
  return {
    status:'calculated', annualAmount, rate, rateMin:minimumRateInput, rateMax:category.maxRate,
    maxYears:category.maxYears, fraction:round(fraction * 100) / 100,
    depreciableBase, remainingBase:round(Math.max(0,depreciableBase-accumulated)),
    reason:`Coeficiente ${round(rate)} % (rango ${round(minimumRate)}–${category.maxRate} %), prorrateado por puesta en funcionamiento en el ejercicio y afectación del ${round(use)} %.`
  };
}
