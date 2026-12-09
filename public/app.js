import { calculateFinancials, calculateNetAvailable } from './engines/financial.js';
import { calculateActivityTaxBasis } from './engines/activity-tax.js';
import { calculateExpenseRule } from './engines/expense-rules.js';
import { calculateAssetAmortization, getAmortizationCategories } from './engines/amortization.js';
import { calculateIncrementalIrpf, calculateStartupReduction } from './engines/irpf/core.js';
import { calculateVatLedger } from './engines/vat.js';
import { validateProfile } from './engines/profile.js';
import { incomeCategories, expenseCategories, deductionStatuses, incomeOperationTypes } from './engines/catalog.js';
import { saveLocalState, loadLocalState, clearLocalState } from './engines/local-state.js';
const $ = id => document.getElementById(id);
let activeMode = 'quick';
const LOCAL_STATE_KEY = 'dinar-autonomos-state-v1';
const browserStorage = (() => { try { return window.localStorage; } catch { return null; } })();
const money = n => new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n);
const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const number = id => {
  const value = Number($(id).value);
  if (!Number.isFinite(value) || value < 0) throw new RangeError('Revisa los importes: deben ser números iguales o superiores a cero.');
  return value;
};
const setText = (id,value) => { $(id).textContent = value; };
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function options(items, selected) { return items.map(x=>`<option value="${esc(x.id)}" ${x.id===selected?'selected':''}>${esc(x.label)}</option>`).join(''); }
function field(label, control) { return `<label>${label}${control}</label>`; }
function createIncomeRow(values={}) {
  const row=document.createElement('div'); row.className='catalog-row income-entry';
  row.innerHTML=`<div class="catalog-row-head"><strong>Ingreso</strong><button type="button" class="remove-row" aria-label="Eliminar ingreso">Eliminar</button></div><div class="catalog-grid">
  ${field('Categoría',`<select class="income-category">${options(incomeCategories,values.category||'services')}</select>`)}
  ${field('Tipo de operación',`<select class="income-operation">${options(incomeOperationTypes,values.operation||'national')}</select>`)}
  ${field('Importe sin IVA (€)',`<input class="income-detail" type="number" min="0" step="0.01" value="${values.amount??0}">`)}
  ${field('Retención practicada (€)',`<input class="income-withholding" type="number" min="0" step="0.01" value="${values.withholding??0}">`)}
  </div><label class="checkline"><input class="income-taxable" type="checkbox" ${values.taxable===undefined?(['sales','services','self-consumption','other-income'].includes(values.category||'services')?'checked':''):values.taxable?'checked':''}> Incluir este ingreso en el rendimiento fiscal de actividad</label><p class="row-note">Marca esta casilla solo tras comprobar su tratamiento fiscal. Las provisiones de fondos y suplidos se excluyen del cálculo de ingresos.</p>`;
  row.querySelector('.remove-row').addEventListener('click',()=>{row.remove();update();});
  row.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',update);el.addEventListener('change',update);});
  $('incomeRows').append(row);
}
function expenseRuleControls(values={}) {
  return `<div class="expense-rule-controls hidden">
    <div class="expense-rule-home hidden"><strong>Regla de suministros de vivienda afecta</strong><label class="checkline"><input class="expense-home-partial" type="checkbox" ${values.homePartiallyAffected?'checked':''}> El gasto corresponde a suministros de mi vivienda habitual parcialmente afecta</label><div class="catalog-grid"><label>Superficie total vivienda (m²)<input class="expense-home-total" type="number" min="0" step="0.1" value="${values.homeTotalArea??0}"></label><label>Superficie afecta (m²)<input class="expense-home-work" type="number" min="0" step="0.1" value="${values.homeWorkArea??0}"></label></div><label class="checkline"><input class="expense-home-override" type="checkbox" ${values.homeProvenOverride?'checked':''}> Tengo pruebas de un porcentaje distinto al cálculo legal del 30%</label><label>Porcentaje alternativo probado (%)<input class="expense-home-percentage" type="number" min="0" max="100" step="0.1" value="${values.homeProvenPercentage??0}"></label></div>
    <div class="expense-rule-meals hidden"><strong>Regla de manutención del titular</strong><div class="catalog-grid"><label>Días con gastos en este periodo<input class="expense-meal-days" type="number" min="0" step="1" value="${values.mealDays??0}"></label><label>Destino<select class="expense-meal-abroad"><option value="no" ${!values.mealAbroad?'selected':''}>España</option><option value="yes" ${values.mealAbroad?'selected':''}>Extranjero</option></select></label></div><label class="checkline"><input class="expense-meal-electronic" type="checkbox" ${values.mealElectronicPayment?'checked':''}> Pagado por medio electrónico</label><label class="checkline"><input class="expense-meal-restaurant" type="checkbox" ${values.mealRestaurant?'checked':''}> Gasto en restaurante u hostelería</label><label class="checkline"><input class="expense-meal-away" type="checkbox" ${values.mealAway?'checked':''}> Desplazamiento por actividad a municipio distinto del lugar habitual de trabajo y residencia</label><label class="checkline"><input class="expense-meal-overnight" type="checkbox" ${values.mealOvernight?'checked':''}> Con pernocta</label></div>
    <div class="expense-rule-health hidden"><strong>Seguro de enfermedad</strong><label class="checkline"><input class="expense-health-insurance" type="checkbox" ${values.healthInsurance?'checked':''}> Es una prima de seguro de enfermedad</label><div class="catalog-grid"><label>Personas cubiertas elegibles<input class="expense-health-persons" type="number" min="1" step="1" value="${values.healthPersons??1}"></label><label>Personas con discapacidad reconocida<input class="expense-health-disabled" type="number" min="0" step="1" value="${values.healthDisabledPersons??0}"></label></div><label class="checkline"><input class="expense-health-family" type="checkbox" ${values.healthEligibleFamily?'checked':''}> Solo cubre al contribuyente, cónyuge o hijos menores de 25 años convivientes</label></div>
    <div class="expense-rule-vehicle hidden"><strong>Vehículos: regla restrictiva</strong><label>Situación de afectación<select class="expense-vehicle-exception"><option value="unknown" ${!values.vehicleException||values.vehicleException==='unknown'?'selected':''}>Pendiente de comprobar</option><option value="exclusive" ${values.vehicleException==='exclusive'?'selected':''}>Afectación exclusiva acreditable</option><option value="listed-exception" ${values.vehicleException==='listed-exception'?'selected':''}>Categoría legal de excepción (mercancías, transporte de viajeros, autoescuela, agentes comerciales o alquiler)</option><option value="mixed" ${values.vehicleException==='mixed'?'selected':''}>Uso mixto privado y profesional</option></select></label><p class="row-note">En turismos, el uso profesional parcial no implica por sí solo afectación fiscal. No marques una excepción sin verificar que tu actividad y vehículo encajan legalmente.</p></div>
    <p class="row-note expense-rule-result" aria-live="polite">La regla asistida se calculará al actualizar los importes.</p>
  </div>`;
}
function refreshExpenseRuleControls(row) {
  const category=row.querySelector('.expense-category').value;
  const root=row.querySelector('.expense-rule-controls');
  root.classList.toggle('hidden',!['utilities','telecom','owner-meals','insurance','vehicle'].includes(category));
  row.querySelector('.expense-rule-home').classList.toggle('hidden',!['utilities','telecom'].includes(category));
  row.querySelector('.expense-rule-meals').classList.toggle('hidden',category!=='owner-meals');
  row.querySelector('.expense-rule-health').classList.toggle('hidden',category!=='insurance');
  row.querySelector('.expense-rule-vehicle').classList.toggle('hidden',category!=='vehicle');
}
function readExpenseRows() {
  return [...document.querySelectorAll('.expense-entry')].map(row=>({
    category:row.querySelector('.expense-category').value,
    amount:Number(row.querySelector('.expense-detail').value),
    status:row.querySelector('.expense-status').value,
    businessUse:Number(row.querySelector('.expense-business-use').value),
    homePartiallyAffected:row.querySelector('.expense-home-partial').checked,
    homeTotalArea:Number(row.querySelector('.expense-home-total').value),
    homeWorkArea:Number(row.querySelector('.expense-home-work').value),
    homeProvenOverride:row.querySelector('.expense-home-override').checked,
    homeProvenPercentage:Number(row.querySelector('.expense-home-percentage').value),
    mealDays:Number(row.querySelector('.expense-meal-days').value),
    mealAbroad:row.querySelector('.expense-meal-abroad').value==='yes',
    mealElectronicPayment:row.querySelector('.expense-meal-electronic').checked,
    mealRestaurant:row.querySelector('.expense-meal-restaurant').checked,
    mealAway:row.querySelector('.expense-meal-away').checked,
    mealOvernight:row.querySelector('.expense-meal-overnight').checked,
    healthInsurance:row.querySelector('.expense-health-insurance').checked,
    healthPersons:Number(row.querySelector('.expense-health-persons').value),
    healthDisabledPersons:Number(row.querySelector('.expense-health-disabled').value),
    healthEligibleFamily:row.querySelector('.expense-health-family').checked,
    vehicleException:row.querySelector('.expense-vehicle-exception').value
  }));
}
function createExpenseRow(values={}) {
  const row=document.createElement('div'); row.className='catalog-row expense-entry';
  row.innerHTML=`<div class="catalog-row-head"><strong>Gasto</strong><button type="button" class="remove-row" aria-label="Eliminar gasto">Eliminar</button></div><div class="catalog-grid">
  ${field('Categoría',`<select class="expense-category">${options(expenseCategories,values.category||'professional-services')}</select>`)}
  ${field('Importe (€)',`<input class="expense-detail" type="number" min="0" step="0.01" value="${values.amount??0}">`)}
  ${field('Estado de revisión',`<select class="expense-status">${options(deductionStatuses,values.status||'pending')}</select>`)}
  ${field('Justificante',`<select class="expense-proof">${options([{id:'invoice',label:'Factura completa'},{id:'simplified',label:'Factura simplificada / ticket'},{id:'receipt',label:'Recibo / otro documento'},{id:'none',label:'Sin justificante'},{id:'unknown',label:'Pendiente de identificar'}],values.proof||'unknown')}</select>`)}
  ${field('Porcentaje de uso profesional (%)',`<input class="expense-business-use" type="number" min="0" max="100" step="1" value="${values.businessUse??100}">`)}
  ${field('Nota / proveedor',`<input class="expense-note" type="text" maxlength="120" placeholder="Opcional" value="${esc(values.note||'')}">`)}
  </div>${expenseRuleControls(values)}<p class="row-note">Solo los gastos confirmados se incorporan. La regla asistida calcula límites/formulas cuando hay datos suficientes; no certifica por sí sola la deducibilidad.</p>`;
  row.querySelector('.remove-row').addEventListener('click',()=>{row.remove();update();});
  row.querySelector('.expense-category').addEventListener('change',()=>{refreshExpenseRuleControls(row);update();});
  row.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',update);el.addEventListener('change',update);});
  refreshExpenseRuleControls(row);
  $('expenseRows').append(row);
}

