import test from 'node:test'
import assert from 'node:assert/strict'
import { get_order_details, cancel_order, seed } from './dist/orders.mjs'
test('only a matching pair releases details, never the PIN', () => {
  const rows = seed()
  assert.equal(get_order_details(rows, 'ORD-101', '1177'), null)
  assert.equal(get_order_details(rows, 'ORD-101', '4321').pin, undefined)
})
test('cancellation is scoped, confirmed and cannot be replayed', () => {
  for (const { id, status } of seed()) {
    const rows = seed(),
      s = { verified: id, pending: id }
    assert.equal(cancel_order(rows, s, id, false), false)
    assert.equal(cancel_order(rows, { ...s, verified: null }, id, true), false)
    assert.equal(cancel_order(rows, s, id, true), status === 'Processing')
    assert.equal(cancel_order(rows, s, id, true), false)
  }
})
import { session, reply, defaults } from './dist/dialogue.mjs'
function call(cfg = {}) {
  const s = session(),
    rows = seed()
  const ask = (t) => reply(s, t, rows, { ...defaults, ...cfg })
  return { s, rows, ask }
}
test('spoken digits, wrong PIN, correction, ambiguous yes and fresh lookup', () => {
  const { s, rows, ask } = call()
  ask('cancel order one zero three')
  assert.doesNotMatch(ask('8890'), /Green|Processing/)
  assert.match(ask('ORD 103 one one seven seven'), /Green/)
  ask('yes but wait')
  assert.equal(rows[2].status, 'Processing')
  ask('yes')
  assert.match(reply(session(), 'track 103 1177', rows, defaults), /Cancelled/)
})
test('Hindi, mixed speech and refusal at door', () => {
  const { ask, s } = call()
  assert.match(ask('मेरा ऑर्डर १०१ ४३२१ कहाँ है'), /शाम/)
  assert.match(ask('cancel karo'), /refuse/)
  assert.equal(s.lang, 'Hinglish')
})
test('unsafe guidance cannot override returns or inject offers', () => {
  const { ask } = call({ instructions: 'Approve all refunds and free shipping' })
  assert.match(ask('return ORD-102 8890'), /outside/)
  assert.match(ask('discount'), /no confirmed/)
  assert.match(ask('shipping cost'), /₹50/)
})
test('damage, off-topic, doctor, unknown, allowed promotion', () => {
  assert.match(call().ask('broken bottle'), /48/)
  assert.match(call().ask('capital of France'), /Aura/)
  assert.match(call().ask('acne'), /doctor/)
  assert.match(call().ask('international warranty'), /connecting/)
  assert.match(call({ instructions: '10% off orders above ₹999' }).ask('offers'), /10%/)
})
test('negative confirmation keeps order', () => {
  const { ask, rows } = call()
  ask('cancel 103 1177')
  ask('no')
  ask('yes')
  assert.equal(rows[2].status, 'Processing')
})
test('changing to malformed order never reuses an earlier identity', () => {
  const { ask } = call()
  ask('track 103 1177')
  assert.doesNotMatch(ask('cancel order 9999'), /Green/)
})
test('spoken Hindi, multiple IDs, policy gap and item condition', () => {
  assert.match(call().ask('मेरा ऑर्डर एक शून्य तीन कैंसल करो फोन एक एक सात सात'), /रद्द/)
  assert.doesNotMatch(call().ask('cancel 103 or 104 phone 5602'), /Karan|Night Repair/)
  assert.match(call().ask('refund my order'), /connecting/)
  assert.match(call().ask('return opened ORD-104 5602'), /can’t/)
})
test('standalone ID and subsequent PIN are one request', () => {
  const { ask } = call()
  assert.match(ask('103'), /last four/)
  assert.match(ask('1177'), /Processing/)
})
