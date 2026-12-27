import { defaults, session, reply, phrase, guidance } from './dialogue.mjs'
import { seed } from './orders.mjs'
import { audio } from './speech.mjs'
const $ = (id) => document.getElementById(id)
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const time = (t) => new Date(t).toLocaleTimeString('en-GB')
const json = (o) => '<pre>' + esc(JSON.stringify(o, null, 2)) + '</pre>'
const icons = {
  phone: 'M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 2-2 2C10 21 3 14 3 5q0-2 2-2Z',
  hang: 'M2 15v-3Q12 3 22 12v3l-5 1-1-4h-8l-1 4Z',
  send: 'M3 3l18 9-18 9 3-9ZM6 12h15',
  chat: 'M21 11a9 9 0 0 1-13 8l-5 2 1-6a9 9 0 1 1 17-4M8 10h8M8 14h5',
  sliders: 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4h4v4H8zM14 10h4v4h-4zM7 16h4v4H7z',
  box: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
  sound: 'M3 10v4M7 6v12M12 2v20M17 6v12M21 10v4',
}
const icon = (k) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
  icons[k] +
  '"/></svg>'
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
$('wave').innerHTML = [10, 22, 33, 20, 46, 60, 34, 48, 24, 36, 19, 10]
  .map((n, i) => '<i style="height:' + n + 'px;animation-delay:-' + i * 0.17 + 's"></i>')
  .join('')
function error(text) {
  $('error').hidden = !text
  $('error').textContent = text
}
function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem('aria.' + k)) ?? d
  } catch {
    return d
  }
}
function save(k, v) {
  try {
    localStorage.setItem('aria.' + k, JSON.stringify(v))
  } catch {
    error('Storage full or unavailable. Changes may not persist.')
  }
}
let cfg = read('settings', { ...defaults }),
  orders = read('orders', seed()),
  calls = read('history', [])
let live = false,
  s = session(),
  lines = [],
  startTime,
  tick,
  idle,
  checked = false,
  closing = false,
  mic = false,
  thinking