function createVatSaleRow(values={}) {
  const row=document.createElement('div'); row.className='catalog-row vat-sale-entry';
  row.innerHTML=`<div class="catalog-row-head"><strong>Operación emitida</strong><button type="button" class="remove-row" aria-label="Eliminar operación emitida">Eliminar</button></div><div class="catalog-grid">
  ${field('Descripción',`<input class="vat-description" maxlength="120" placeholder="Factura / cliente (opcional)" value="${esc(values.description||'')}">`)}
  ${field('Calificación seleccionada',`<select class="vat-sale-type">${options(vatSaleTypes,values.type||'pending')}</select>`)}
  ${field('Base imponible (€)',`<input class="vat-base" type="number" min="0" step="0.01" value="${values.base??0}">`)}
  ${field('Tipo de IVA (%)',`<input class="vat-rate" type="number" min="0" max="100" step="0.01" value="${values.rate??21}">`)}
  </div><p class="row-note">Solo las operaciones marcadas como sujetas y no exentas nacionales generan IVA repercutido. Las demás clasificaciones no se verifican automáticamente.</p>`;
  row.querySelector('.remove-row').addEventListener('click',()=>{row.remove();update();});
  row.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',update);el.addEventListener('change',update);});
  $('vatSalesRows').append(row);
}
function createVatPurchaseRow(values={}) {
  const row=document.createElement('div'); row.className='catalog-row vat-purchase-entry';
  row.innerHTML=`<div class="catalog-row-head"><strong>Operación recibida</strong><button type="button" class="remove-row" aria-label="Eliminar operación recibida">Eliminar</button></div><div class="catalog-grid">
  ${field('Descripción',`<input class="vat-description" maxlength="120" placeholder="Factura / proveedor (opcional)" value="${esc(values.description||'')}">`)}
  ${field('Calificación seleccionada',`<select class="vat-purchase-type">${options(vatPurchaseTypes,values.type||'pending')}</select>`)}
  ${field('Base imponible (€)',`<input class="vat-base" type="number" min="0" step="0.01" value="${values.base??0}">`)}
  ${field('Tipo de IVA (%)',`<input class="vat-rate" type="number" min="0" max="100" step="0.01" value="${values.rate??21}">`)}
  ${field('Cuota IVA importación (€) · solo importación',`<input class="vat-manual-amount" type="number" min="0" step="0.01" value="${values.vatAmount??0}">`)}
  ${field('Porcentaje de cuota deducible (%)',`<input class="vat-deduction" type="number" min="0" max="100" step="0.01" value="${values.deductionPercent??100}">`)}
  </div><p class="row-note">La deducibilidad se introduce manualmente. Para adquisiciones intracomunitarias e inversión del sujeto pasivo se calcula también la autorrepercusión; comprueba el tratamiento antes de usarlo.</p>`;
  row.querySelector('.remove-row').addEventListener('click',()=>{row.remove();update();});
  row.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',update);el.addEventListener('change',update);});
  $('vatPurchaseRows').append(row);
}
function readVatRows(selector, side) {
  return [...document.querySelectorAll(selector)].map(row=>({
    type:row.querySelector(side==='sale'?'.vat-sale-type':'.vat-purchase-type').value,
    base:Number(row.querySelector('.vat-base').value),
    rate:Number(row.querySelector('.vat-rate').value),
    ...(side==='purchase'?{vatAmount:Number(row.querySelector('.vat-manual-amount').value),deductionPercent:Number(row.querySelector('.vat-deduction').value)}:{})
  }));
}
function createAssetRow(values={}) {
  const regime=$('irpfRegime').value;
  const categories=getAmortizationCategories(regime,Number($('year').value));
  const row=document.createElement('div'); row.className='catalog-row asset-entry';
  row.innerHTML=`<div class="catalog-row-head"><strong>Bien de inversión</strong><button type="button" class="remove-row" aria-label="Eliminar bien">Eliminar</button></div><div class="catalog-grid">
  ${field('Descripción',`<input class="asset-name" type="text" maxlength="120" placeholder="Ordenador, mobiliario…" value="${esc(values.name||'')}">`)}
  ${field('Categoría fiscal',`<select class="asset-type">${options(categories,values.category||categories[0]?.id||'')}</select>`)}
  ${field('Fecha de adquisición',`<input class="asset-date" type="date" value="${esc(values.date||'')}">`)}
  ${field('Puesta en funcionamiento',`<input class="asset-available-date" type="date" value="${esc(values.availableDate||values.date||'')}">`)}
  ${field('Coste de adquisición (€)',`<input class="asset-cost" type="number" min="0" step="0.01" value="${values.cost??0}">`)}
  ${field('Valor residual (€)',`<input class="asset-residual" type="number" min="0" step="0.01" value="${values.residualValue??0}">`)}
  ${field('Afectación profesional (%)',`<input class="asset-use" type="number" min="0.01" max="100" step="0.01" value="${values.businessUse??100}">`)}
  ${field('Coeficiente anual (%)',`<input class="asset-rate" type="number" min="0" step="0.01" placeholder="Máximo legal" value="${values.rate??''}">`)}
  ${field('Amortización acumulada afecta (€)',`<input class="asset-accumulated" type="number" min="0" step="0.01" value="${values.accumulated??0}">`)}
  ${field('Amortización fiscal estimada este año (€)',`<input class="asset-annual-amortization" type="number" min="0" step="0.01" value="${values.annualAmortization??0}" readonly>`)}
  </div><label class="checkline"><input class="asset-used" type="checkbox" ${values.usedAsset?'checked':''}> El bien fue adquirido usado</label>
  <label class="checkline"><input class="asset-special" type="checkbox" ${values.specialIncentive?'checked':''}> Quiero aplicar libertad o amortización acelerada (requiere revisión)</label>
  <label class="checkline"><input class="asset-tax-validated" type="checkbox" ${values.taxValidated?'checked':''}> Incluir en el rendimiento fiscal tras revisar los datos y requisitos</label>
  <p class="row-note asset-amortization-note" aria-live="polite">Elige categoría, coste y fecha de puesta en funcionamiento para calcular la amortización lineal del ejercicio.</p>`;
  row.querySelector('.remove-row').addEventListener('click',()=>{row.remove();update();});
  row.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',update);el.addEventListener('change',update);});
  $('assetRows').append(row);
}
function refreshAssetCategories() {
  const regime=$('irpfRegime').value;
  const year=Number($('year').value);
  for (const row of document.querySelectorAll('.asset-entry')) {
    const select=row.querySelector('.asset-type');
    const previous=select.value;
    const categories=getAmortizationCategories(regime,year);
    select.innerHTML=options(categories,categories.some(item=>item.id===previous)?previous:(categories[0]?.id||''));
  }
}

