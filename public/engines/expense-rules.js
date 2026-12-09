const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const nonNegative = (value, label) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new RangeError(`${label} debe ser un importe no negativo.`);
  return n;
};

/**
 * Fiscal assistance for selected expenses. It calculates only the statutory
 * limit/formula when the user confirms the underlying facts. It is not a legal
 * determination of deductibility or a substitute for supporting evidence.
 */
export function calculateExpenseRule(row = {}, { period = 'monthly', year = 2026 } = {}) {
  const multiplier = period === 'annual' ? 1 : 12;
  const annualAmount = round(nonNegative(row.amount, 'Importe de gasto') * multiplier);
  const use = Number(row.businessUse ?? 100);
  if (!Number.isFinite(use) || use < 0 || use > 100) throw new RangeError('El uso profesional debe estar entre 0 y 100 %.');
  const pending = (reason, rule = 'manual-review') => ({ annualAmount: 0, rule, status: 'pending', reason });
  const eligible = (amount, reason, rule) => ({ annualAmount: round(Math.min(annualAmount, Math.max(0, amount))), rule, status: 'calculated', reason });

  if (row.category === 'utilities' || row.category === 'telecom') {
    if (!row.homePartiallyAffected) return eligible(annualAmount * use / 100, 'Se aplica el porcentaje de uso profesional introducido; comprueba la afectación y la justificación.', 'professional-use');
    const total = nonNegative(row.homeTotalArea, 'Superficie total de vivienda');
    const work = nonNegative(row.homeWorkArea, 'Superficie afecta');
    if (total <= 0 || work <= 0 || work > total) return pending('Indica una superficie afecta mayor que cero y no superior a la superficie total.', 'home-supplies');
    let percentage = 30 * work / total;
    if (row.homeProvenOverride === true) {
      percentage = Number(row.homeProvenPercentage);
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) throw new RangeError('El porcentaje probado de suministros debe estar entre 0 y 100 %.');
    }
    return eligible(annualAmount * percentage / 100, `Aplicado ${round(percentage)}% de suministros: ${row.homeProvenOverride ? 'porcentaje alternativo indicado como probado' : '30% × superficie afecta / superficie total'}.`, 'home-supplies');
  }

  if (row.category === 'owner-meals') {
    if (row.mealElectronicPayment !== true || row.mealRestaurant !== true || row.mealAway !== true) {
      return pending('Para calcular la manutención del titular confirma pago electrónico, establecimiento de restauración/hostelería y desplazamiento en el desarrollo de la actividad.', 'owner-meals');
    }
    const days = nonNegative(row.mealDays, 'Número de días con manutención');
    if (days <= 0) return pending('Indica el número de días con gasto de manutención.', 'owner-meals');
    const abroad = row.mealAbroad === true;
    const overnight = row.mealOvernight === true;
    const dailyLimit = abroad ? (overnight ? 91.35 : 48.08) : (overnight ? 53.34 : 26.67);
    const cap = dailyLimit * days * multiplier;
    return eligible(Math.min(annualAmount, cap), `Límite aplicado: ${dailyLimit.toLocaleString('es-ES')} €/día × ${days * multiplier} días anualizados.`, 'owner-meals');
  }

  if (row.category === 'insurance' && row.healthInsurance === true) {
    if (row.healthEligibleFamily !== true) return pending('Confirma que las personas cubiertas son el contribuyente, su cónyuge o hijos menores de 25 años que conviven con él.', 'health-insurance');
    const persons = Number(row.healthPersons);
    const disabled = Number(row.healthDisabledPersons ?? 0);
    if (!Number.isInteger(persons) || persons < 1 || !Number.isInteger(disabled) || disabled < 0 || disabled > persons) {
      return pending('Indica el número de personas cubiertas y cuántas tienen discapacidad reconocida.', 'health-insurance');
    }
    const annualLimit = (persons - disabled) * 500 + disabled * 1500;
    return eligible(Math.min(annualAmount, annualLimit), `Límite anual de primas de seguro de enfermedad: ${annualLimit.toLocaleString('es-ES')} € para ${persons} persona(s) cubierta(s).`, 'health-insurance');
  }

  if (row.category === 'vehicle') {
    if (row.vehicleException === 'mixed') return pending('El uso mixto privado/profesional de un turismo no permite presumir la afectación exclusiva. Revisa si concurre una excepción legal antes de incluirlo.', 'vehicle');
    if (!['exclusive', 'listed-exception'].includes(row.vehicleException)) return pending('Confirma afectación exclusiva o una categoría legal de excepción y conserva pruebas. No se presume la deducción por uso profesional parcial.', 'vehicle');
    return eligible(annualAmount, 'Importe calculado al 100% tras confirmar afectación exclusiva o una excepción legal. Revisa que el vehículo y la actividad encajan realmente en el supuesto.', 'vehicle');
  }

  return eligible(annualAmount * use / 100, 'Se aplica el porcentaje de uso profesional introducido. La correlación con ingresos, registro y justificación siguen siendo responsabilidad del usuario.', 'professional-use');
}
