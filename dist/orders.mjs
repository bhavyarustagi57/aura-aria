const rows = [
  [
    101,
    'Priya Sharma',
    '4321',
    'Vitamin C Serum (30ml)',
    699,
    'Prepaid',
    'Out for Delivery',
    'BlueDart BD-982103',
    'by 6 PM today',
    'आज शाम छह बजे तक',
  ],
  [
    102,
    'Rahul Verma',
    '8890',
    'Hydrating Sunscreen SPF 50',
    499,
    'Prepaid',
    'Delivered',
    'Delhivery DL-441029',
    '14 days ago',
    '14 दिन पहले',
    14,
  ],
  [
    103,
    'Ananya Patel',
    '1177',
    'Green Tea Face Wash + Toner',
    850,
    'COD',
    'Processing',
    '',
    '3 hours ago',
    '3 घंटे पहले',
  ],
  [
    104,
    'Karan Mehta',
    '5602',
    'Night Repair Cream',
    1250,
    'Prepaid',
    'Delivered',
    'BlueDart BD-982377',
    '3 days ago',
    '3 दिन पहले',
    3,
  ],
  [
    105,
    'Sneha Iyer',
    '7345',
    'Skincare Gift Box',
    2799,
    'Prepaid',
    'Shipped',
    'Delhivery DL-441506',
    'in 2 days',
    '2 दिन में',
  ],
  [
    106,
    'Imran Khan',
    '2468',
    'Rose Toner (glass bottle)',
    450,
    'COD',
    'Delivered',
    'BlueDart BD-982410',
    'yesterday',
    'कल',
    1,
  ],
]
export function seed() {
  return rows.map(([n, name, pin, item, value, payment, status, tracking, time, hindi, days]) => ({
    id: 'ORD-' + n,
    name,
    pin,
    item,
    value,
    payment,
    status,
    tracking,
    time,
    hindi,
    days,
  }))
}
export function get_order_details(orders, id, pin) {
  const row = orders.find((o) => o.id === id && o.pin === pin)
  if (!row) return null
  const { pin: secret, ...safe } = row
  return safe
}
export function cancel_order(orders, session, id, confirmation) {
  const o = orders.find((row) => row.id === id)
  if (
    !o ||
    session.verified !== id ||
    session.pending !== id ||
    confirmation !== true ||
    o.status !== 'Processing'
  )
    return false
  o.status = 'Cancelled'
  session.pending = null
  return true
}
export function transfer_to_human(order, reason, summary) {
  return { customer: order?.name || 'Unverified', order: order?.id || 'Unverified', reason, summary }
}
