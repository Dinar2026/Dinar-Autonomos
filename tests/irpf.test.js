import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateIrpf, calculateIncrementalIrpf, calculateStartupReduction, progressiveTax, irpfTables } from '../public/engines/irpf/core.js';

test('progressive tax applies marginal brackets, not one flat rate', () => {
  assert.equal(progressiveTax(20200, [
    {upTo:12450,rate:9.5},{upTo:20200,rate:12},{upTo:Infinity,rate:15}
  ]), 2112.75);
});

test('2026 Andalusia estimate separates state and autonomous general quotas', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:30000,otherGeneralIncome:0,savingsBase:0,stateMinimum:5550,autonomousMinimum:5790});
  assert.equal(result.status,'partial-estimate');
  assert.equal(result.stateGeneralQuota, 3055.5);
  assert.equal(result.autonomousGeneralQuota, 2991.95);
  assert.equal(result.savingsQuota,0);
});

test('2026 savings tax is split state and autonomous with each minimum remainder', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:0,savingsBase:10000,stateMinimum:5550,autonomousMinimum:5790});
  assert.equal(result.stateSavingsQuota,462.75);
  assert.equal(result.autonomousSavingsQuota,439.95);
  assert.equal(result.savingsQuota,902.7);
});

test('2026 simplified direct estimate applies 10 percent difficult expenses capped at 3000 euros', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-simplified',activityNetBeforeDifficultExpenses:50000,applyDifficultExpenses:true});
  assert.equal(result.difficultExpensesDeduction,3000);
  assert.equal(result.activityNet,47000);
});


test('2026 simplified difficult-expense allowance is automatic and cannot be accidentally disabled in the UI', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-simplified',activityNetBeforeDifficultExpenses:10000,applyDifficultExpenses:false});
  assert.equal(result.difficultExpensesDeduction,1000);
});

test('normal direct assessment does not apply simplified difficult-expense allowance', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNetBeforeDifficultExpenses:50000,activityNet:50000,applyDifficultExpenses:true});
  assert.equal(result.difficultExpensesDeduction,0);
  assert.equal(result.activityNet,50000);
});

test('unsupported years and territories return pending rather than inventing tax', () => {
  assert.equal(calculateIrpf({year:2027}).status,'pending');
  assert.equal(calculateIrpf({year:2026,territory:'foral'}).status,'pending');
});

test('all 15 common-regime autonomous communities have 2026 general scales', () => {
  const regions=['catalonia','galicia','andalusia','asturias','cantabria','rioja','murcia','valencia','aragon','castile-la-mancha','canary','extremadura','balearic','madrid','castile-leon'];
  assert.equal(Object.keys(irpfTables[2026].generalAutonomous).length,15);
  for (const region of regions) {
    const result=calculateIrpf({year:2026,territory:region==='canary'?'canary':'common',region,irpfRegime:'direct-normal',activityNet:30000});
    assert.equal(result.status,'partial-estimate',`Falta escala 2026 de ${region}`);
    assert.ok(result.autonomousGeneralQuota>=0);
  }
});

test('2026 Valencia and Extremadura use scales updated by later official laws', () => {
  assert.deepEqual(irpfTables[2026].generalAutonomous.valencia.map(x=>[x.upTo,x.rate]),[[12000,8.8],[22000,11.7],[32000,14.6],[42000,17],[52000,19.4],[62000,21.9],[72000,24.4],[100000,26.1],[150000,27.35],[200000,28.35],[Infinity,29.35]]);
  assert.deepEqual(irpfTables[2026].generalAutonomous.extremadura.map(x=>[x.upTo,x.rate]),[[12450,7.75],[20200,9.75],[24200,16],[35200,17.5],[60000,21],[80200,23.5],[99200,24],[120200,24.5],[Infinity,25]]);
});

test('regional taxpayer minimum defaults are available for all 15 communities', () => {
  assert.equal(Object.keys(irpfTables[2026].minimumAutonomousDefault).length,15);
  assert.equal(irpfTables[2026].minimumAutonomousDefault.valencia,6105);
  assert.equal(irpfTables[2026].minimumAutonomousDefault.asturias,6105);
  assert.equal(irpfTables[2026].minimumAutonomousDefault.canary,5606);
  assert.equal(irpfTables[2026].minimumAutonomousDefault.madrid,5956.65);
});

test('Canary Islands territory uses its autonomous IRPF scale while other special territories stay pending', () => {
  assert.equal(calculateIrpf({year:2026,territory:'canary',region:'canary',irpfRegime:'direct-normal',activityNet:20000}).status,'partial-estimate');
  assert.equal(calculateIrpf({year:2026,territory:'foral',region:'',irpfRegime:'direct-normal'}).status,'pending');
});

