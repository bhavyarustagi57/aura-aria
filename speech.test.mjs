import { audio } from './dist/speech.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('speech adapter respects speed, waits for words, interrupts and ignores stale results', async () => {
  let recognition,
    output,
    events = []
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text
    }
  }
  globalThis.window = {
    speechSynthesis: {
      getVoices: () => [],
      cancel() {},
      speak(u) {
        output = u
        u.onstart()
      },
    },
    SpeechRecognition: class {
      start() {
        recognition = this
        this.onstart()
      }
      abort() {}
    },
  }
  const device = audio({
    ready() {},
    lang: () => 'English',
    partial() {},
    interrupt: () => events.push('interrupt'),
    send: (t) => events.push(t),
  })
  device.start()
  device.speak(
    'Welcome',
    { speed: 1.3 },
    'English',
    () => events.push('start'),
    () => events.push('end'),
  )
  assert.equal(output.rate, 1.3)
  const hear = (transcript, isFinal) =>
    recognition.onresult({ resultIndex: 0, results: [{ 0: { transcript }, isFinal }] })
  hear('h', false)
  assert.deepEqual(events, ['start'])
  hear('wait please', true)
  output.onend()
  await new Promise((r) => setTimeout(r, 300))
  device.stop()
  hear('ghost', true)
  assert.deepEqual(events, ['start', 'interrupt', 'wait please'])
})
