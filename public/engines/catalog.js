/** Category catalogue aligned to AEAT's IRPF activity-income/gasto headings.
 * Tax deductibility is intentionally not inferred by category.
 */
export const incomeCategories = [
  {id:'sales',label:'Ventas de bienes y productos',group:'Ingresos de explotación'},
  {id:'services',label:'Prestación de servicios',group:'Ingresos de explotación'},
  {id:'self-consumption',label:'Autoconsumo',group:'Ingresos de explotación'},
  {id:'grants',label:'Subvenciones y ayudas',group:'Otros ingresos computables'},
  {id:'stock-change',label:'Variación de existencias',group:'Otros ingresos computables'},
  {id:'funds',label:'Provisiones de fondos y suplidos',group:'Registro separado'},
  {id:'other-income',label:'Otros ingresos',group:'Otros ingresos computables'}
];
export const expenseCategories = [
  {id:'purchases',label:'Compras, mercaderías y materias primas'},
  {id:'staff',label:'Sueldos y salarios'},
  {id:'employer-social-security',label:'Seguridad Social a cargo de la empresa'},
  {id:'owner-social-security',label:'Cuotas RETA / mutualidad del titular'},
  {id:'indemnities',label:'Indemnizaciones'},
  {id:'employee-travel',label:'Dietas y viajes del personal'},
  {id:'other-staff',label:'Otros gastos de personal'},
  {id:'owner-meals',label:'Manutención del titular'},
  {id:'vehicle',label:'Vehículos y gastos asociados (afectación exclusiva / excepciones)'},
  {id:'rent',label:'Arrendamientos y cánones'},
  {id:'repairs',label:'Reparaciones y conservación'},
  {id:'utilities',label:'Suministros (luz, agua, gas)'},
  {id:'telecom',label:'Telefonía e internet'},
  {id:'professional-services',label:'Servicios profesionales independientes'},
  {id:'insurance',label:'Primas de seguros'},
  {id:'marketing',label:'Publicidad, marketing y comunicación'},
  {id:'software',label:'Software, licencias y herramientas digitales'},
  {id:'banking',label:'Servicios bancarios y similares'},
  {id:'financial',label:'Gastos financieros'},
  {id:'taxes',label:'Tributos fiscalmente deducibles (pendiente de análisis)'},
  {id:'input-vat',label:'IVA soportado no recuperable (caso por caso)'},
  {id:'bad-debts',label:'Pérdidas por insolvencias de deudores'},
  {id:'donations',label:'Mecenazgo y convenios de colaboración'},
  {id:'depreciation',label:'Amortización / depreciación'},
  {id:'other',label:'Otros gastos de actividad'},
  {id:'non-deductible',label:'Gasto no deducible / uso privado'}
];
export const deductionStatuses = [
  {id:'pending',label:'Pendiente de revisar'},
  {id:'potential',label:'Potencialmente deducible'},
  {id:'partial',label:'Posible deducción parcial'},
  {id:'no',label:'No deducible'},
  {id:'confirmed',label:'Validado por el usuario / asesor'}
];
export const incomeOperationTypes = [
  {id:'national',label:'España'},
  {id:'eu-business',label:'UE · empresa / profesional'},
  {id:'eu-consumer',label:'UE · particular'},
  {id:'non-eu',label:'Fuera de la UE'},
  {id:'exempt',label:'Exenta / no sujeta (por determinar)'}
];
export function sumAmounts(rows = []) {
  return rows.reduce((total, row) => {
    const n = Number(row.amount ?? 0);
    if (!Number.isFinite(n) || n < 0) throw new RangeError('Los importes deben ser números iguales o superiores a cero.');
    return total + n;
  }, 0);
}