function collectLocalState() {
  const controls = {};
  document.querySelectorAll('input[id],select[id],textarea[id]').forEach(element => {
    controls[element.id] = element.type === 'checkbox' ? { checked: element.checked } : { value: element.value };
  });
  const incomes = [...document.querySelectorAll('.income-entry')].map(row => ({
    category: row.querySelector('.income-category').value,
    operation: row.querySelector('.income-operation').value,
    amount: row.querySelector('.income-detail').value,
    withholding: row.querySelector('.income-withholding').value,
    taxable: row.querySelector('.income-taxable').checked
  }));
  const expenses = readExpenseRows().map((row, index) => ({
    ...row,
    proof: document.querySelectorAll('.expense-entry')[index].querySelector('.expense-proof').value,
    note: document.querySelectorAll('.expense-entry')[index].querySelector('.expense-note').value
  }));
  const assets = [...document.querySelectorAll('.asset-entry')].map(row => ({
    name: row.querySelector('.asset-name').value,
    category: row.querySelector('.asset-type').value,
    date: row.querySelector('.asset-date').value,
    availableDate: row.querySelector('.asset-available-date').value,
    cost: row.querySelector('.asset-cost').value,
    residualValue: row.querySelector('.asset-residual').value,
    businessUse: row.querySelector('.asset-use').value,
    rate: row.querySelector('.asset-rate').value,
    accumulated: row.querySelector('.asset-accumulated').value,
    usedAsset: row.querySelector('.asset-used').checked,
    specialIncentive: row.querySelector('.asset-special').checked,
    taxValidated: row.querySelector('.asset-tax-validated').checked
  }));
  const vatSales = [...document.querySelectorAll('.vat-sale-entry')].map(row => ({
    description: row.querySelector('.vat-description').value,
    type: row.querySelector('.vat-sale-type').value,
    base: row.querySelector('.vat-base').value,
    rate: row.querySelector('.vat-rate').value
  }));
  const vatPurchases = [...document.querySelectorAll('.vat-purchase-entry')].map(row => ({
    description: row.querySelector('.vat-description').value,
    type: row.querySelector('.vat-purchase-type').value,
    base: row.querySelector('.vat-base').value,
    rate: row.querySelector('.vat-rate').value,
    vatAmount: row.querySelector('.vat-manual-amount').value,
    deductionPercent: row.querySelector('.vat-deduction').value
  }));
  return { version: 1, controls, incomes, expenses, assets, vatSales, vatPurchases, mode: activeMode };
}
function saveCurrentState() {
  if (!browserStorage) { setText('localSaveStatus', 'El navegador no permite guardar datos localmente.'); return; }
  const saved = saveLocalState(browserStorage, LOCAL_STATE_KEY, collectLocalState());
  setText('localSaveStatus', saved ? 'Datos guardados automáticamente en este dispositivo.' : 'No se han podido guardar los datos. Comprueba el espacio disponible del navegador.');
}
function restoreLocalState(state) {
  if (!state || state.version !== 1) return false;
  for (const [id, saved] of Object.entries(state.controls || {})) {
    const element = $(id);
    if (!element || !saved) continue;
    if (element.type === 'checkbox') element.checked = Boolean(saved.checked);
    else if ('value' in saved) {
      let restoredValue = String(saved.value);
      if (id === 'irpfStartDate') {
        const legacy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(restoredValue);
        const monthOnly = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(restoredValue);
        if (legacy) restoredValue = `${legacy[3]}-${legacy[2]}-${legacy[1]}`;
        else if (monthOnly) restoredValue = `${monthOnly[1]}-${monthOnly[2]}-01`;
      }
      element.value = restoredValue;
    }
    if (element.tagName === 'SELECT' && element.selectedOptions[0]?.disabled) {
      const firstAvailable = [...element.options].find(option => !option.disabled);
      if (firstAvailable) element.value = firstAvailable.value;
    }
  }
  for (const [id, rows] of Object.entries({ incomeRows: state.incomes, expenseRows: state.expenses, assetRows: state.assets, vatSalesRows: state.vatSales, vatPurchasesRows: state.vatPurchases })) {
    const container = $(id);
    if (!container || !Array.isArray(rows)) continue;
    container.innerHTML = '';
    const creator = { incomeRows: createIncomeRow, expenseRows: createExpenseRow, assetRows: createAssetRow, vatSalesRows: createVatSaleRow, vatPurchasesRows: createVatPurchaseRow }[id];
    rows.forEach(row => creator(row));
  }
  setMode(state.mode || 'quick');
  return true;
}

