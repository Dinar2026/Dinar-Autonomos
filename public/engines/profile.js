const allowed = {
  profile: ['individual','societario','colaborador','agrario','artista','other'],
  activity: ['professional','business','agricultural','artistic','other'],
  territory: ['common','canary','ceuta','melilla','foral'],
  irpfRegime: ['direct-simplified','direct-normal','objective','not-applicable'],
  vatRegime: ['general','simplified','agriculture','used-goods','equivalence','exempt','other']
};
const labels = {
  territory: {common:'territorio común',canary:'Canarias',ceuta:'Ceuta',melilla:'Melilla',foral:'territorio foral (País Vasco/Navarra)'},
  irpfRegime: {'direct-simplified':'estimación directa simplificada','direct-normal':'estimación directa normal',objective:'estimación objetiva (módulos)','not-applicable':'régimen IRPF no determinado'},
  vatRegime: {general:'régimen general de IVA',simplified:'régimen simplificado de IVA',agriculture:'régimen especial de agricultura, ganadería y pesca','used-goods':'régimen de bienes usados, arte, antigüedades y colección',equivalence:'recargo de equivalencia',exempt:'actividad exenta / sin repercusión de IVA',other:'otro régimen de IVA'}
};
/** Validates selection structure only. It deliberately does not assert legal eligibility. */
export function validateProfile(input) {
  const errors = [];
  for (const [field, values] of Object.entries(allowed)) if (!values.includes(input[field])) errors.push(`Selección no válida: ${field}.`);
  if (['common','canary'].includes(input.territory) && !input.region) errors.push('Selecciona la comunidad autónoma de residencia fiscal.');
  if (input.territory === 'canary' && input.region !== 'canary') errors.push('Para Canarias, selecciona Canarias como comunidad autónoma.');
  if (!['common','canary'].includes(input.territory) && input.region) errors.push('La comunidad autónoma solo se utiliza en el perfil de territorio común o Canarias.');
  const warnings = [
    `La elegibilidad de ${labels.irpfRegime[input.irpfRegime] || 'este régimen IRPF'} no está verificada para tu actividad y ejercicio.`,
    `La aplicación no ha validado la compatibilidad de ${labels.vatRegime[input.vatRegime] || 'este régimen IVA'} con tus operaciones.`,
    'La selección de perfil no determina obligaciones censales, encuadramiento en RETA ni derecho a bonificaciones.'
  ];
  if (input.territory === 'canary') warnings.push('La escala autonómica canaria de IRPF sí se estima; el IGIC y sus particularidades indirectas no se calculan.');
  else if (!['common'].includes(input.territory)) warnings.push(`El tratamiento de ${labels.territory[input.territory] || 'este territorio'} requiere un motor fiscal territorial específico y todavía no se calcula.`);
  if (input.profile === 'agrario' || input.activity === 'agricultural') warnings.push('Los regímenes y particularidades de actividades agrarias requieren comprobación específica.');
  if (input.profile === 'artista' || input.activity === 'artistic') warnings.push('Las particularidades de artistas y actividades culturales no están implementadas.');
  return { valid: errors.length === 0, errors, warnings, legalEligibility: 'not-verified' };
}
