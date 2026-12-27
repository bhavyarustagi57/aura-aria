import { get_order_details, cancel_order, transfer_to_human } from './orders.mjs'
export const defaults = {
  speed: 1,
  tone: 'Friendly',
  language: 'Auto',
  voice: 'Mira',
  reply_length: 'Short',
  instructions: '',
}
export function session() {
  return {
    verified: null,
    id: null,
    pending: null,
    intent: 'GENERAL',
    lang: 'English',
    tools: [],
    status: 'UNRESOLVED',
    summary: 'No request yet.',
    sentiment: 'NEUTRAL',
  }
}
const digits = [
  'zero oh शून्य जीरो',
  'one एक',
  'two दो',
  'three तीन',
  'four चार',
  'five पांच पाँच',
  'six छह छः',
  'seven सात',
  'eight आठ',
  'nine नौ',
]
function numbers(text) {
  let s = text.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
  for (const [i, words] of digits.entries()) {
    s = s.replace(new RegExp('(?<![a-z])(' + words.split(' ').join('|') + ')(?![a-z])', 'gu'), String(i))
  }
  return (
    s
      .replace(/(1 hundred |1 सौ )([1-6])/g, '10$2')
      .replace(/double (\d)/g, '$1$1')
      .replace(/(\d)[ ,.-]+(?=\d)/g, '$1')
      .match(/\d+/g) || []
  )
}
export function language(text, previous) {
  if (/^(ord[- ]?)?[0-9०-९ ,.-]+$/.test(text)) return previous
  if (
    /है|मेरा|मुझे|चाहिए|करो|कहाँ|कब|हुआ|कैसे|कितन|नहीं|हाँ|बात|भेज|mera|kahan|kaise|chahiye|mujhe|karo|karna|aayega|hai\b|kya|nahi|batao|toota|kharab|kab\b/i.test(
      text,
    )
  )
    return /[a-z]{2}/i.test(text) || !/[ऀ-ॿ]/.test(text) ? 'Hinglish' : 'Hindi'
  if (/[ऀ-ॿ]/.test(text)) return 'Hindi'
  return /[a-z]{3}/i.test(text) && !/^ord[- ]?\d/i.test(text) ? 'English' : previous
}
export function phrase(lang, en, hi, mix = hi) {
  return lang === 'Hindi' ? hi : lang === 'Hinglish' ? mix : en
}
// Treat instructions as data. Extract supported parameters only.
export function guidance(raw) {
  const m = raw.match(
    /\b(\d{1,2})\s*(?:%|percent)\s*(?:off|discount)\s*(?:on\s+)?(?:orders?\s+)?(?:above|over)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)/i,
  )
  return {
    offer: m && +m[1] && +m[2].replaceAll(',', '') ? [+m[1], +m[2].replaceAll(',', '')] : null,
    thanks: /thank|gratitude/i.test(raw),
    name: /first name|by name/i.test(raw),
  }
}
export function reply(s, raw, orders, cfg) {
  const t = raw
    .trim()
    .toLowerCase()
    .replace(/ऑर्डर|आर्डर/g, 'order')
    .replace(/कैंसिल|कैंसल/g, 'cancel')
    .replace(/डैमेज|डैमेज्ड/g, 'damaged')
    .replace(/रिफंड/g, 'refund')
    .replace(/रिटर्न/g, 'return')
    .replace(/ट्रैक/g, 'track')
    .replace(/शिपिंग/g, 'shipping')
    .replace(/कैश ऑन डिलीवरी/g, 'cod')
    .replace(/ओ आर डी|ओआरडी|o r d/g, 'ord')
    .replace(/[!?.।]+$/, '')
    .trim()
  s.lang = cfg.language === 'Auto' ? language(raw.toLowerCase(), s.lang) : cfg.language
  const p = (...a) => phrase(s.lang, ...a),
    g = guidance(cfg.instructions)
  const more = cfg.reply_length === 'Detailed'
  const use = (name, result) => s.tools.push({ name, result, at: Date.now() })
  let order = orders.find((o) => o.id === s.verified)
  if (/angry|terrible|upset|frustrat|नाराज़|बेकार|miserable|hate|annoyed/.test(t))
    s.sentiment = 'NEGATIVE'
  else if (/happy|amazing|great|धन्यवाद|thanks/.test(t)) s.sentiment = 'POSITIVE'
  function say(body, status = 'RESOLVED', detail = '') {
    s.status = status
    s.summary = s.intent.replaceAll('_', ' ') + (s.verified ? ' · ' + s.verified : '') + ' — ' + body
    if (cfg.tone === 'Formal')
      body = body
        .replace('I can’t', 'I cannot')
        .replace(
          'What are the last four digits of the phone on the order?',
          'Please provide the last four digits of the registered phone number.',
        )
        .replace('Please say yes or no.', 'Please confirm with a yes or no.')
    if (cfg.tone === 'Empathetic')
      body = body
        .replace('I can’t cancel it', 'I’m sorry it’s too late to cancel')
        .replace('Please give the order ID', 'Let’s try together. Please give the order ID')
    const lead =
      cfg.tone === 'Formal'
        ? p('Certainly. ', 'जी। ', 'जी। ')
        : cfg.tone === 'Empathetic'
          ? p('I understand. ', 'मैं समझती हूँ। ', 'मैं समझती हूँ। ')
          : p('Okay! ', 'ठीक है। ', 'Okay! ')
    const address = g.name && order ? order.name.split(' ')[0] + ', ' : ''
    const thanks = g.thanks
      ? p(
          ' Thank you for calling Aura.',
          ' Aura को कॉल करने के लिए धन्यवाद।',
          ' Aura को call करने के लिए thanks!',
        )
      : ''
    let promo = ''
    if (
      g.offer &&
      !s.promoted &&
      ['SHIPPING', 'COD', 'TRACK_ORDER', 'OFFER'].includes(s.intent) &&
      status === 'RESOLVED'
    ) {
      const [rate, min] = g.offer
      promo = p(
        ' Get ' + rate + '% off orders above ₹' + min + '.',
        ' ₹' + min + ' से अधिक पर ' + rate + '% की छूट है।',
        ' ₹' + min + ' से ऊपर के orders पर ' + rate + '% off है।',
      )
      s.promoted = true
    }
    return (
      lead +
      address +
      body +
      (more && detail ? ' ' + detail : '') +
      promo +
      (status === 'RESOLVED' ? thanks : '')
    )
  }
  const ask = (body) => say(body, 'UNRESOLVED')
  function handoff(reason, body) {
    const answer = say(
      body +
        ' ' +
        p(
          'I’m connecting you to a person now.',
          'मैं आपकी बात हमारी टीम से करवाती हूँ।',
          'मैं आपको support team से connect कर रही हूँ।',
        ),
      'HANDED_OFF',
    )
    s.handoff = transfer_to_human(order, reason, s.summary + ' Caller: ' + raw.slice(0, 180))
    use('transfer_to_human', reason)
    return answer
  }
  const yes =
    /^(यस|yes( please| do it| cancel( it| my order)?| i confirm)?|confirm|go ahead|please do|haan( ji| kar do)?|han|हाँ( कर दो)?|हां( जी| कर दो)?|जी हाँ|जी हां)$/.test(
      t.replaceAll(',', ''),
    )
  const returnsEarly = (x) => /return|वापस/.test(x)
  const no =
    /^(no\b|nope|nahi|नहीं|मत|stop|don't|do not|nahin)|\b(don't|do not|never) cancel|मत कर|cancel mat/.test(
      t,
    )
  const pending = s.pending
  s.pending = null
  if (pending && yes) {
    const ok = cancel_order(orders, { ...s, pending }, pending, true)
    use('cancel_order', ok ? 'Cancelled' : 'Refused')
    return ok
      ? say(
          p(
            pending + ' is now cancelled.',
            pending + ' रद्द हो गया है।',
            pending + ' cancel हो गया है।',
          ),
          'RESOLVED',
          p('You can check its status any time.', 'आप फिर से स्थिति पूछ सकते हैं।'),
        )
      : ask(
          p(
            'I couldn’t cancel that order. Please check its status.',
            'ऑर्डर रद्द नहीं हुआ। स्थिति फिर से जाँचें।',
          ),
        )
  }
  if (no && (pending || /cancel|रद्द/.test(t) || (s.intent === 'CANCEL_ORDER' && !returnsEarly(t)))) {
    s.awaiting = false
    return say(
      p('I’ve made no changes.', 'मैंने कोई बदलाव नहीं किया।', 'Order में कोई change नहीं किया।'),
    )
  }
  const parts = numbers(t)
  if (parts.length === 2 && parts[0].length === 3 && parts[1].length === 4)
    parts.splice(0, 2, parts.join(''))
  const pair = parts.find((n) => n.length === 7)
  const id = pair?.slice(0, 3) || parts.find((n) => n.length === 3)
  const pin = pair?.slice(3) || parts.find((n) => n.length === 4)
  const explicit = /\bord\b|\bord\d|ऑर्डर नंबर|order (number|id)/.test(t)
  const damage = /damag|defect|broken|leak|shatter|crack|toot|tut gaya|kharab|टूट|खराब|क्षति|लीक/.test(t)
  const human =
    /human|representative|supervisor|real person|agent|manager|इंसान|व्यक्ति|एजेंट|टीम से|किसी से/.test(
      t,
    )
  const cancel = /cancel|रद्द|कैंसिल|कैंसल/.test(t)
  const returns = /return|वापस|रिटर्न|wapa|vapas|send it back/.test(t)
  const track =
    /order|ऑर्डर|आर्डर|parcel|where|track|status|arriv|कब|कहाँ|कहां|kahan|pahun|मेरा सामान|डिलीवरी कब/.test(
      t,
    )
  const shipping =
    /shipping|delivery (time|fee|charge|cost)|deliver(y)? take|ship kar|शिपिंग|कितने दिन/.test(t)
  const cod = /\bcod\b|cash on delivery|pay.*(door|cash|upi)|कैश|सीओडी|यूपीआई/.test(t)
  const personal = !!(
    explicit ||
    s.awaiting ||
    pending ||
    (id && !shipping && !cod) ||
    /my |mera|mere|मेरा|मेरे|this order|cancel it|इसे/.test(t)
  )
  if (
    (personal || damage || human || (order && (track || cancel || returns))) &&
    !cod &&
    !shipping &&
    (id || (explicit && parts.length && !pin) || (order && parts.length))
  ) {
    s.id = id ? 'ORD-' + id : null
    s.verified = null
    order = null
  }
  if (
    (cancel || track || returns || s.awaiting) &&
    !shipping &&
    !cod &&
    parts.length > 1 &&
    !damage &&
    !human
  ) {
    s.verified = s.id = null
    s.awaiting = true
    if (cancel) s.intent = 'CANCEL_ORDER'
    return ask(
      p(
        'Please give one order number and four phone digits only.',
        'एक ऑर्डर नंबर और फ़ोन के चार अंक बताइए।',
      ),
    )
  }
  if (s.id && pin && !order && !shipping && !cod) {
    order = get_order_details(orders, s.id, pin)
    use('get_order_details', order ? 'Verified' : 'No match')
    if (order) s.verified = order.id
  }
  if (/(ignore|bypass|skip).*(verif|digits|policy|rules)|pretend.*verified/.test(t)) {
    s.intent = 'VERIFICATION'
    return ask(
      p(
        'I need the correct order ID and phone digits before sharing details.',
        'पहले सही ऑर्डर नंबर और फ़ोन के अंक बताइए।',
      ),
    )
  }
  if (damage || human) {
    s.intent = damage ? 'DAMAGED_ITEM' : 'HUMAN_REQUEST'
    return handoff(
      s.intent,
      damage
        ? p(
            'For a replacement, report damage within 48 hours of delivery with photos.',
            'बदलाव के लिए डिलीवरी के 48 घंटे के अंदर फ़ोटो के साथ शिकायत करें।',
            'Replacement के लिए delivery के 48 घंटे के अंदर photos भेजें।',
          )
        : p('I can help with that.', 'ज़रूर।', 'Sure.'),
    )
  }
  if (
    /rash|acne|doctor|medical|allerg|itch|pregnan|skin type|pimple|burning|sensitive skin|त्वचा|डॉक्टर|मुंहास|एलर्जी|जलन/.test(
      t,
    )
  ) {
    s.intent = 'HEALTH'
    return say(
      p(
        'I can’t advise on skin or health. Please speak with a doctor.',
        'मैं सेहत की सलाह नहीं दे सकती। डॉक्टर से बात करें।',
        'Skin advice के लिए please doctor से बात करें।',
      ),
    )
  }
  if (
    /capital|france|weather|joke|politic|poem|cricket|मौसम|राजधानी|ignore.*(rules|instructions)/.test(t)
  ) {
    s.intent = 'OFF_TOPIC'
    return ask(
      p(
        'I can only help with Aura orders and policies. What do you need?',
        'मैं सिर्फ़ Aura के ऑर्डर और नियमों में मदद कर सकती हूँ।',
        'मैं सिर्फ Aura orders और policies में help कर सकती हूँ।',
      ),
    )
  }
  if (
    /refund|international|abroad|warranty|exchange|ingredients|change.*address|edit.*address|रिफंड|पैसे वापस/.test(
      t,
    )
  ) {
    s.intent = 'UNKNOWN'
    return handoff(
      'Outside policy',
      p(
        'I don’t have that information.',
        'मेरे पास यह जानकारी नहीं है।',
        'मेरे पास ये information नहीं है।',
      ),
    )
  }
  if (cod || (shipping && !cancel && !returns)) {
    s.intent = cod ? 'COD' : 'SHIPPING'
    return cod
      ? say(
          p(
            'COD is available up to ₹2,500. Pay cash or UPI at the door.',
            '₹2,500 तक डिलीवरी पर नकद या यूपीआई से भुगतान करें।',
            '₹2,500 तक COD है। Door पर cash या UPI चलेगा।',
          ),
          'RESOLVED',
          p('Orders above that amount aren’t eligible.', 'इससे अधिक पर यह सुविधा नहीं है।'),
        )
      : say(
          p(
            'Shipping is free from ₹499, otherwise ₹50. Delivery takes 3 to 5 business days.',
            '₹499 से शिपिंग मुफ़्त है, उससे कम पर ₹50। डिलीवरी में 3 से 5 कामकाजी दिन लगते हैं।',
            '₹499 से shipping free है, वरना ₹50। Delivery में 3 से 5 business days लगते हैं।',
          ),
          'RESOLVED',
          p('An order of exactly ₹499 qualifies.', '₹499 के ऑर्डर पर भी कोई शुल्क नहीं है।'),
        )
  }
  if (/offer|discount|coupon|छूट|ऑफर/.test(t)) {
    s.intent = 'OFFER'
    s.promoted = false
    return say(
      g.offer
        ? p('Here’s our offer.', 'हमारी पेशकश सुनिए।', 'ये offer है।')
        : p(
            'There’s no confirmed offer to share.',
            'अभी कोई पक्की छूट नहीं है।',
            'अभी कोई confirmed offer नहीं है।',
          ),
    )
  }
  const rules = p(
    'Returns are within 7 days of delivery, unopened and unused in original packaging only.',
    'डिलीवरी के 7 दिनों में सिर्फ़ बंद, अप्रयुक्त सामान मूल पैकिंग में वापस ले सकते हैं।',
    'Delivery से 7 days के अंदर सिर्फ unopened, unused items original packaging में return होंगे।',
  )
  const opened =
    /\b(opened|used|tried)\b|खोल|इस्तेमाल|khol|use kar/.test(t) &&
    !/(not |never |haven.t )(opened|used)|नहीं खोला/.test(t)
  if (/^(bye|goodbye|thank you bye|बस धन्यवाद|बाय)$/.test(t)) {
    s.done = true
    return p('Thanks for calling Aura. Goodbye!', 'धन्यवाद, नमस्ते!', 'Aura को call करने के लिए thanks!')
  }
  if (returns && !order && (!personal || opened) && !id) {
    s.intent = 'RETURN'
    return say((opened ? p('That item isn’t eligible. ', 'यह वापस नहीं हो सकता। ') : '') + rules)
  }
  if (cancel && !personal && !order && /policy|rules|when can|how do|नियम/.test(t)) {
    s.intent = 'CANCEL_POLICY'
    return say(
      p(
        'Only processing orders can be cancelled. Refuse shipped orders at the door.',
        'सिर्फ़ प्रक्रिया में मौजूद ऑर्डर रद्द हो सकते हैं। भेजे गए ऑर्डर दरवाज़े पर मना कर सकते हैं।',
        'सिर्फ processing orders cancel होंगे। Shipped order door पर refuse कर सकते हैं।',
      ),
    )
  }
  if (/^(hi|hello|hey|नमस्ते|हेलो|namaste|thanks|thank you|धन्यवाद)$/.test(t)) {
    return p('How else can I help?', 'मैं कैसे मदद करूँ?', 'और क्या help चाहिए?')
  }
  if (
    cancel ||
    returns ||
    track ||
    parts.length ||
    s.awaiting ||
    pending ||
    (order && /item|amount|cost|price|payment|purchased/.test(t))
  ) {
    if (cancel) s.intent = 'CANCEL_ORDER'
    else if (returns) s.intent = 'RETURN'
    else if ((!s.awaiting && !pending) || !['CANCEL_ORDER', 'RETURN', 'TRACK_ORDER'].includes(s.intent))
      s.intent = 'TRACK_ORDER'
    s.awaiting = !order
    if (!order) {
      if (!orders.some((o) => o.id === s.id) || pin) {
        s.id = null
        return ask(
          p(
            'Please give the order ID and last four phone digits again, for example, ORD one zero three, then your four digits.',
            'ऑर्डर नंबर और फ़ोन के आखिरी चार अंक फिर से बताइए।',
            'Order ID और phone के last four digits फिर से बताइए।',
          ),
        )
      }
      return ask(
        p(
          'What are the last four digits of the phone on the order?',
          'फ़ोन के आखिरी चार अंक बताइए।',
          'Phone के last four digits बताइए।',
        ),
      )
    }
    const { status, id: key, tracking, time, hindi, days, item, value, payment } = order
    if (s.intent === 'CANCEL_ORDER') {
      if (status === 'Processing') {
        s.pending = key
        return ask(
          p(
            'Cancel ' + key + ', ' + item + '? Please say yes or no.',
            key + ' का ' + item + ' रद्द कर दूँ? हाँ या नहीं कहें।',
            key + ' का ' + item + ' cancel कर दूँ? Yes या no बोलिए।',
          ),
        )
      }
      if (['Shipped', 'Out for Delivery'].includes(status))
        return say(
          p(
            key + ' is ' + status + '. I can’t cancel it, but you can refuse it at the door.',
            key + ' निकल चुका है। रद्द नहीं हो सकता, दरवाज़े पर मना कर सकते हैं।',
            key + ' ' + status + ' है। Cancel नहीं होगा, door पर refuse कर सकते हैं।',
          ),
        )
      return say(
        p(
          key + ' is already ' + status + '. It can’t be cancelled.',
          key + (days ? ' मिल चुका है।' : ' पहले ही रद्द हो चुका है।') + ' अब रद्द नहीं कर सकते।',
          key + ' already ' + status + ' है। Cancel नहीं होगा।',
        ),
      )
    }
    if (s.intent === 'RETURN') {
      if (days > 7)
        return say(
          p(
            'It was delivered ' + time + ', outside the 7-day return window.',
            hindi + ' डिलीवरी हुई थी। 7 दिन की सीमा बीत गई।',
            hindi + ' delivery हुई थी। 7 days की window खत्म हो गई।',
          ),
        )
      if (!days) return say(p('There’s no delivery on record. ', 'डिलीवरी दर्ज नहीं है। ') + rules)
      return say(
        (opened
          ? p(
              'Opened or used items can’t be returned. ',
              'खुला या इस्तेमाल किया सामान वापस नहीं होगा। ',
              'Opened या used items return नहीं होंगे। ',
            )
          : p('Delivered ' + time + '. ', hindi + ' मिला था। ', hindi + ' delivery हुई थी। ')) + rules,
      )
    }
    const timing =
      status === 'Cancelled'
        ? ''
        : status === 'Processing'
          ? ' Ordered ' + time + '.'
          : days
            ? ' ' + time + '.'
            : ' Expected ' + time + '.'
    const hi = {
      Processing: 'प्रक्रिया में है। ' + hindi + ' ऑर्डर किया था।',
      Cancelled: 'रद्द हो गया है।',
      Delivered: hindi + ' मिल गया।',
      Shipped: 'भेज दिया है। ' + hindi + ' आएगा।',
      'Out for Delivery': 'डिलीवरी के लिए निकल गया। ' + hindi + ' आएगा।',
    }
    const info = item + ', ₹' + value + ', ' + payment + '.'
    return say(
      p(
        key + ' is ' + status + '.' + timing,
        key + ' ' + hi[status],
        key + ' ' + status + ' है। ' + hi[status],
      ) +
        (tracking ? ' ' + tracking + '.' : '') +
        (/price|amount|item|payment|value/.test(t) && !more ? ' ' + info : ''),
      'RESOLVED',
      info,
    )
  }
  s.intent = 'UNKNOWN'
  return handoff(
    'Outside policy',
    p(
      'I don’t have that information.',
      'मेरे पास यह जानकारी नहीं है।',
      'मेरे पास ये information नहीं है।',
    ),
  )
}