function setMode(mode) {
  activeMode = mode === 'full' ? 'full' : 'quick';
  $('fullPanel').classList.toggle('hidden', activeMode !== 'full');
  $('calculatorModeNotice').classList.toggle('hidden', activeMode !== 'full');
  ['quickIncome','quickExpenses','quickReta','quickPeriod'].forEach(id => { $(id).disabled = activeMode === 'full'; });
  document.querySelectorAll('.mode-tab').forEach(button => { const active=button.dataset.mode===activeMode; button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active)); });
}
function setTab(tab) {
  const parameters = tab === 'parameters';
  $('calculatorPanel').classList.toggle('hidden', parameters);
  $('parametersPanel').classList.toggle('hidden', !parameters);
  document.querySelectorAll('.main-tab').forEach(button => { const active=button.dataset.tab===tab; button.classList.toggle('active',active); button.setAttribute('aria-selected',String(active)); });
}
function selectedPeriod(id) { return $(id).value === 'annual' ? 'annual' : 'monthly'; }
function sumInputs(selector) { return [...document.querySelectorAll(selector)].reduce((t,el)=>{const n=Number(el.value);if(!Number.isFinite(n)||n<0)throw new RangeError('Revisa los importes: deben ser números iguales o superiores a cero.');return t+n;},0); }
function updateQuick() {
  const result=calculateFinancials({period:selectedPeriod('quickPeriod'),income:number('quickIncome'),expenses:number('quickExpenses'),reta:number('quickReta'),withholding:number('quickWithholding')});
  setText('quickIncomeOut',money(result.annualIncome)); setText('quickExpensesOut','− '+money(result.annualExpenses)); setText('quickRetaOut','− '+money(result.annualReta));
  return result;
}
function updateFull() {
  const period=selectedPeriod('fullPeriod'), multiplier=period==='annual'?1:12;
  const incomeRows=[...document.querySelectorAll('.income-entry')].map(row=>({
    category:row.querySelector('.income-category').value,
    amount:Number(row.querySelector('.income-detail').value),
    withholding:Number(row.querySelector('.income-withholding').value),
    taxable:row.querySelector('.income-taxable').checked
  }));
  const expenseRows=readExpenseRows();
  const expensePeriod=selectedPeriod('fullPeriod');
  [...document.querySelectorAll('.expense-entry')].forEach((row,index)=>{
    const rule=calculateExpenseRule(expenseRows[index],{period:expensePeriod,year:Number($('year').value)});
    const note=row.querySelector('.expense-rule-result');
    note.textContent=rule.status==='pending' ? rule.reason : `${rule.reason} Importe anual calculado: ${money(rule.annualAmount)}${expenseRows[index].status==='confirmed'?' · se incluirá si se cumplen los requisitos':' · no se incluye hasta marcar el gasto como validado'}.`;
  });
  const assets=[...document.querySelectorAll('.asset-entry')].map(row=>{
    const result=calculateAssetAmortization({
      year:Number($('year').value),regime:$('irpfRegime').value,category:row.querySelector('.asset-type').value,
      cost:Number(row.querySelector('.asset-cost').value),residualValue:Number(row.querySelector('.asset-residual').value),
      businessUse:Number(row.querySelector('.asset-use').value),rate:row.querySelector('.asset-rate').value,
      accumulated:Number(row.querySelector('.asset-accumulated').value),acquiredDate:row.querySelector('.asset-date').value,
      availableDate:row.querySelector('.asset-available-date').value,usedAsset:row.querySelector('.asset-used').checked,
      specialIncentive:row.querySelector('.asset-special').checked
    });
    row.querySelector('.asset-annual-amortization').value=String(result.annualAmount||0);
    row.querySelector('.asset-amortization-note').textContent=result.reason;
    return {annualAmortization:result.annualAmount,businessUse:Number(row.querySelector('.asset-use').value),taxValidated:row.querySelector('.asset-tax-validated').checked&&result.status==='calculated'};
  });
  const annualAmortization=sumInputs('.asset-entry .asset-annual-amortization');
  const annualAmortizationIncluded=[...document.querySelectorAll('.asset-entry')].reduce((total,row)=>total+(row.querySelector('.asset-tax-validated').checked?Number(row.querySelector('.asset-annual-amortization').value):0),0);
  const allExpenseRows=[...document.querySelectorAll('.expense-entry')];
  const nonRetaExpenses=allExpenseRows.filter(row=>!['owner-social-security','depreciation'].includes(row.querySelector('.expense-category').value)).reduce((total,row)=>total+Number(row.querySelector('.expense-detail').value),0);
  const retaRows=allExpenseRows.filter(row=>row.querySelector('.expense-category').value==='owner-social-security').reduce((total,row)=>total+Number(row.querySelector('.expense-detail').value),0);
  const manualReta=number('fullReta');
  if(manualReta>0 && retaRows>0) throw new RangeError('Has registrado cuotas RETA en el campo específico y en el catálogo de gastos. Deja uno de los dos a cero para evitar duplicarlas.');
  const retaInput=manualReta>0?manualReta:retaRows;
  const expenses=nonRetaExpenses;
  const lineWithholding=sumInputs('.income-withholding');
  const result=calculateFinancials({period,income:sumInputs('.income-detail'),expenses,reta:retaInput,withholding:number('fullWithholding')+lineWithholding,otherCashCosts:number('fullPrepayments')});
  const vat=calculateVatLedger({sales:readVatRows('.vat-sale-entry','sale'),purchases:readVatRows('.vat-purchase-entry','purchase')});
  setText('fullIncomeOut',money(result.annualIncome)); setText('fullExpensesOut','− '+money(result.annualExpenses)); setText('fullRetaOut','− '+money(result.annualReta));
  setText('vatOutput',money(vat.outputVat)); setText('vatSelfAssessed',money(vat.selfAssessedOutputVat)); setText('vatInputTotal',money(vat.inputVat)); setText('vatDeductible','− '+money(vat.deductibleInputVat)); setText('vatNonDeductible',money(vat.nonDeductibleInputVat)); setText('vatNet',money(vat.netVat)); setText('vatPendingSummary',`Operaciones pendientes de calificación: ${vat.pendingSales} emitidas y ${vat.pendingPurchases} recibidas. No se incluyen en las cuotas calculadas.`);
  const reviewCounts={pending:0,potential:0,partial:0,no:0,confirmed:0};
  document.querySelectorAll('.expense-status').forEach(el=>reviewCounts[el.value]=(reviewCounts[el.value]||0)+1);
  setText('expenseReviewSummary',`Gastos: ${document.querySelectorAll('.expense-entry').length} · Pendientes: ${reviewCounts.pending} · Potencialmente deducibles: ${reviewCounts.potential} · Parciales: ${reviewCounts.partial} · No deducibles: ${reviewCounts.no} · Validados por usuario/asesor: ${reviewCounts.confirmed}`);
  setText('amortizationSummary',`Amortización calculada: ${money(annualAmortization)} · marcada para incluir en IRPF: ${money(annualAmortizationIncluded)}. Es un gasto fiscal sin salida de caja del ejercicio: reduce el rendimiento sujeto a IRPF, pero no se resta otra vez del dinero disponible.`);
  setText('fullAmortizationOut',money(annualAmortizationIncluded));
  return result;
}
function updateActivityTaxBasis(quickResult, fullResult) {
  const isQuick=activeMode === 'quick';
  const basis=isQuick?calculateActivityTaxBasis({
    mode:'quick',period:selectedPeriod('quickPeriod'),income:number('quickIncome'),totalExpenses:number('quickExpenses'),
    deductibleExpenses:$('quickAllExpensesDeductible').checked?number('quickExpenses'):number('quickTaxExpenses'),retaPaid:number('quickReta'),withholding:number('quickWithholding'),prepayments:0
  }):calculateActivityTaxBasis({
    mode:'full',period:selectedPeriod('fullPeriod'),
    incomes:[...document.querySelectorAll('.income-entry')].map(row=>({category:row.querySelector('.income-category').value,amount:Number(row.querySelector('.income-detail').value),withholding:Number(row.querySelector('.income-withholding').value),taxable:row.querySelector('.income-taxable').checked})),
    expenses:readExpenseRows(),year:Number($('year').value),
    assets:[...document.querySelectorAll('.asset-entry')].map(row=>({annualAmortization:Number(row.querySelector('.asset-annual-amortization').value),businessUse:Number(row.querySelector('.asset-use').value),taxValidated:row.querySelector('.asset-tax-validated').checked})),
    retaPaid:number('fullReta'),withholding:number('fullWithholding'),prepayments:number('fullPrepayments')
  });
  $('irpfActivityBefore').value=String(basis.activityNetBeforeDifficultExpenses);
  $('irpfActivitySource').textContent=isQuick
    ? `Modo rápido · Ingresos ${money(basis.annualIncome)} · Gastos fiscalmente deducibles confirmados ${money(basis.annualDeductibleExpenses)} · RETA ${money(basis.annualRetaPaid)}.`
    : `Modo completo · Ingresos incluidos ${money(basis.annualIncome)} · Gastos deducibles confirmados ${money(basis.annualDeductibleExpenses)} · RETA ${money(basis.annualRetaPaid)} · Gastos no confirmados excluidos ${money(basis.excludedExpenses)} · Ingresos excluidos ${money(basis.excludedIncome)}.`;
  $('irpfWithholding').dataset.activityWithholding=String(basis.annualWithholding);
  $('irpfPrepayments').dataset.activityPrepayments=String(basis.annualPrepayments);
  return basis;
}

