import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMobileMoneySmsBatch } from './mobileMoneyParser.ts';

const FIXED_NOW = new Date('2026-12-01T14:00:00');

test('parseMobileMoneySmsBatch parses M-Pesa incoming transfer with balance and reference', () => {
  const sms =
    'Confirmado. Recebeste 1.500,00MT de 841234567 - JOAO SILVA aos 01/12/2026 as 14:30. O teu novo saldo M-Pesa e 3.250,00MT. Ref: CI98XYZ123';
  const parsed = parseMobileMoneySmsBatch(sms, FIXED_NOW);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].provider, 'M-Pesa');
  assert.equal(parsed[0].type, 'income');
  assert.equal(parsed[0].amount, 1500);
  assert.equal(parsed[0].walletBalanceAfter, 3250);
  assert.equal(parsed[0].reference, 'CI98XYZ123');
  assert.equal(parsed[0].date, '2026-12-01');
  assert.equal(parsed[0].time, '14:30');
});

test('parseMobileMoneySmsBatch parses M-Pesa outgoing transfer with fee', () => {
  const sms =
    'Confirmado. Transferiste 500,00MT para 849876543 - CARLOS. Taxa: 10,00MT. O teu novo saldo M-Pesa e 2.740,00MT. Ref: DA12ABC345';
  const parsed = parseMobileMoneySmsBatch(sms, FIXED_NOW);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].provider, 'M-Pesa');
  assert.equal(parsed[0].type, 'expense');
  assert.equal(parsed[0].amount, 500);
  assert.equal(parsed[0].fee, 10);
  assert.equal(parsed[0].walletBalanceAfter, 2740);
  assert.equal(parsed[0].category, 'Transferências');
});

test('parseMobileMoneySmsBatch parses e-Mola data/SMS purchase and batch SMS', () => {
  const sms = `e-Mola: Comprou 50.00 MT de dados para 861234567. Saldo disponivel: 2245.00 MT. ID: EM2412020001

e-Mola: Recebeu 1000.00 MT de 869998877. Saldo disponivel: 3245.00 MT. ID: EM2412020002`;
  const parsed = parseMobileMoneySmsBatch(sms, FIXED_NOW);

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].provider, 'e-Mola');
  assert.equal(parsed[0].type, 'expense');
  assert.equal(parsed[0].category, 'Telecomunicações');
  assert.equal(parsed[0].amount, 50);
  assert.equal(parsed[0].walletBalanceAfter, 2245);

  assert.equal(parsed[1].provider, 'e-Mola');
  assert.equal(parsed[1].type, 'income');
  assert.equal(parsed[1].amount, 1000);
  assert.equal(parsed[1].walletBalanceAfter, 3245);
});

test('parseMobileMoneySmsBatch parses official e-Mola dotted PP transaction ID and Credelec M-Pesa SMS', () => {
  const eMolaOfficial =
    'e-Mola: Transferiu 350.00 MT para 861122334 (MARIA). Taxa: 0 MT. Saldo actual: 1895.00 MT. ID da transacao: PP250514.1919.a07573';
  const mPesaCredelec =
    'Confirmado. Pagaste 300,00MT para EDM Credelec aos 02/12/2026 as 08:15. O teu novo saldo M-Pesa e 1.500,00MT. Ref: CR778899';

  const res1 = parseMobileMoneySmsBatch(eMolaOfficial, FIXED_NOW);
  assert.equal(res1.length, 1);
  assert.equal(res1[0].provider, 'e-Mola');
  assert.equal(res1[0].type, 'expense');
  assert.equal(res1[0].amount, 350);
  assert.equal(res1[0].fee, 0);
  assert.equal(res1[0].walletBalanceAfter, 1895);
  assert.equal(res1[0].reference, 'PP250514.1919.A07573');

  const res2 = parseMobileMoneySmsBatch(mPesaCredelec, FIXED_NOW);
  assert.equal(res2.length, 1);
  assert.equal(res2[0].provider, 'M-Pesa');
  assert.equal(res2[0].category, 'Contas & Energia');
  assert.equal(res2[0].amount, 300);
  assert.equal(res2[0].walletBalanceAfter, 1500);
  assert.equal(res2[0].reference, 'CR778899');
});
