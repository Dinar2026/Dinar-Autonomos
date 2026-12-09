const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const nonNegative = (value, label) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label} debe ser un importe no negativo.`);
  return n;
};

export const retaTables = {
  2026: {
    status: 'validated-official',
    maximumBase: 5101.20,
    rates: { common: 28.30, professional: 1.30, cessation: 0.90, training: 0.10, mei: 0.90 },
    brackets: [
      { id:'reduced-1', label:'Reducida · hasta 670 €', min:0, max:670, baseMin:653.59, baseMax:718.94 },
      { id:'reduced-2', label:'Reducida · 670–900 €', min:670, exclusiveMin:true, max:900, baseMin:718.95, baseMax:900 },
      { id:'reduced-3', label:'Reducida · 900–1.166,70 €', min:900, exclusiveMin:true, max:1166.70, exclusiveMax:true, baseMin:849.67, baseMax:1166.70 },
      { id:'general-1', label:'General · 1.166,70–1.300 €', min:1166.70, max:1300, baseMin:950.98, baseMax:1300 },
      { id:'general-2', label:'General · 1.300–1.500 €', min:1300, exclusiveMin:true, max:1500, baseMin:960.78, baseMax:1500 },
      { id:'general-3', label:'General · 1.500–1.700 €', min:1500, exclusiveMin:true, max:1700, baseMin:960.78, baseMax:1700 },
      { id:'general-4', label:'General · 1.700–1.850 €', min:1700, exclusiveMin:true, max:1850, baseMin:1143.79, baseMax:1850 },
      { id:'general-5', label:'General · 1.850–2.030 €', min:1850, exclusiveMin:true, max:2030, baseMin:1209.15, baseMax:2030 },
      { id:'general-6', label:'General · 2.030–2.330 €', min:2030, exclusiveMin:true, max:2330, baseMin:1274.51, baseMax:2330 },
      { id:'general-7', label:'General · 2.330–2.760 €', min:2330, exclusiveMin:true, max:2760, baseMin:1356.21, baseMax:2760 },
      { id:'general-8', label:'General · 2.760–3.190 €', min:2760, exclusiveMin:true, max:3190, baseMin:1437.91, baseMax:3190 },
      { id:'general-9', label:'General · 3.190–3.620 €', min:3190, exclusiveMin:true, max:3620, baseMin:1519.61, baseMax:3620 },
      { id:'general-10', label:'General · 3.620–4.050 €', min:3620, exclusiveMin:true, max:4050, baseMin:1601.31, baseMax:4050 },
      { id:'general-11', label:'General · 4.050–6.000 €', min:4050, exclusiveMin:true, max:6000, baseMin:1732.03, baseMax:5101.20 },
      { id:'general-12', label:'General · más de 6.000 €', min:6000, exclusiveMin:true, max:Infinity, baseMin:1928.10, baseMax:5101.20 }
    ]
  }
};

function bracketFor(table, monthlyNet) {
  return table.brackets.find(b =>
    (b.exclusiveMin ? monthlyNet > b.min : monthlyNet >= b.min) &&
    (b.exclusiveMax ? monthlyNet < b.max : monthlyNet <= b.max)
  ) ?? null;
}

/**
 * Estimación RETA 2026 para autónomo persona física en régimen ordinario.
 * taxableNetAnnual: rendimiento neto fiscal anual antes de sumar cuotas RETA.
 * retaPaidAnnual: cuotas RETA pagadas que se suman para el cálculo de rendimientos computables.
 * Los ajustes especiales, pluriactividad y bonificaciones quedan fuera.
 */
export function calculateReta({
  year = 2026, taxableNetAnnual, retaPaidAnnual = 0, activeMonths = 12,
  genericExpenseRate = 7, provisionalBase, coverage = {}
}) {
  const table = retaTables[year];
  if (!table || table.status !== 'validated-official') {
    return { status:'pending', reason:`No hay parámetros RETA validados para ${year}.` };
  }
  const net = nonNegative(taxableNetAnnual, 'Rendimiento neto fiscal anual');
  const paid = nonNegative(retaPaidAnnual, 'Cuotas RETA abonadas');
  const months = Number(activeMonths);
  if (!Number.isInteger(months) || months < 1 || months > 12) throw new RangeError('Los meses en alta deben estar entre 1 y 12.');
  const generic = Number(genericExpenseRate);
  if (![3,7].includes(generic)) throw new RangeError('El porcentaje de gastos genéricos debe ser 7% o 3%.');
  const base = nonNegative(provisionalBase, 'Base provisional');
  if (base < 653.59 || base > table.maximumBase) throw new RangeError('La base provisional debe estar entre 653,59 € y 5.101,20 €.');
  const monthlyBeforeGeneric = (net + paid) / months;
  const monthlyNet = round(monthlyBeforeGeneric * (1 - generic / 100));
  const bracket = bracketFor(table, monthlyNet);
  if (!bracket) throw new RangeError('No se ha podido determinar el tramo de rendimientos.');
  const finalBase = round(Math.min(bracket.baseMax, Math.max(bracket.baseMin, base)));
  const rates = table.rates;
  const totalRate = rates.common + rates.professional + rates.cessation + rates.training + rates.mei;
  const monthlyQuota = round(base * totalRate / 100);
  const finalMonthlyQuota = round(finalBase * totalRate / 100);
  const regularisationMonthly = round(finalMonthlyQuota - monthlyQuota);
  return {
    status:'estimated', year, monthlyNet, annualNet:round(monthlyNet * months),
    monthlyBeforeGeneric:round(monthlyBeforeGeneric), genericExpenseRate:generic,
    bracketId:bracket.id, bracketLabel:bracket.label,
    bracketMin:bracket.min, bracketMax:Number.isFinite(bracket.max)?bracket.max:null,
    baseMin:bracket.baseMin, baseMax:bracket.baseMax,
    provisionalBase:base, suggestedBase:bracket.baseMin, finalBase,
    totalRate, monthlyQuota, annualQuota:round(monthlyQuota * months),
    finalMonthlyQuota, finalAnnualQuota:round(finalMonthlyQuota * months),
    regularisationMonthly, estimatedRegularisation:round(regularisationMonthly * months),
    rates, months
  };
}