function updateReta(activityBasis) {
  const year = Number($('year').value);
  $('retaYearDisplay').value = String(year);
  try {
    const result = calculateReta({
      year,
      taxableNetAnnual: Math.max(0, activityBasis.activityNetBeforeDifficultExpenses),
      retaPaidAnnual: activityBasis.annualRetaPaid,
      activeMonths: Number($('retaMonths').value),
      genericExpenseRate: Number($('retaGenericRate').value),
      provisionalBase: Number($('retaProvisionalBase').value)
    });
    if (result.status === 'pending') {
      ['retaMonthlyNet','retaBracket','retaBaseRange','retaFinalBase','retaRate','retaMonthlyQuota','retaAnnualQuota','retaRegularisation'].forEach(id=>setText(id,'Pendiente'));
      setText('retaNotice',result.reason);
      return;
    }
    setText('retaMonthlyNet',money(result.monthlyNet));
    setText('retaBracket',result.bracketLabel);
    setText('retaBaseRange',`${money(result.baseMin)} – ${money(result.baseMax)}`);
    setText('retaFinalBase',money(result.finalBase));
    setText('retaRate',`${result.totalRate.toLocaleString('es-ES')} %`);
    setText('retaMonthlyQuota',money(result.finalMonthlyQuota));
    setText('retaAnnualQuota',money(result.finalAnnualQuota));
    const delta = result.estimatedRegularisation;
    setText('retaRegularisation',`${delta>0?'+':''}${money(delta)}`);
    setText('retaNotice',`Base elegida: ${money(result.provisionalBase)} · Base ajustada al tramo: ${money(result.finalBase)}. ${delta>0?'Posible importe adicional estimado':delta<0?'Posible exceso a devolver estimado':'La base elegida está dentro de la horquilla del tramo'}.`);
  } catch(error) {
    ['retaMonthlyNet','retaBracket','retaBaseRange','retaFinalBase','retaRate','retaMonthlyQuota','retaAnnualQuota','retaRegularisation'].forEach(id=>setText(id,'—'));
    setText('retaNotice',error.message);
  }
}


