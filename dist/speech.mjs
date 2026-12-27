// One recognition stream per call. Invalidate stale callbacks on stop or restart.
export function audio(ui) {
  const synth = window.speechSynthesis,
    Rec = window.SpeechRecognition || window.webkitSpeechRecognition
  let rec,
    utterance,
    restart,
    watch,
    turn,
    buffer = '',
    lastVoice = '',
    enabled = false,
    failures = 0
  const normal = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  function stopVoice() {
    clearTimeout(watch)
    utterance = null
    synth?.cancel()
  }
  function stop() {
    enabled = false
    clearTimeout(restart)
    clearTimeout(turn)
    buffer = ''
    const old = rec
    rec = null
    old?.abort()
    stopVoice()
  }
  function listen() {
    if (!enabled) return
    if (!Rec) return failed('Speech recognition unavailable. Use Chrome or type below.')
    const r = (rec = new Rec())
    r.lang = ui.lang() === 'English' ? 'en-IN' : 'hi-IN'
    r.interimResults = true
    r.continuous = true
    let startTimer = setTimeout(() => {
      if (rec === r) failed('Microphone did not start. Check permissions or type below.')
    }, 8000)
    r.onstart = () => {
      clearTimeout(startTimer)
      if (rec === r) ui.ready()
    }
    r.onerror = (e) => {
      if (rec !== r || e.error === 'no-speech') return
      failed(
        {
          network: 'Speech service offline. Check your network or type below.',
          'not-allowed': 'Microphone blocked. Allow access in Chrome and retry, or type below.',
          'audio-capture': 'No microphone found. Connect a mic or type below.',
        }[e.error] || 'Speech unavailable (' + e.error + '). Type below.',
      )
    }
    r.onend = () => {
      if (rec !== r) return
      rec = null
      if (++failures > 7)
        return failed('Speech service repeatedly disconnected. Retry mic or type below.')
      restart = setTimeout(listen, 180)
    }
    r.onresult = (e) => {
      if (rec !== r) return
      failures = 0
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i],
          line = result[0].transcript.trim()
        if (!line) continue
        if (utterance) {
          if (normal(line).length < 2 || (normal(lastVoice).includes(normal(line)) && !result.isFinal))
            continue
          if (normal(line).length > 8 && normal(lastVoice).includes(normal(line))) continue
          if (!result.isFinal && normal(line).length < 4) continue
          if (result.isFinal && result[0].confidence > 0 && result[0].confidence < 0.4) continue
          stopVoice()
          ui.interrupt()
        }
        if (result.isFinal) buffer = (buffer + ' ' + line).trim()
        else interim += line
      }
      if (!buffer && !interim) return
      const received = performance.now()
      clearTimeout(turn)
      ui.partial(buffer + ' ' + interim)
      if (buffer && !interim)
        turn = setTimeout(() => {
          const text = buffer
          buffer = ''
          ui.send(text, received)
        }, 240)
    }
    try {
      r.start()
    } catch {
      failed('Recognition could not start. Retry or type below.')
    }
  }
  function failed(message) {
    enabled = false
    const old = rec
    rec = null
    old?.abort()
    ui.error(message)
  }
  function speak(text, cfg, lang, started, done) {
    stopVoice()
    if (!synth) {
      ui.error('No speech output. Read replies below.')
      done()
      return
    }
    const u = (utterance = new SpeechSynthesisUtterance(
      text.replace(/ORD-(\d+)/g, (_, n) => 'order ' + n.split('').join(' ')),
    ))
    lastVoice = text
    const english = lang === 'English'
    u.lang = english ? 'en-IN' : 'hi-IN'
    const voiceScore = (v) =>
      (v.lang === u.lang ? 4 : 0) +
      (/Google|Natural|Neural/.test(v.name) ? 2 : 0) +
      (/female|zira|heera|kalpana|samantha/i.test(v.name) ? 1 : 0)
    const voices = synth
      .getVoices()
      .filter((v) => v.lang.startsWith(english ? 'en' : 'hi'))
      .sort((a, b) => voiceScore(b) - voiceScore(a))
    const alt = cfg.voice === 'Tara'
    u.voice = voices[alt ? 1 : 0] || voices[0] || null
    u.pitch = alt ? 0.87 : 1.09
    u.rate = cfg.speed
    function finish(err) {
      if (utterance !== u) return
      clearTimeout(watch)
      utterance = null
      if (err) {
        synth.cancel()
        ui.error('Voice playback failed. Check installed voices and read the transcript.')
      }
      done()
    }
    u.onstart = () => {
      if (utterance !== u) return
      clearTimeout(watch)
      watch = setTimeout(() => finish(true), Math.max(15000, text.length * 210))
      started()
    }
    u.onend = () => finish(false)
    u.onerror = () => finish(true)
    watch = setTimeout(() => finish(true), 6000)
    synth.speak(u)
  }
  return {
    stop,
    stopVoice,
    speak,
    start() {
      enabled = true
      failures = 0
      listen()
    },
    change() {
      if (enabled) rec?.stop()
    },
  }
}