function modal(title, html) {
  $('title').textContent = title
  $('body').innerHTML = html
  document.querySelector('dialog').showModal()
}
$('close').onclick = () => document.querySelector('dialog').close()
function change(key, value) {
  cfg[key] = value
  save('settings', cfg)
  if (key === 'language' && live) sound.change()
  if (key === 'instructions') hint()
  else if (key === 'speed') $('rate').textContent = value.toFixed(1) + '×'
  else controls()
}
function hint() {
  const g = guidance(cfg.instructions)
  $('hint').textContent =
    [g.offer ? 'Offer enabled' : '', g.thanks ? 'Thank caller' : '', g.name ? 'Use first name' : '']
      .filter(Boolean)
      .join(' · ') ||
    (cfg.instructions
      ? 'Unsupported instruction ignored. Policies stay locked.'
      : 'Supports % off above ₹X, first name and thank you.')
}
function controls() {
  const group = (key, title, choices) =>
    '<div class="label">' +
    title +
    '</div><div class="options">' +
    choices
      .map(
        (v) =>
          '<button data-key="' + key + '" aria-pressed="' + (v === cfg[key]) + '">' + v + '</button>',
      )
      .join('') +
    '</div>'
  $('controls').innerHTML =
    '<div class="label">Voice</div><div class="voices">' +
    ['Mira', 'Tara']
      .map(
        (v) =>
          '<div class="voice ' +
          (v === cfg.voice ? 'chosen' : '') +
          '"><button data-key="voice"><i></i>' +
          v +
          '</button><button data-preview="' +
          v +
          '" aria-label="Preview ' +
          v +
          '">▷</button></div>',
      )
      .join('') +
    '</div>' +
    '<div class="label">Speaking speed <span id="rate">' +
    cfg.speed.toFixed(1) +
    '×</span></div><input type="range" aria-label="Speaking speed" min=".7" max="1.3" step=".1" value="' +
    cfg.speed +
    '"><div class="row meta"><span>0.7×</span><span>1.3×</span></div>' +
    group('tone', 'Tone', ['Friendly', 'Formal', 'Empathetic']) +
    group('language', 'Language', ['Auto', 'English', 'Hindi', 'Hinglish']) +
    group('reply_length', 'Reply length', ['Short', 'Detailed'])
  $('instructions').value = cfg.instructions
  hint()
}
$('controls').oninput = (e) => change('speed', +e.target.value)
$('instructions').oninput = (e) => change('instructions', e.target.value)
$('controls').onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.key) change(b.dataset.key, b.textContent)
  if (b.dataset.preview) {
    if (live && closing) return
    const l = lang()
    speak(
      phrase(
        l,
        'Hi, I’m Aria. How can I help you today?',
        'नमस्ते, मैं आरिया हूँ। मैं कैसे मदद करूँ?',
        'Hi, मैं Aria हूँ। कैसे help करूँ?',
      ),
      null,
      { ...cfg, voice: b.dataset.preview },
    )
  }
}
$('reset').onclick = () => {
  cfg = { ...defaults }
  change('language', 'Auto')
}
controls()
function lang() {
  return cfg.language === 'Auto' ? s.lang : cfg.language
}
function state(label) {
  $('status').textContent = label
  $('wave').classList.toggle('talking', label === 'Speaking')
}
function lineHtml(m) {
  return (
    '<div class="line ' +
    (m.who === 'You' ? 'user' : '') +
    '"><strong>' +
    m.who +
    '</strong><span class="meta">' +
    time(m.at) +
    (m.ms != null ? ' · ' + m.ms + ' ms to audio' : '') +
    (m.interrupted ? ' · interrupted' : '') +
    '</span><div>' +
    esc(m.text) +
    '</div></div>'
  )
}
function render() {
  $('log').innerHTML =
    lines.map(lineHtml).join('') ||
    '<div class="empty">' + icon('sound') + 'Your conversation will appear here</div>'
  $('log').scrollTop = $('log').scrollHeight
  $('toolBtn').textContent = 'Tools (' + s.tools.length + ')'
}
render()
function add(who, text) {
  const m = { who, text, at: Date.now() }
  lines.push(m)
  render()
  return m
}
function wait() {
  if (!live) {
    state('Ready')
    return
  }
  if (closing) return finish()
  state(mic ? 'Listening' : 'Text mode')
  clearTimeout(idle)
  idle = setTimeout(() => {
    closing = checked
    const text = checked
      ? phrase(
          lang(),
          'I’ll end the call here. Thanks for calling Aura.',
          'अब मैं कॉल समाप्त करती हूँ। धन्यवाद।',
          'मैं call end कर रही हूँ। Thanks!',
        )
      : phrase(lang(), 'Are you still there?', 'क्या आप सुन रहे हैं?', 'आप अभी भी line पर हैं?')
    checked = true
    speak(text, add('Aria', text))
  }, 15000)
}
const sound = audio({
  lang,
  send,
  ready() {
    mic = true
    if ($('status').textContent === 'Text mode') wait()
  },
  error(message) {
    error(
      [$('error').textContent, message]
        .filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(' '),
    )
    if (!message.includes('playback') && !message.includes('output')) {
      mic = false
      if (live && $('status').textContent === 'Listening') wait()
    }
  },
  interrupt() {
    if (lines.at(-1)?.who === 'Aria') lines.at(-1).interrupted = true
    render()
    wait()
  },
  partial(text) {
    clearTimeout(idle)
    $('partial').textContent = text
    idle = setTimeout(wait, 5000)
  },
})
function speak(text, m, settings = cfg, from) {
  clearTimeout(idle)
  state('Thinking')
  sound.speak(
    text,
    settings,
    lang(),
    () => {
      state('Speaking')
      if (m && from != null) {
        m.ms = Math.round(performance.now() - from)
        render()
      }
    },
    wait,
  )
}
function begin(voice) {
  sound.stop()
  live = true
  closing = checked = mic = false
  s = session()
  lines = []
  startTime = Date.now()
  $('start').disabled = true
  $('end').disabled = false
  $('result').hidden = true
  $('timer').textContent = '00:00'
  error('')
  tick = setInterval(() => {
    const n = Math.floor((Date.now() - startTime) / 1000)
    $('timer').textContent = [Math.floor(n / 60), n % 60]
      .map((x) => String(x).padStart(2, '0'))
      .join(':')
  }, 1000)
  if (voice) {
    sound.start()
    const text = phrase(
      lang(),
      'Hi, I’m Aria from Aura Skincare. How can I help?',
      'नमस्ते, मैं आरिया हूँ। आपकी क्या मदद करूँ?',
      'Hi, मैं Aura Skincare से Aria हूँ। कैसे help करूँ?',
    )
    speak(text, add('Aria', text))
  }
}
function send(text, from = performance.now()) {
  if (!text.trim() || (s.handoff && live)) return
  if (!live) begin(false)
  if ($('status').textContent === 'Speaking') soundInterrupt()
  clearTimeout(idle)
  clearTimeout(thinking)
  checked = closing = false
  $('partial').textContent = ''
  add('You', text)
  state('Thinking')
  orders = read('orders', orders)
  const previousLang = lang()
  const answer = reply(s, text, orders, cfg)
  if (live && mic && previousLang !== lang()) sound.change()
  if (s.tools.at(-1)?.name === 'cancel_order') save('orders', orders)
  const message = add('Aria', answer)
  message.settings = { ...cfg }
  if (s.done) closing = true
  if (s.handoff) {
    closing = true
    $('result').hidden = false
    $('result').innerHTML = handoffHtml(s.handoff)
  }
  thinking = setTimeout(() => speak(answer, message, cfg, from), 30)
}
function soundInterrupt() {
  sound.stopVoice()
  if (lines.at(-1)?.who === 'Aria') lines.at(-1).interrupted = true
}
function handoffHtml(h) {
  return '<h3>Human handoff · simulated</h3>' + json(h)
}
function finish() {
  if (!live) return
  live = false
  clearInterval(tick)
  clearTimeout(idle)
  clearTimeout(thinking)
  sound.stop()
  $('partial').textContent = ''
  state('Ready')
  $('start').disabled = false
  $('end').disabled = true
  const seq = read('sequence', 0) + 1
  save('sequence', seq)
  const record = {
    call_id: 'CALL-' + String(seq).padStart(4, '0'),
    customer_intent: s.intent,
    order_id: s.verified,
    customer_verified: !!s.verified,
    resolution_status: s.status,
    tools_used: s.tools.map((t) => t.name),
    handed_off_to_human: !!s.handoff,
    language: lang(),
    customer_sentiment: s.sentiment,
    voice_settings: { ...cfg },
    call_summary: s.summary,
  }
  const c = {
    record,
    lines,
    tools: s.tools,
    handoff: s.handoff,
    startTime,
    duration: Math.round((Date.now() - startTime) / 1000),
  }
  calls = [c, ...read('history', calls)].slice(0, 100)
  save('history', calls)
  $('result').hidden = false
  $('result').innerHTML = detail(c, false)
  $('result').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  historyView()
}
$('start').onclick = () => begin(true)
$('end').onclick = finish
$('form').onsubmit = (e) => {
  e.preventDefault()
  send($('msg').value)
  $('msg').value = ''
}
$('toolBtn').onclick = () => modal('Tool activity', toolHtml(s.tools))
function toolHtml(tools) {
  return (
    tools
      .map((t) => '<div class="line">' + time(t.at) + ' · ' + t.name + ' · ' + esc(t.result) + '</div>')
      .join('') || '<p>No tools used.</p>'
  )
}
$('samples').onclick = () => {
  orders = read('orders', orders)
  modal(
    'Test orders',
    '<p>Try “Where is order 101?” Then say “four three two one”.</p>' +
      orders
        .map(
          (o) =>
            '<button class="entry" data-id="' +
            o.id +
            '"><span>' +
            o.id +
            ' · ' +
            o.name +
            '<br><span class="meta">' +
            o.item +
            ' · ₹' +
            o.value +
            ' ' +
            o.payment +
            '</span></span><span>' +
            o.status +
            '<br>Phone · ' +
            o.pin +
            '</span></button>',
        )
        .join('') +
      '<p class="hint">Select a row to fill a test message.</p><button class="solid" id="restore" ' +
      (live ? 'disabled' : '') +
      '>Reset demo data</button>' +
      (live ? ' End call to reset.' : ''),
  )
  $('restore').onclick = () => {
    orders = seed()
    save('orders', orders)
    $('samples').click()
  }
  document.querySelectorAll('[data-id]').forEach(
    (b) =>
      (b.onclick = () => {
        const o = orders.find((x) => x.id === b.dataset.id)
        $('msg').value = 'Track ' + o.id + ' ' + o.pin
        $('close').click()
        $('msg').focus()
      }),
  )
}
function detail(c, full = true) {
  return (
    (c.handoff ? handoffHtml(c.handoff) : '') +
    '<h3>' +
    c.record.call_id +
    ' · ' +
    c.record.resolution_status +
    '</h3><p>' +
    esc(c.record.call_summary) +
    '</p>' +
    toolHtml(c.tools) +
    '<details open><summary>Structured record</summary>' +
    json(c.record) +
    '</details>' +
    (full ? '<h3>Transcript</h3>' + c.lines.map(lineHtml).join('') : '')
  )
}
function historyView() {
  const follow = calls.filter((c) => c.record.resolution_status !== 'RESOLVED')
  const list = (arr) =>
    arr
      .map(
        (c) =>
          '<button class="entry" data-index="' +
          calls.indexOf(c) +
          '"><span>' +
          c.record.call_id +
          ' · ' +
          c.record.customer_intent +
          '<br><span class="meta">' +
          new Date(c.startTime).toLocaleString() +
          ' · ' +
          c.duration +
          's</span></span>' +
          c.record.resolution_status +
          ' ↗</button>',
      )
      .join('') || '<p>No calls to show.</p>'
  $('calls').innerHTML = '<div class="card">' + list(calls) + '</div>'
  const counts = {}
  for (const { record: r } of calls) counts[r.customer_intent] = (counts[r.customer_intent] || 0) + 1
  const rate = calls.length ? Math.round(100 * (1 - follow.length / calls.length)) + '%' : '—'
  $('metrics').innerHTML =
    '<div class="stats">' +
    [
      ['Calls handled', calls.length],
      ['Resolved', rate],
      ['Follow-up', follow.length],
    ]
      .map(([k, v]) => '<div class="card">' + k + '<strong>' + v + '</strong></div>')
      .join('') +
    '</div><div class="card block"><h3>Top reasons</h3>' +
    Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(
        ([reason, n]) =>
          '<p class="row">' +
          reason.replaceAll('_', ' ') +
          '<meter min="0" max="' +
          calls.length +
          '" value="' +
          n +
          '"></meter>' +
          n +
          '</p>',
      )
      .join('') +
    '</div><div class="card"><h3>Needs follow-up</h3>' +
    list(follow) +
    '</div>'
  document
    .querySelectorAll('[data-index]')
    .forEach((b) => (b.onclick = () => modal('Call details', detail(calls[b.dataset.index]))))
}
$('clear').onclick = () => {
  if (confirm('Delete all saved calls in this browser?')) {
    calls = []
    save('history', [])
    historyView()
    $('result').hidden = true
    if (!live) {
      s = session()
      lines = []
      render()
    }
  }
}
document.querySelectorAll('nav button').forEach(
  (b) =>
    (b.onclick = () => {
      document.querySelectorAll('main section').forEach((el) => (el.hidden = el.id !== b.dataset.page))
      document.querySelectorAll('nav button').forEach((el) => el.classList.toggle('active', el === b))
      historyView()
    }),
)