function updateIrpf() {
  const year=Number($('year').value);
  setText('irpfYear',String(year));
  const fields=['irpfDifficultOut','irpfStartupOut','irpfGeneralBaseReductionsOut','irpfGeneralBaseOut','irpfStateDeductionsOut','irpfAutonomousDeductionsOut','irpfStateQuota','irpfAutonomousQuota','irpfSavingsQuota','irpfGrossQuota','irpfAdvances','irpfBalance'];
  try {
    const irpfInput={
      year, territory:$('territory').value, region:$('region').value, profile:$('profile').value, activity:$('activity').value, irpfRegime:$('irpfRegime').value,
      activityNetBeforeDifficultExpenses:Number($('irpfActivityBefore').value),
      applyDifficultExpenses:true,
      activityNet:Number($('irpfActivityBefore').value),
      applyStartupReduction:$('irpfApplyStartup').checked, startupManualConfirmation:$('irpfApplyStartup').checked && ['yes','manual'].includes($('irpfStartupManual').value), activityStartDate:updateStartupDateValue(),
      firstPositiveYear:$('irpfFirstPositiveYear').value, previousYearActivity:$('irpfPreviousActivity').value,
      formerEmployerShareOver50:$('irpfFormerEmployer').value==='no'?false:$('irpfFormerEmployer').value==='yes'?true:null, priorActivityReductions:number('irpfPriorActivityReductions'), otherGeneralIncome:number('irpfOtherGeneral'), generalBaseReductions:number('irpfGeneralBaseReductions'), savingsBase:number('irpfSavings'),
      stateMinimum:number('irpfStateMinimum'), autonomousMinimum:number('irpfAutonomousMinimum'),
      withholding:number('irpfWithholding')+Number($('irpfWithholding').dataset.activityWithholding||0), prepayments:number('irpfPrepayments')+Number($('irpfPrepayments').dataset.activityPrepayments||0)
    };
    const estimate=calculateIncrementalIrpf(irpfInput);
    if(estimate.status!=='estimated') {
      fields.forEach(id=>setText(id,'Pendiente')); setText('irpfStartupNotice',estimate.reason); setText('quickStartupStatus', $('irpfApplyStartup').checked ? `Casilla activada, pero no se puede aplicar todavía: ${estimate.reason}` : 'Reducción no activada.'); setText('quickStartupSaving','—'); setText('irpfNotice',estimate.reason); return null;
    }
    const result=estimate.withActivity;
    const startupRequested=$('irpfApplyStartup').checked;
    const startupApplied=result.startupReduction>0;
    let startupTaxSaving=0;
    if(startupApplied) {
      const withoutStartup=calculateIncrementalIrpf({...irpfInput,applyStartupReduction:false});
      if(withoutStartup.status==='estimated') startupTaxSaving=Math.max(0,round(withoutStartup.incrementalIrpf-estimate.incrementalIrpf));
    }
    setText('quickStartupSaving',startupApplied?`${money(startupTaxSaving)} al año (${money(startupTaxSaving/12)} al mes)`:'0,00 € · No aplicada');
    setText('quickStartupStatus',!startupRequested?'Reducción no activada.':startupApplied?`Reducción aplicada: ${money(result.startupReduction)} sobre el rendimiento fiscal. Ahorro estimado de IRPF: ${money(startupTaxSaving)} al año.`:`No se ha podido aplicar: ${result.startupEligibility.reason}`);
    setText('irpfStartupNotice',result.startupEligibility.reason);
    setText('irpfDifficultOut','− '+money(result.difficultExpensesDeduction));
    setText('irpfStartupOut',result.startupReduction>0?'− '+money(result.startupReduction):money(0));
    setText('irpfStartupNotice',result.startupEligibility.reason);
    setText('irpfGeneralBaseReductionsOut','− '+money(result.generalBaseReductions));
    setText('irpfGeneralBaseOut',money(result.generalBase));
    setText('irpfStateQuota',money(result.stateGeneralQuota));
    setText('irpfAutonomousQuota',money(result.autonomousGeneralQuota));
    setText('irpfSavingsQuota',money(result.savingsQuota));
    setText('irpfStateDeductionsOut','− '+money(result.stateDeductionsApplied));
    setText('irpfAutonomousDeductionsOut','− '+money(result.autonomousDeductionsApplied));
    setText('irpfGrossQuota',money(result.grossQuota));
    setText('irpfAdvances','− '+money(result.advances));
    setText('irpfBalance',money(result.provisionalBalance));
    setText('irpfNotice',`Incremento estimado de IRPF atribuible a la actividad: ${money(estimate.incrementalIrpf)} al año (${money(estimate.incrementalIrpf/12)} de media mensual). Tipo efectivo aproximado sobre las bases introducidas: ${result.effectiveRate.toLocaleString('es-ES')} %. ${result.limitations.join(' ')}`);
    return {result,activityTaxImpact:estimate.incrementalIrpf};
  } catch(error) {
    fields.forEach(id=>setText(id,'—')); setText('irpfNotice',error.message); return null;
  }
}