test('incremental IRPF compares tax with and without activity, retaining other taxable income', () => {
  const input={year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNetBeforeDifficultExpenses:20000,activityNet:20000,otherGeneralIncome:25000,savingsBase:3000,stateMinimum:5550,autonomousMinimum:5790,withholding:4000,prepayments:1000};
  const result=calculateIncrementalIrpf(input);
  assert.equal(result.status,'estimated');
  assert.equal(result.incrementalIrpf,Math.round((result.withActivity.grossQuota-result.withoutActivity.grossQuota)*100)/100);
  const noAdvances=calculateIncrementalIrpf({...input,withholding:0,prepayments:0});
  assert.equal(result.incrementalIrpf,noAdvances.incrementalIrpf);
  assert.ok(result.incrementalIrpf>0);
});

test('withholding and prepayments reduce only the provisional balance', () => {
  const base = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:30000});
  const paid = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:30000,withholding:1000,prepayments:500});
  assert.equal(paid.grossQuota,base.grossQuota);
  assert.equal(paid.provisionalBalance,base.provisionalBalance-1500);
});

test('negative or invalid tax inputs are rejected', () => {
  assert.throws(()=>calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:10000,withholding:-1}),RangeError);
});

test('objective assessment is pending because its module calculation is not implemented', () => {
  assert.equal(calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'objective'}).status,'pending');
});

test('non-individual profiles and special activities remain pending', () => {
  assert.equal(calculateIrpf({year:2026,territory:'common',region:'andalusia',profile:'societario',irpfRegime:'direct-normal'}).status,'pending');
  assert.equal(calculateIrpf({year:2026,territory:'common',region:'andalusia',profile:'individual',activity:'agricultural',irpfRegime:'direct-normal'}).status,'pending');
});


test('startup reduction applies 20% in first positive year and caps the base at 100,000 euros', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:120000,applyStartupReduction:true,activityStartDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(result.startupReduction,20000);
  assert.equal(result.activityNet,100000);
});

test('manual startup confirmation applies the 20 percent reduction without parameter dates', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:50000,applyStartupReduction:true,startupManualConfirmation:true});
  assert.equal(result.startupReduction,10000);
  assert.equal(result.activityNet,40000);
  assert.match(result.startupEligibility.reason,/confirmación manual/);
});


test('manual startup checkbox path changes incremental IRPF without any parameter data', () => {
  const base={year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNetBeforeDifficultExpenses:50000,activityNet:50000,otherGeneralIncome:0,savingsBase:0,stateMinimum:5550,autonomousMinimum:5790};
  const manual=calculateIncrementalIrpf({...base,applyStartupReduction:true,startupManualConfirmation:true});
  const regular=calculateIncrementalIrpf({...base,applyStartupReduction:false,startupManualConfirmation:false});
  assert.equal(manual.status,'estimated');
  assert.equal(manual.withActivity.startupReduction,10000);
  assert.ok(manual.incrementalIrpf < regular.incrementalIrpf);
  assert.equal(manual.withActivity.startupEligibility.manualConfirmation,true);
});

test('startup reduction also applies in the year after the first positive year', () => {
  const result = calculateStartupReduction({year:2027,enabled:true,activityNet:50000,startDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(result.eligible,true);
  assert.equal(result.amount,10000);
});

test('startup reduction is not applied when former employer income exceeds 50 percent', () => {
  const result = calculateStartupReduction({year:2026,enabled:true,activityNet:50000,startDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:true});
  assert.equal(result.amount,0);
  assert.match(result.reason,/50%/);
});

test('startup reduction requires prior-year activity test and first positive year', () => {
  const incomplete = calculateStartupReduction({year:2026,enabled:true,activityNet:50000,startDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'unknown',formerEmployerShareOver50:false});
  assert.equal(incomplete.amount,0);
  const wrongYear = calculateStartupReduction({year:2027,enabled:true,activityNet:50000,startDate:'2025-03-01',firstPositiveYear:2025,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(wrongYear.amount,0);
});

test('prior activity reductions are applied before startup reduction', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:50000,priorActivityReductions:5000,applyStartupReduction:true,activityStartDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(result.startupReduction,9000);
  assert.equal(result.activityNet,36000);
});


test('manual state and autonomous deductions reduce quota, not activity income', () => {
  const base = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:30000});
  const reduced = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:30000,manualDeductions:[{scope:'state',amount:200},{scope:'autonomous',amount:300}]});
  assert.equal(reduced.activityNet,base.activityNet);
  assert.equal(reduced.stateDeductionsApplied,200);
  assert.equal(reduced.autonomousDeductionsApplied,300);
  assert.equal(reduced.grossQuota,base.grossQuota-500);
});

