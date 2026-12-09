import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFinancials, sumRows } from '../public/engines/financial.js';
import { calculateVat } from '../public/engines/vat.js';

test('monthly inputs are annualised', () => {
  const result = calculateFinancials({period:'monthly',income:5000,expenses:800,reta:350});
  assert.equal(result.annualIncome,60000);
  assert.equal(result.annualExpenses,9600);
  assert.equal(result.annualReta,4200);
  assert.equal(result.operatingResult,50400);
  assert.equal(result.resultAfterReta,46200);
});
test('annual inputs are not multiplied', () => {
  const result = calculateFinancials({period:'annual',income:60000,expenses:9600,reta:4200});
  assert.equal(result.resultAfterReta,46200);
});
test('retentions are tracked as advances, not deducted from business result', () => {
  const result = calculateFinancials({period:'annual',income:30000,expenses:5000,reta:3000,withholding:4500});
  assert.equal(result.annualWithholding,4500);
  assert.equal(result.resultAfterReta,22000);
});
test('invalid negative values are rejected', () => {
  assert.throws(()=>calculateFinancials({period:'annual',income:-1,expenses:0,reta:0}),RangeError);
});
test('detailed rows aggregate accurately', () => {
  assert.equal(sumRows([{amount:80},{amount:70},{amount:50}]),200);
});
test('VAT arithmetic uses the rate supplied by the user', () => {
  const result = calculateVat({taxableBase:1000,outputRate:21,deductibleInputVat:50});
  assert.deepEqual(result,{outputVat:210,deductibleInputVat:50,netVat:160});
});
test('VAT arithmetic permits a negative settlement balance', () => {
  assert.equal(calculateVat({taxableBase:100,outputRate:10,deductibleInputVat:50}).netVat,-40);
});
test('VAT invalid rates are rejected', () => {
  assert.throws(()=>calculateVat({taxableBase:100,outputRate:-21,deductibleInputVat:0}),RangeError);
});

test('VAT ledger calculates domestic output VAT and deductible input VAT separately', async () => {
  const { calculateVatLedger } = await import('../public/engines/vat.js');
  const result = calculateVatLedger({
    sales: [{type:'domestic',base:1000,rate:21}],
    purchases: [{type:'domestic',base:200,rate:21,deductionPercent:50}]
  });
  assert.equal(result.outputVat,210);
  assert.equal(result.inputVat,42);
  assert.equal(result.deductibleInputVat,21);
  assert.equal(result.nonDeductibleInputVat,21);
  assert.equal(result.netVat,189);
});
test('VAT ledger self-assesses intra-community acquisitions and reverse charge', async () => {
  const { calculateVatLedger } = await import('../public/engines/vat.js');
  const result = calculateVatLedger({purchases:[
    {type:'intra-acquisition',base:100,rate:21,deductionPercent:100},
    {type:'reverse',base:50,rate:21,deductionPercent:50}
  ]});
  assert.equal(result.selfAssessedOutputVat,31.5);
  assert.equal(result.inputVat,31.5);
  assert.equal(result.deductibleInputVat,26.25);
  assert.equal(result.netVat,5.25);
});
test('VAT ledger import VAT is entered as a customs amount', async () => {
  const { calculateVatLedger } = await import('../public/engines/vat.js');
  const result = calculateVatLedger({purchases:[{type:'import-manual',base:100,rate:21,vatAmount:18,deductionPercent:100}]});
  assert.equal(result.inputVat,18);
  assert.equal(result.deductibleInputVat,18);
});
test('VAT pending classifications are excluded from calculated VAT', async () => {
  const { calculateVatLedger } = await import('../public/engines/vat.js');
  const result = calculateVatLedger({sales:[{type:'pending',base:500,rate:21}],purchases:[{type:'pending',base:100,rate:21,deductionPercent:100}]});
  assert.equal(result.outputVat,0);
  assert.equal(result.inputVat,0);
  assert.equal(result.pendingSales,1);
  assert.equal(result.pendingPurchases,1);
});
test('VAT ledger rejects invalid deduction percentages and rates', async () => {
  const { calculateVatLedger } = await import('../public/engines/vat.js');
  assert.throws(()=>calculateVatLedger({purchases:[{type:'domestic',base:10,rate:21,deductionPercent:101}]}),RangeError);
  assert.throws(()=>calculateVatLedger({sales:[{type:'domestic',base:10,rate:101}]}),RangeError);
});

test('net available shows annual and monthly net after incremental IRPF', async () => {
  const { calculateNetAvailable } = await import('../public/engines/financial.js');
  const result=calculateNetAvailable({resultAfterReta:46200,incrementalIrpf:9000});
  assert.equal(result.annualNet,37200);
  assert.equal(result.monthlyNet,3100);
});

test('net available remains pending when IRPF estimate is unavailable', async () => {
  const { calculateNetAvailable } = await import('../public/engines/financial.js');
  const result=calculateNetAvailable({resultAfterReta:12000,incrementalIrpf:null});
  assert.equal(result.status,'pending');
  assert.equal(result.monthlyBeforeTax,1000);
  assert.equal(result.annualNet,null);
});