function updateNetSummary(quickResult,fullResult,irpfEstimate,activityBasis) {
  const financial=activeMode==='quick'?quickResult:fullResult;
  const impact=irpfEstimate?.activityTaxImpact;
  const net=calculateNetAvailable({resultAfterReta:financial.resultAfterReta,incrementalIrpf:impact});
  const annualValues={
    Income:financial.annualIncome,
    Expenses:financial.annualExpenses,
    Reta:financial.annualReta
  };
  for (const prefix of ['quick','full']) {
    for (const [key,value] of Object.entries(annualValues)) {
      const deduction=['Expenses','Reta'].includes(key);
      const formatted=deduction?`− ${money(value)}`:money(value);
      const monthlyFormatted=deduction?`− ${money(value/12)}`:money(value/12);
      setText(`${prefix}${key}Out`,formatted);
      setText(`${prefix}${key}MonthlyOut`,monthlyFormatted);
    }
    setText(`${prefix}BeforeTaxAnnual`,money(net.annualBeforeTax));
    setText(`${prefix}BeforeTaxMonthly`,money(net.monthlyBeforeTax));
    setText(`${prefix}IrpfImpact`,impact===null||impact===undefined?'Pendiente':`− ${money(net.incrementalIrpf)}`);
    setText(`${prefix}IrpfMonthlyImpact`,impact===null||impact===undefined?'Pendiente':`− ${money(net.incrementalIrpf/12)}`);
    setText(`${prefix}NetAnnual`,net.status==='estimated'?money(net.annualNet):'Pendiente');
    setText(`${prefix}NetMonthly`,net.status==='estimated'?money(net.monthlyNet):'Pendiente');
    setText(`${prefix}NetAnnualBreakdown`,net.status==='estimated'?money(net.annualNet):'Pendiente');
    setText(`${prefix}NetMonthlyBreakdown`,net.status==='estimated'?money(net.monthlyNet):'Pendiente');
  }
  const difficult = irpfEstimate?.result?.difficultExpensesDeduction;
  const difficultText = difficult === undefined ? 'Pendiente de cálculo fiscal' : `${money(difficult)} al año (${money(difficult/12)} de media mensual)`;
  setText('quickDifficultExpenseOut', difficultText);
  setText('fullDifficultExpenseOut', difficultText);
  const notice = activeMode === 'quick'
    ? ($('quickAllExpensesDeductible').checked
      ? 'Hipótesis del modo rápido: se consideran deducibles todos los gastos introducidos. Si alguno no cumple los requisitos fiscales, el IRPF estimado puede quedarse corto y el neto mostrado resultar demasiado alto. Puedes ajustar el importe deducible en Parámetros.'
      : 'Modo rápido: solo se consideran fiscalmente deducibles los gastos que has indicado como tales. Todos los gastos introducidos siguen reduciendo el dinero disponible, aunque no sean deducibles.')
    : `Modo detallado: ${activityBasis?.unconfirmedExpenses ? money(activityBasis.unconfirmedExpenses) + ' de gastos no confirmados quedan fuera del cálculo fiscal, aunque sí reducen el dinero disponible.' : 'se utilizan los gastos confirmados para la estimación fiscal.'} Comprueba que los importes y justificantes sean correctos.`;
  const taxNote = net.status === 'estimated'
    ? ' El IRPF restado es el incremento estimado atribuible a la actividad, no el IRPF total de tu declaración.'
    : ' No se ha podido estimar el IRPF con los parámetros actuales; por eso no se muestra un neto final después de impuestos.';
  setText('quickNetEstimateNotice', notice + taxNote);
  setText('fullNetEstimateNotice', notice + taxNote);
}
function updateRegionalMinimumDefault() {
  const defaults={catalonia:5550,galicia:5789,andalusia:5790,asturias:6105,cantabria:5550,rioja:5550,murcia:5550,valencia:6105,aragon:5550,'castile-la-mancha':5550,canary:5606,extremadura:5550,balearic:5550,madrid:5956.65,'castile-leon':5550};
  const input=$('irpfAutonomousMinimum');
  const next=defaults[$('region').value] ?? 5550;
  const current=Number(input.value);
  const lastAuto=Number(input.dataset.autoDefault ?? 5790);
  const knownDefaults=Object.values(defaults);
  if (!input.dataset.userEdited && (!Number.isFinite(current) || current===lastAuto || knownDefaults.includes(current))) input.value=String(next);
  input.dataset.autoDefault=String(next);
}
function updateProfile() {
  const territory=$('territory').value;
  const isRegionApplicable=['common','canary'].includes(territory);
  $('regionField').classList.toggle('hidden',!isRegionApplicable);
  const regionSelect=$('region');
  const canaryOption=regionSelect.querySelector('option[value="canary"]');
  if (territory==='canary') { regionSelect.value='canary'; regionSelect.disabled=true; }
  else { regionSelect.disabled=false; if (regionSelect.value==='canary') regionSelect.value='andalusia'; }
  if (canaryOption) canaryOption.hidden=territory!=='canary';
  updateRegionalMinimumDefault();
  const result=validateProfile({profile:$('profile').value,activity:$('activity').value,territory,region:isRegionApplicable?$('region').value:'',irpfRegime:$('irpfRegime').value,vatRegime:$('vatRegime').value});
  const box=$('profileValidation'); box.classList.toggle('invalid',!result.valid); box.innerHTML='';
  const heading=document.createElement('strong'); heading.textContent=result.valid?'Configuración guardada · elegibilidad no verificada':'Revisa la configuración'; box.append(heading);
  const list=document.createElement('ul'); [...result.errors,...result.warnings].forEach(message=>{const item=document.createElement('li');item.textContent=message;list.append(item);});box.append(list);
}
function updateStartupDateValue() {
  const field = $('irpfStartDate');
  const value = (field?.value || '').trim();
  // Native date inputs expose YYYY-MM-DD. Also accept DD/MM/YYYY from older
  // browser saves or pasted values so existing user data remains compatible.
  const isoMatch = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(value);
  if (isoMatch) {
    const [, yearText, monthText, dayText] = isoMatch;
    const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
    if (date.getUTCFullYear() === Number(yearText) && date.getUTCMonth() === Number(monthText) - 1 && date.getUTCDate() === Number(dayText)) return value;
    return '';
  }
  const legacyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!legacyMatch) return '';
  const [, dayText, monthText, yearText] = legacyMatch;
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
  if (date.getUTCFullYear() !== Number(yearText) || date.getUTCMonth() !== Number(monthText) - 1 || date.getUTCDate() !== Number(dayText)) return '';
  return `${yearText}-${monthText}-${dayText}`;
}
function syncStartupControls(source) {
  const quick=$('irpfApplyStartup'), parameter=$('irpfStartupEnabled');
  if (source !== 'quick' && !['yes','manual'].includes($('irpfStartupManual').value)) updateStartupDateValue();
  if(source==='quick') {
    if(quick.checked) {
      // La selección expresa del usuario en Calculadora es una confirmación manual.
      // Los datos de parámetros dejan de intervenir y se limpian para evitar contradicciones.
      $('irpfStartDate').value=''; $('irpfFirstPositiveYear').value='';
      $('irpfPreviousActivity').value='unknown'; $('irpfFormerEmployer').value='unknown';
      $('irpfPriorActivityReductions').value='0';
      $('irpfStartupManual').value='manual';
      parameter.checked=true;
    } else {
      $('irpfStartupManual').value='no';
      parameter.checked=false;
    }
    return;
  }
  if(source==='details') {
    // Una activación manual en Calculadora prevalece sobre cualquier edición posterior
    // de Parámetros. Para volver a la vía comprobada, el usuario desmarca la casilla principal.
    if ($('irpfStartupManual').value === 'manual') return;
    // La vía de Parámetros solo se activa cuando todos los requisitos declarativos
    // están completos y superan las comprobaciones del motor.
    const check=calculateStartupReduction({
      year:Number($('year').value), enabled:true, activityNet:1,
      startDate:updateStartupDateValue(),
      firstPositiveYear:$('irpfFirstPositiveYear').value,
      previousYearActivity:$('irpfPreviousActivity').value,
      formerEmployerShareOver50:$('irpfFormerEmployer').value==='no'?false:$('irpfFormerEmployer').value==='yes'?true:null,
      manualConfirmation:false
    });
    const eligible=check.eligible===true;
    parameter.checked=eligible;
    quick.checked=eligible;
    $('irpfStartupManual').value=eligible?'parameters':'no';
    setText('irpfStartupNotice',check.reason);
    return;
  }
  if(source==='parameter') {
    // El checkbox de Parámetros es informativo/automático; no constituye una
    // tercera vía de activación manual.
    syncStartupControls('details');
  }
}

