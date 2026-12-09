import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAssetAmortization, getAmortizationCategories } from '../public/engines/amortization.js';

test('simplified direct assessment exposes the official simplified amortisation groups', () => {
  const categories=getAmortizationCategories('direct-simplified');
  assert.equal(categories.length,10);
  assert.equal(categories.find(x=>x.id==='computers-software').maxRate,26);
  assert.equal(categories.find(x=>x.id==='computers-software').maxYears,10);
});

test('full-year computer amortisation uses the selected legal maximum and business use', () => {
  const result=calculateAssetAmortization({year:2026,regime:'direct-simplified',category:'computers-software',cost:2000,residualValue:0,businessUse:75,rate:26,accumulated:0,acquiredDate:'2026-01-01',availableDate:'2026-01-01'});
  assert.equal(result.status,'calculated');
  assert.equal(result.annualAmount,390);
  assert.equal(result.rateMax,26);
});

test('first-year depreciation is prorated from the date available for use', () => {
  const result=calculateAssetAmortization({year:2026,regime:'direct-simplified',category:'computers-software',cost:1000,residualValue:0,businessUse:100,rate:26,accumulated:0,acquiredDate:'2026-07-01',availableDate:'2026-07-01'});
  assert.equal(result.annualAmount,131.07);
});

test('coefficient cannot exceed maximum or fall below the minimum derived from maximum period', () => {
  assert.throws(()=>calculateAssetAmortization({year:2026,regime:'direct-simplified',category:'computers-software',cost:1000,businessUse:100,rate:30,acquiredDate:'2026-01-01',availableDate:'2026-01-01'}),/coeficiente debe estar/);
  assert.throws(()=>calculateAssetAmortization({year:2026,regime:'direct-simplified',category:'computers-software',cost:1000,businessUse:100,rate:5,acquiredDate:'2026-01-01',availableDate:'2026-01-01'}),/coeficiente debe estar/);
});

test('amortisation stops at the remaining depreciable base', () => {
  const result=calculateAssetAmortization({year:2026,regime:'direct-simplified',category:'computers-software',cost:1000,residualValue:100,businessUse:100,rate:26,accumulated:850,acquiredDate:'2026-01-01',availableDate:'2026-01-01'});
  assert.equal(result.annualAmount,50);
});

test('used assets and special incentives remain pending', () => {
  const base={year:2026,regime:'direct-simplified',category:'computers-software',cost:1000,businessUse:100,availableDate:'2026-01-01'};
  assert.equal(calculateAssetAmortization({...base,usedAsset:true}).status,'pending');
  assert.equal(calculateAssetAmortization({...base,specialIncentive:true}).status,'pending');
});

test('unsupported tax regime returns pending', () => {
  assert.equal(calculateAssetAmortization({year:2026,regime:'objective'}).status,'pending');
});

test('minimum coefficient is rounded upward to a selectable cent', () => {
  const result=calculateAssetAmortization({year:2026,regime:'direct-simplified',category:'buildings',cost:68000,businessUse:100,rate:1.48,acquiredDate:'2026-01-01',availableDate:'2026-01-01'});
  assert.equal(result.status,'calculated');
  assert.equal(result.rateMin,1.48);
});

test('normal direct assessment uses the normal table and 2027 does not reuse 2026 values', () => {
  const normal=getAmortizationCategories('direct-normal',2026);
  assert.equal(normal.find(x=>x.id==='software').maxRate,33);
  assert.equal(getAmortizationCategories('direct-simplified',2027).length,0);
});
