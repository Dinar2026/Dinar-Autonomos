const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const amount = (value, label) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label} debe ser un importe no negativo.`);
  return n;
};
const signedAmount = (value, label) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) throw new RangeError(`${label} debe ser un importe válido.`);
  return n;
};

import fiscal2026 from '../../data/fiscal-years/2026.json' with { type: 'json' };

// Las tablas tributarias se mantienen en ficheros JSON separados por ejercicio.
const toBrackets = brackets => brackets.map(item => ({ ...item, upTo: item.upTo === null ? Infinity : item.upTo }));
export const irpfTables = {
  2026: {
    status: fiscal2026.irpf.status === 'partial-estimate' ? 'partial-validated' : 'pending',
    generalState: toBrackets(fiscal2026.irpf.tables.generalState),
    generalAutonomous: Object.fromEntries(Object.entries(fiscal2026.irpf.tables.generalAutonomous).map(([region, brackets]) => [region, toBrackets(brackets)])),
    savingsHalf: toBrackets(fiscal2026.irpf.tables.savingsHalf),
    minimumStateDefault: fiscal2026.irpf.tables.minimumStateDefault,
    minimumAutonomousDefault: fiscal2026.irpf.tables.minimumAutonomousDefault
  }
};

export function progressiveTax(base, brackets) {
  const taxable = amount(base, 'Base');
  let previous = 0, tax = 0;
  for (const bracket of brackets) {
    const slice = Math.max(0, Math.min(taxable, bracket.upTo) - previous);
    tax += slice * bracket.rate / 100;
    if (taxable <= bracket.upTo) break;
    previous = bracket.upTo;
  }
  return round(tax);
}

/**
 * Reducción del 20% por inicio de actividad (art. 32.3 LIRPF).
 * Solo calcula automáticamente cuando se han indicado todos los requisitos.
 */
export function calculateStartupReduction(input = {}) {
  if (!input.enabled) return { eligible: false, amount: 0, reason: 'No solicitada.' };
  const year = Number(input.year);
  const net = amount(input.activityNet, 'Rendimiento neto previo a reducción por inicio');
  if (input.manualConfirmation === true) {
    if (net <= 0) return { eligible: false, amount: 0, reason: 'No hay rendimiento neto positivo sobre el que aplicar la reducción.' };
    const base = Math.min(net, 100000);
    return { eligible: true, amount: round(base * 0.20), base: round(base), manualConfirmation: true, reason: 'Reducción aplicada por confirmación manual del usuario. Comprueba que cumples todos los requisitos legales del artículo 32.3 LIRPF.' };
  }
  const startDate = String(input.startDate || '');
  const startYear = Number(startDate.slice(0, 4));
  const firstPositiveYear = Number(input.firstPositiveYear);
  const dateMatch = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(startDate);
  const parsedDate = dateMatch ? new Date(Date.UTC(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3] || 1))) : null;
  const validCalendarDate = Boolean(dateMatch && parsedDate && parsedDate.getUTCFullYear() === Number(dateMatch[1]) && parsedDate.getUTCMonth() === Number(dateMatch[2]) - 1 && parsedDate.getUTCDate() === Number(dateMatch[3] || 1));
  if (!validCalendarDate || !Number.isInteger(startYear) || startYear < 2013 || startYear > year) {
    return { eligible: false, amount: 0, reason: 'Indica el mes y año de inicio válidos, desde 01/2013 y no posteriores al ejercicio.' };
  }
  if (!Number.isInteger(firstPositiveYear) || firstPositiveYear < startYear || ![firstPositiveYear, firstPositiveYear + 1].includes(year)) {
    return { eligible: false, amount: 0, reason: 'La reducción solo corresponde al primer ejercicio con rendimiento positivo y al siguiente. Indica el año del primer rendimiento positivo.' };
  }
  if (!['no', 'ceased-no-positive'].includes(input.previousYearActivity)) {
    return { eligible: false, amount: 0, reason: 'No se acredita el requisito de no haber ejercido otra actividad en el año anterior (salvo cese sin rendimiento neto positivo).' };
  }
  if (input.formerEmployerShareOver50 !== false) {
    return { eligible: false, amount: 0, reason: 'No se puede aplicar si más del 50% de los ingresos procede de un antiguo empleador del año anterior.' };
  }
  if (net <= 0) return { eligible: false, amount: 0, reason: 'No hay rendimiento neto positivo sobre el que aplicar la reducción.' };
  const base = Math.min(net, 100000);
  return { eligible: true, amount: round(base * 0.20), base: round(base), reason: 'Requisitos declarados como cumplidos. Verifica que abarcan todas tus actividades económicas, incluidas las realizadas mediante entidades en atribución de rentas.' };
}

/**
 * Estimación parcial de cuota IRPF. No es una simulación íntegra de Renta.
 * activityNet debe ser el rendimiento neto fiscal anual ya depurado por el usuario,
 * después de gastos deducibles (incluidas cuotas RETA) y antes de reducciones.
 */
export function calculateIrpf(input = {}) {
  const year = Number(input.year ?? 2026);
  const table = irpfTables[year];
  if (!table || table.status !== 'partial-validated') return { status: 'pending', reason: `No hay escalas IRPF validadas para ${year}.` };
  if (input.territory && !['common', 'canary'].includes(input.territory)) {
    return { status: 'pending', reason: 'El territorio seleccionado necesita un motor IRPF específico (foral, Ceuta o Melilla).'};
  }
  if (input.territory === 'canary' && input.region !== 'canary') {
    return { status: 'pending', reason: 'Para Canarias, selecciona la escala autonómica canaria.' };
  }
  if (input.profile && input.profile !== 'individual') {
    return { status: 'pending', reason: 'Este cálculo IRPF solo cubre de momento el perfil de autónomo individual; los perfiles societario, colaborador y otros requieren reglas específicas.' };
  }
  if (['agricultural', 'artistic'].includes(input.activity)) {
    return { status: 'pending', reason: 'Las particularidades de actividades agrarias o artísticas todavía no están incorporadas.' };
  }
  if (!['direct-simplified', 'direct-normal'].includes(input.irpfRegime)) {
    return { status: 'pending', reason: 'Este motor solo cubre estimación directa normal o simplificada; módulos y otros regímenes quedan pendientes.' };
  }
  const region = input.region;
  const autonomous = table.generalAutonomous[region];
  if (!autonomous) return { status: 'pending', reason: 'La escala autonómica de esta comunidad todavía no está incorporada.' };

  const preAdjustment = signedAmount(input.activityNetBeforeDifficultExpenses ?? input.activityNet, 'Rendimiento previo a gastos de difícil justificación');
  if (preAdjustment < 0) return { status: 'pending', reason: 'El rendimiento de actividad es negativo. La compensación de pérdidas y su integración con otras rentas todavía no están implementadas; no se calcula una cuota IRPF para evitar un resultado engañoso.' };
  let activityNet = amount(input.activityNet ?? preAdjustment, 'Rendimiento neto de actividad');
  let difficultExpensesDeduction = 0;
  if (input.irpfRegime === 'direct-simplified') {
    const rule = fiscal2026.irpf.simplified_direct_expense_difficult_justification;
    if (year === 2026 && rule?.status === 'validated-official-2026') {
      difficultExpensesDeduction = round(Math.min(Number(rule.limit), preAdjustment * Number(rule.rate) / 100));
      activityNet = Math.max(0, round(preAdjustment - difficultExpensesDeduction));
    }
  }
  const priorActivityReductions = amount(input.priorActivityReductions, 'Otras reducciones previas de actividad');
  const activityNetBeforeStartup = Math.max(0, round(activityNet - priorActivityReductions));
  const startup = calculateStartupReduction({
    year, enabled: input.applyStartupReduction === true, activityNet: activityNetBeforeStartup,
    startDate: input.activityStartDate, firstPositiveYear: input.firstPositiveYear, manualConfirmation: input.startupManualConfirmation === true,
    previousYearActivity: input.previousYearActivity, formerEmployerShareOver50: input.formerEmployerShareOver50
  });
  activityNet = Math.max(0, round(activityNetBeforeStartup - startup.amount));
  const otherGeneral = amount(input.otherGeneralIncome, 'Otras rentas generales');
  const generalBaseReductions = amount(input.generalBaseReductions, 'Otras reducciones de la base general');
  const savingsBase = amount(input.savingsBase, 'Base del ahorro');
  const stateMinimum = amount(input.stateMinimum ?? table.minimumStateDefault, 'Mínimo estatal');
  const autonomousMinimum = amount(input.autonomousMinimum ?? table.minimumAutonomousDefault[region], 'Mínimo autonómico');
  const withholding = amount(input.withholding, 'Retenciones');
  const prepayments = amount(input.prepayments, 'Pagos fraccionados');
  const generalBaseBeforeReductions = activityNet + otherGeneral;
  const generalBase = Math.max(0, round(generalBaseBeforeReductions - generalBaseReductions));

  const stateGeneralGross = progressiveTax(generalBase, table.generalState);
  const stateMinimumTax = progressiveTax(Math.min(generalBase, stateMinimum), table.generalState);
  const stateGeneralQuota = round(stateGeneralGross - stateMinimumTax);
  const autonomousGeneralGross = progressiveTax(generalBase, autonomous);
  const autonomousMinimumTax = progressiveTax(Math.min(generalBase, autonomousMinimum), autonomous);
  const autonomousGeneralQuota = round(autonomousGeneralGross - autonomousMinimumTax);
  const stateSavingsMinimumRemainder = Math.max(0, stateMinimum - generalBase);
  const autonomousSavingsMinimumRemainder = Math.max(0, autonomousMinimum - generalBase);
  const stateSavingsQuota = progressiveTax(savingsBase, table.savingsHalf) - progressiveTax(Math.min(savingsBase, stateSavingsMinimumRemainder), table.savingsHalf);
  const autonomousSavingsQuota = progressiveTax(savingsBase, table.savingsHalf) - progressiveTax(Math.min(savingsBase, autonomousSavingsMinimumRemainder), table.savingsHalf);
  const savingsMinimumRemainder = Math.max(stateSavingsMinimumRemainder, autonomousSavingsMinimumRemainder);
  const savingsTaxable = Math.max(0, savingsBase - savingsMinimumRemainder);
  const savingsQuota = round(stateSavingsQuota + autonomousSavingsQuota);
  const grossQuotaBeforeDeductions = round(stateGeneralQuota + autonomousGeneralQuota + savingsQuota);
  const manualDeductions = Array.isArray(input.manualDeductions) ? input.manualDeductions : [];
  let requestedStateDeductions = 0, requestedAutonomousDeductions = 0;
  for (const deduction of manualDeductions) {
    const deductionAmount = amount(deduction.amount, 'Importe de deducción');
    if (deduction.scope === 'state') requestedStateDeductions += deductionAmount;
    else if (deduction.scope === 'autonomous') requestedAutonomousDeductions += deductionAmount;
    else throw new RangeError('Selecciona si la deducción es estatal o autonómica.');
  }
  const stateDeductionsApplied = round(Math.min(stateGeneralQuota + stateSavingsQuota, requestedStateDeductions));
  const autonomousDeductionsApplied = round(Math.min(autonomousGeneralQuota + autonomousSavingsQuota, requestedAutonomousDeductions));
  const grossQuota = Math.max(0, round(grossQuotaBeforeDeductions - stateDeductionsApplied - autonomousDeductionsApplied));
  const advances = round(withholding + prepayments);
  const provisionalBalance = round(grossQuota - advances);
  const effectiveRate = generalBase + savingsBase > 0 ? round(grossQuota / (generalBase + savingsBase) * 100) : 0;

  return {
    status: 'partial-estimate', year, region, territory: input.territory || 'common',
    activityNet, activityNetBeforeStartup, priorActivityReductions, startupReduction: startup.amount, generalBaseBeforeReductions:round(generalBaseBeforeReductions), generalBaseReductions,  startupEligibility: startup, difficultExpensesDeduction, otherGeneralIncome: otherGeneral, generalBase, savingsBase,
    stateMinimum, autonomousMinimum, savingsMinimumRemainder: round(savingsMinimumRemainder), savingsTaxable: round(savingsTaxable),
    stateGeneralQuota, autonomousGeneralQuota, stateSavingsQuota: round(stateSavingsQuota), autonomousSavingsQuota: round(autonomousSavingsQuota), savingsQuota: round(savingsQuota), grossQuotaBeforeDeductions, stateDeductionsApplied, autonomousDeductionsApplied, grossQuota,
    withholding, prepayments, advances, provisionalBalance, effectiveRate,
    limitations: [
      'No integra todas las reducciones de base, compensaciones de ejercicios anteriores ni reglas de tributación conjunta.',
      'No identifica automáticamente las deducciones estatales o autonómicas. Tampoco incorpora circunstancias familiares detalladas; el mínimo estatal y autonómico se introduce de forma agregada.',
      'Las reducciones adicionales de la base general se introducen manualmente y no se validan ni se comprueban sus límites legales automáticamente.',
      'La deducción de gastos de difícil justificación es incompatible con determinadas reducciones, incluida la aplicable a ciertos trabajadores autónomos económicamente dependientes.',
      'No calcula la obligación o cuantía del modelo 130: los pagos fraccionados se introducen como anticipos ya realizados.',
      'La cuota diferencial definitiva puede variar por deducciones, ajustes y datos fiscales no incorporados.'
    ]
  };
}

/**
 * Incremental IRPF attributed to the self-employed activity. It compares
 * estimated gross tax with and without the activity, keeping other general
 * income, savings base and personal minimums unchanged. Tax advances are
 * deliberately excluded: they affect settlement, not the underlying tax cost.
 */
export function calculateIncrementalIrpf(input = {}) {
  const withActivity = calculateIrpf(input);
  if (withActivity.status !== 'partial-estimate') return { status: 'pending', reason: withActivity.reason };
  const withoutActivity = calculateIrpf({
    ...input, activityNetBeforeDifficultExpenses: 0, activityNet: 0,
    applyStartupReduction: false, priorActivityReductions: 0,
    withholding: 0, prepayments: 0
  });
  if (withoutActivity.status !== 'partial-estimate') return { status: 'pending', reason: withoutActivity.reason };
  const incrementalIrpf = round(Math.max(0, withActivity.grossQuota - withoutActivity.grossQuota));
  return { status: 'estimated', incrementalIrpf, withActivity, withoutActivity };
}
