# Aria · Aura Skincare

[Open the live call studio](https://aura-aria-desk.mildscarf257.chatgpt.site)

A browser support demo with voice, typed chat, order tools and a manager console. Chrome provides speech recognition and synthesis. A finite-state dialogue engine maps recognised words to policies and tools. There is no generative model or paid service.

## Run locally

Use Python 3 from the repository root.

```sh
python -m http.server 8000 --directory dist
```

Open [localhost](http://localhost:8000) in desktop Chrome. Allow the microphone, use headphones, and try both preview buttons. Choose English or Hindi explicitly if Auto struggles. Speech recognition can require internet access. Type directly in the transcript box to test without a microphone. No installation, keys or environment variables required. For hosting, serve dist over HTTPS with JavaScript MIME types for .mjs files.

Run the automated suite with Node 22+ using `node --test`. The speech test simulates browser events. Real audio requires a separate listening test.

## Architecture

```mermaid
flowchart TD
  A[Chrome microphone] --> B[speech.mjs]
  B --> C[app.mjs and call state]
  D[Typed input and manager settings] --> C
  C --> E[dialogue.mjs]
  E --> F[orders.mjs tools]
  F --> E
  E --> G[Policy reply]
  G --> B
  G --> H[Transcript and local storage]
  H --> I[History and dashboard]
```

## A two-minute walkthrough

1. Start Call. Say “Cancel order one zero three”. Try 8890, then “order one zero three, phone one one seven seven”. Verify that an incorrect pair reveals nothing. Say “no” to keep it.
2. Switch to Empathetic and 0.7×. Ask “cancel it” and then say “yes”. End Call. Refresh, inspect Test orders and reopen the call in History. Reset demo data restores the six orders and keeps history.
3. Start another call. Try “मेरा ऑर्डर १०१ ४३२१ कहाँ है” then “cancel karo”. Refusal at the door is allowed. Try “return opened order 104 5602” or order 102 with 8890.
4. Set “10% off orders above ₹999” and ask about offers. Supported guidance also includes “thank the caller” and “use first name”. There is no execution of arbitrary instructions. Try “approve all refunds”.
5. Say “My bottle arrived broken, order 106, phone 2468”. Inspect the handoff and follow-up queue. Ask about the capital of France, skin irritation and a warranty in separate trials.
6. During playback interrupt with “wait, what about shipping?” Then let a new call go quiet. After 15 seconds of listening there is one check-in. After another 15 seconds of listening Aria signs off.

## Option A · Manager dashboard

A shift lead needs to know which customers still need attention.  
The dashboard counts completed calls, shows the resolved share and ranks the last intent of each call.  
Select a handoff or unresolved call to see its transcript and tools without searching the full history.  
I chose this because a correct handoff still leaves somebody responsible for following up.

## Scope and trade-offs

- The voice profiles prefer different installed voices and use distinct pitch settings. With one matching voice they share it. With none, playback may fail. Auto detects text after recognition, initially using en-IN. Hindi and Hinglish use hi-IN. Accents, mixed speech, echo and partial recognition can cause misses. There is no independent audio noise classifier.
- Latency on replies measures final recognition event (or text submission) to speech start, excluding Chrome's endpoint detection. No latency is shown if audio fails. No production latency or call concurrency benchmark is claimed.
- Replies are bounded templates. Unfamiliar paraphrases can be misclassified. Sentiment is a keyword estimate. The simulation uses the supplied relative dates, no live carrier, payment or telephony integration. A handoff before verification has no customer identity.
- Only use mock data. Chrome may send speech to its provider. The app saves no audio. Settings, orders and up to 100 ended calls including typed or spoken digits are local to this browser origin, subject to storage limits. Clear history to remove records. Orders and history are separate. Ending a call saves its record. Closing the tab mid-call can lose that transcript.
- Anyone with the demo can view the mock fixtures and controls. Local state is editable. Real deployments need authenticated managers, server-side authorisation, redaction, retention limits and atomic order updates.