test('manual deductions cannot exceed the available quota for each administration', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:1000,manualDeductions:[{scope:'state',amount:5000},{scope:'autonomous',amount:5000}]});
  assert.equal(result.grossQuota,0);
  assert.equal(result.stateDeductionsApplied,result.stateGeneralQuota);
  assert.equal(result.autonomousDeductionsApplied,result.autonomousGeneralQuota);
});

test('negative activity result returns pending instead of treating the loss as zero', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNetBeforeDifficultExpenses:-5000,activityNet:-5000,otherGeneralIncome:30000});
  assert.equal(result.status,'pending');
  assert.match(result.reason,/rendimiento de actividad es negativo/);
});

test('startup reduction is calculated after the 2026 simplified difficult-expense allowance', () => {
  const result = calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-simplified',activityNetBeforeDifficultExpenses:50000,applyDifficultExpenses:true,applyStartupReduction:true,activityStartDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(result.difficultExpensesDeduction,3000);
  assert.equal(result.activityNetBeforeStartup,47000);
  assert.equal(result.startupReduction,9400);
  assert.equal(result.activityNet,37600);
});



test('other general-base reductions reduce the general base but not the savings base', () => {
  const result=calculateIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:30000,otherGeneralIncome:20000,generalBaseReductions:5000,savingsBase:3000});
  assert.equal(result.generalBaseBeforeReductions,50000);
  assert.equal(result.generalBase,45000);
  assert.equal(result.generalBaseReductions,5000);
  assert.equal(result.savingsBase,3000);
});

test('incremental IRPF keeps other general-base reductions unchanged with and without activity', () => {
  const result=calculateIncrementalIrpf({year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNet:20000,activityNetBeforeDifficultExpenses:20000,otherGeneralIncome:25000,generalBaseReductions:4000});
  assert.equal(result.status,'estimated');
  assert.equal(result.withActivity.generalBaseReductions,4000);
  assert.equal(result.withoutActivity.generalBaseReductions,4000);
  assert.ok(result.incrementalIrpf>0);
});

test('startup reduction lowers incremental IRPF and therefore increases available net by the tax saved', () => {
  const input={year:2026,territory:'common',region:'andalusia',irpfRegime:'direct-normal',activityNetBeforeDifficultExpenses:50000,activityNet:50000,applyStartupReduction:true,activityStartDate:'2025-03-01',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false,otherGeneralIncome:0,savingsBase:0,stateMinimum:5550,autonomousMinimum:5790};
  const withStartup=calculateIncrementalIrpf(input);
  const withoutStartup=calculateIncrementalIrpf({...input,applyStartupReduction:false});
  assert.equal(withStartup.status,'estimated');
  assert.ok(withStartup.withActivity.startupReduction===10000);
  assert.ok(withoutStartup.incrementalIrpf>withStartup.incrementalIrpf);
});


test('startup reduction accepts month-year start date without a day', () => {
  const result = calculateStartupReduction({year:2026,enabled:true,activityNet:50000,startDate:'2025-05',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(result.eligible,true);
  assert.equal(result.amount,10000);
});

test('startup reduction rejects invalid month-year dates', () => {
  const result = calculateStartupReduction({year:2026,enabled:true,activityNet:50000,startDate:'2025-13',firstPositiveYear:2026,previousYearActivity:'no',formerEmployerShareOver50:false});
  assert.equal(result.eligible,false);
  assert.equal(result.amount,0);
});


test('manual startup checkbox applies reduction without any parameter date or eligibility fields', () => {
  const input={year:2026,territory:'common',region:'andalusia',profile:'individual',activity:'professional',irpfRegime:'direct-normal',activityNetBeforeDifficultExpenses:50000,activityNet:50000,applyStartupReduction:true,startupManualConfirmation:true,activityStartDate:'',firstPositiveYear:'',previousYearActivity:'unknown',formerEmployerShareOver50:null};
  const active=calculateIncrementalIrpf(input);
  const inactive=calculateIncrementalIrpf({...input,applyStartupReduction:false,startupManualConfirmation:false});
  assert.equal(active.status,'estimated');
  assert.equal(active.withActivity.startupReduction,10000);
  assert.ok(active.incrementalIrpf < inactive.incrementalIrpf);
  assert.equal(inactive.withActivity.startupReduction,0);
});