function update() {
  if (!['yes','manual'].includes($('irpfStartupManual').value)) syncStartupControls('details');
  updateProfile();
  refreshAssetCategories();
  try {
    const quickResult=updateQuick(); const fullResult=updateFull();
    const activityBasis=updateActivityTaxBasis(quickResult,fullResult);
    updateReta(activityBasis);
    const irpfEstimate=updateIrpf();
    updateNetSummary(quickResult,fullResult,irpfEstimate,activityBasis);
  }
  catch(error) {
    for (const id of ['quickNetAnnual','quickNetMonthly','fullNetAnnual','fullNetMonthly','quickBeforeTaxAnnual','fullBeforeTaxAnnual','quickBeforeTaxMonthly','fullBeforeTaxMonthly','quickIrpfImpact','fullIrpfImpact']) { const el=$(id); if(el) el.textContent='—'; }
    setText('irpfNotice',error.message);
    for (const id of ['vatOutput','vatSelfAssessed','vatInputTotal','vatDeductible','vatNonDeductible','vatNet','vatPendingSummary']) { const el=$(id); if(el) el.textContent='Revisa los importes y porcentajes introducidos.'; }
    console.error(error);
  }
  saveCurrentState();
}
document.querySelectorAll('.mode-tab').forEach(button=>button.addEventListener('click',()=>{setMode(button.dataset.mode);update();}));
document.querySelectorAll('.main-tab').forEach(button=>button.addEventListener('click',()=>setTab(button.dataset.tab)));
$('irpfStartupManual').value='no';
$('irpfStartDate').addEventListener('input',()=>{syncStartupControls('details');update();});
$('irpfStartDate').addEventListener('change',()=>{syncStartupControls('details');update();});
$('irpfApplyStartup').addEventListener('change',()=>{syncStartupControls('quick');update();});
$('irpfStartupEnabled').addEventListener('change',()=>{syncStartupControls('parameter');update();});
['irpfFirstPositiveYear','irpfPreviousActivity','irpfFormerEmployer','irpfPriorActivityReductions'].forEach(id=>['input','change'].forEach(eventName=>$(id).addEventListener(eventName,()=>{syncStartupControls('details');update();})));
$('quickAllExpensesDeductible').addEventListener('change',()=>{ $('quickTaxExpenses').disabled=$('quickAllExpensesDeductible').checked; update(); });
$('irpfAutonomousMinimum').addEventListener('input',()=>{ $('irpfAutonomousMinimum').dataset.userEdited='true'; });
document.querySelectorAll('#quickPanel input:not(#irpfApplyStartup),#quickPanel select,#fullPanel input,#fullPanel select,.profile input,.profile select,#retaMonths,#retaGenericRate,#retaProvisionalBase,#quickTaxExpenses,#quickWithholding,#quickAllExpensesDeductible,#irpfOtherGeneral,#irpfSavings,#irpfGeneralBaseReductions,#irpfStateMinimum,#irpfAutonomousMinimum,#irpfWithholding,#irpfPrepayments').forEach(el=>{el.addEventListener('input',update);el.addEventListener('change',update);});
$('addIncome').addEventListener('click',()=>{createIncomeRow();update();}); $('addExpense').addEventListener('click',()=>{createExpenseRow();update();}); $('addAsset').addEventListener('click',()=>{createAssetRow();update();}); $('addVatSale').addEventListener('click',()=>{createVatSaleRow();update();}); $('addVatPurchase').addEventListener('click',()=>{createVatPurchaseRow();update();});
$('year').addEventListener('change',()=>setText('headerYear',$('year').value)); $('headerYear').textContent=$('year').value;
$('territory').addEventListener('change',()=>{ if($('territory').value==='canary') $('region').value='canary'; else if($('territory').value==='common' && $('region').value==='canary') $('region').value='andalusia'; update(); }); $('region').addEventListener('change',()=>{ $('irpfAutonomousMinimum').dataset.userEdited=''; updateRegionalMinimumDefault(); update(); }); $('irpfRegime').addEventListener('change',update); $('year').addEventListener('change',update);
const restored = restoreLocalState(loadLocalState(browserStorage, LOCAL_STATE_KEY));
// No sobrescribir el modo de activación restaurado: hacerlo aquí anulaba la
// confirmación manual guardada y devolvía el motor a la validación por fecha.
if (!restored) {
  $('irpfStartupManual').value = 'no';
} else if ($('irpfApplyStartup').checked) {
  const savedMode = $('irpfStartupManual').value;
  if (!['manual','parameters'].includes(savedMode)) {
    // Compatibilidad con datos guardados por versiones anteriores: una casilla
    // principal marcada representa una elección manual explícita.
    $('irpfStartupManual').value = 'manual';
    $('irpfStartDate').value = '';
    $('irpfFirstPositiveYear').value = '';
    $('irpfPreviousActivity').value = 'unknown';
    $('irpfFormerEmployer').value = 'unknown';
    $('irpfPriorActivityReductions').value = '0';
  }
  $('irpfStartupEnabled').checked = true;
} else {
  $('irpfStartupManual').value = 'no';
  $('irpfStartupEnabled').checked = false;
}
if (!restored) {
  createIncomeRow({category:'services',operation:'national',amount:4000}); createIncomeRow({category:'services',operation:'non-eu',amount:1000});
  createExpenseRow({category:'professional-services',amount:80,status:'pending',proof:'invoice'}); createExpenseRow({category:'software',amount:70,status:'pending',proof:'invoice'}); createExpenseRow({category:'telecom',amount:50,status:'pending',proof:'invoice'}); createExpenseRow({category:'other',amount:100,status:'pending',proof:'unknown'});
  createVatSaleRow({type:'pending',base:0,rate:21}); createVatPurchaseRow({type:'pending',base:0,rate:21,deductionPercent:100});
  setMode('quick');
}
setTab('calculator');$('quickTaxExpenses').disabled=$('quickAllExpensesDeductible').checked;updateRegionalMinimumDefault();update();
$('clearLocalData').addEventListener('click',()=>{
  if (!window.confirm('¿Borrar todos los datos guardados en este navegador? La aplicación volverá a los valores iniciales.')) return;
  clearLocalState(browserStorage, LOCAL_STATE_KEY);
  window.location.reload();
});
