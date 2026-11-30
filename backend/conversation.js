export const categories = {
  road: ['Damaged road', 'खराब सड़क', 'Kharab road', /\b(road|pothole|gaddh[ae]|sadak|sarak)\b|सड़क|गड्ढ|गड्ढा/u],
  light: ['Streetlight', 'स्ट्रीट लाइट', 'Streetlight', /\b(street\s?light|lamp|light|batti)\b|स्ट्रीट|लाइट|बत्ती/u],
  garbage: ['Garbage collection', 'कचरा संग्रह', 'Kachra collection', /\b(garbage|trash|waste|kachra|kooda|kuda)\b|कचरा|कूड़ा/u],
  water: ['Water supply', 'पानी की आपूर्ति', 'Paani supply', /\b(water|paani|pani|jal)\b|पानी|जल/u],
};

export const languages = ['en', 'hi', 'mix'];

export function local(lang, ...values) {
  return values[languages.indexOf(lang)] ?? values[0];
}

export function label(category, lang) {
  return categories[category]?.[languages.indexOf(lang)] ?? '—';
}

export function classify(text) {
  return Object.entries(categories)
    .filter(([, v]) => v[3].test(text.toLowerCase()))
    .map(([key]) => key);
}

const yes = /^(yes|confirm|submit|haan|han|ha|हाँ|हां|जी हाँ|पुष्टि(?: करें)?|confirm karo)[.!। ]*$/iu;
const cancel = /^(cancel|stop|radd|band karo|रद्द|रद्द करें|बंद करो)[.!। ]*$/iu;

export function fresh(lang = 'en') {
  return { lang, step: 'issue', draft: {} };
}

export function prompt(state) {
  const { lang: l, step, draft: d } = state;
  const t = (...v) => local(l, ...v);

  switch (step) {
    case 'issue':
      return t(
        'Hello! I am BoloSahayak, your civic complaint assistant. Please tell me what problem you are facing — is it about damaged roads, broken streetlights, garbage collection, or water supply?',
        'नमस्ते! मैं बोलोसहायक हूँ, आपका नागरिक शिकायत सहायक। बताइए, आपको क्या समस्या हो रही है — सड़क, स्ट्रीट लाइट, कचरा, या पानी की आपूर्ति?',
        'Namaste! Main BoloSahayak hoon, aapka civic complaint assistant. Batayiye, aapko kya problem ho rahi hai — road, streetlight, kachra, ya paani supply?'
      );

    case 'category':
      return t(
        'I could not identify the category. Could you please specify — is it about damaged roads, broken streetlights, garbage collection, or water supply?',
        'मैं श्रेणी नहीं पहचान पाया। क्या यह सड़क, स्ट्रीट लाइट, कचरा, या पानी से जुड़ी समस्या है?',
        'Main category samajh nahi paaya. Kya yeh road, streetlight, kachra, ya paani se related hai?'
      );

    case 'city':
      return t(
        'Thank you! Which city or town is this problem in?',
        'धन्यवाद! यह समस्या किस शहर या कस्बे में है?',
        'Shukriya! Yeh problem kis city ya town mein hai?'
      );

    case 'area':
      return t(
        'Got it. Which area or locality? You can also mention a nearby landmark.',
        'समझ गया। कौन सा इलाका? चाहें तो पास का कोई लैंडमार्क भी बताएं।',
        'Samajh gaya. Kaunsa area? Chahein toh koi nearby landmark bhi bata dijiye.'
      );

    case 'review':
      return t('Here is your complaint summary: ', 'आपकी शिकायत का सारांश: ', 'Aapki complaint ka summary: ')
        + label(d.category, l) + ' — ' + d.description + '; '
        + d.city + ', ' + d.area + '. '
        + t(
          'Say confirm to save, edit to change, or cancel to discard. This will only be saved in this demo, not sent to any authority.',
          'पुष्टि कहें सहेजने के लिए, बदलाव कहें बदलने के लिए, या रद्द कहें। यह केवल डेमो में सहेजा जाएगा, किसी अधिकारी को नहीं भेजा जाएगा।',
          'Confirm boliye save karne ke liye, edit boliye badalne ke liye, ya cancel boliye. Sirf demo mein save hoga, kisi authority ko nahi bheja jaayega.'
        );

    case 'edit':
      return t(
        'What would you like to change — category, description, city, or area?',
        'आप क्या बदलना चाहेंगे — श्रेणी, समस्या, शहर, या इलाका?',
        'Aap kya badalna chahenge — category, description, city, ya area?'
      );

    case 'done':
      return t(
        'Your complaint has been saved successfully! Your reference number is ',
        'आपकी शिकायत सफलतापूर्वक सहेज ली गई है! आपका संदर्भ नंबर है ',
        'Aapki complaint successfully save ho gayi hai! Aapka reference number hai '
      ) + state.reference + t(
        '. Please note: this is a prototype demo. Your complaint has not been sent to any government authority.',
        '। कृपया ध्यान दें: यह एक प्रोटोटाइप डेमो है। आपकी शिकायत किसी सरकारी अधिकारी को नहीं भेजी गई है।',
        '. Dhyan rakhiye: yeh ek prototype demo hai. Aapki complaint kisi government authority ko nahi bheji gayi hai.'
      );

    case 'cancelled':
      return t(
        'No problem! Your complaint has been cancelled and nothing was saved. You can start again anytime.',
        'कोई बात नहीं! शिकायत रद्द कर दी गई है और कुछ भी सहेजा नहीं गया। आप कभी भी दोबारा शुरू कर सकते हैं।',
        'Koi baat nahi! Complaint cancel ho gayi hai aur kuch save nahi hua. Aap kabhi bhi dobara shuru kar sakte hain.'
      );

    default:
      return t(
        'Please tell me the correct value.',
        'कृपया सही जानकारी बताइए।',
        'Sahi jaankari batayiye.'
      );
  }
}

export function advance(previous, input) {
  const s = { ...previous, draft: { ...previous.draft } };
  const text = input.trim();
  const lower = text.toLowerCase();

  if (['done', 'cancelled'].includes(s.step)) return s;
  if (cancel.test(text)) { s.step = 'cancelled'; return s; }
  if (!text) return s;

  switch (s.step) {
    case 'issue': {
      const matches = classify(text);
      s.draft.description = text;
      if (matches.length === 1) { s.draft.category = matches[0]; s.step = 'city'; }
      else s.step = 'category';
      break;
    }
    case 'category': {
      const matches = classify(text);
      if (matches.length === 1) {
        s.draft.category = matches[0];
        s.step = s.draft.city && s.draft.area ? 'review' : 'city';
      }
      break;
    }
    case 'city':
      s.draft.city = text;
      s.step = 'area';
      break;
    case 'area':
      s.draft.area = text;
      s.step = 'review';
      break;
    case 'review':
      if (yes.test(text)) s.step = 'confirmed';
      else if (/^(edit|correct|change|no|नहीं|बदलाव|बदलें|सुधार|nahi|badlo)[.!। ]*$/iu.test(text)) s.step = 'edit';
      break;
    case 'edit': {
      const fields = {
        category: /category|श्रेणी|prakar/,
        description: /description|problem|समस्या|samasya/,
        city: /city|शहर|shehar/,
        area: /area|इलाका|locality|ilaka/,
      };
      const field = Object.keys(fields).find(k => fields[k].test(lower));
      if (field) s.step = 'fix:' + field;
      break;
    }
    default:
      if (s.step.startsWith('fix:')) {
        const field = s.step.slice(4);
        if (field === 'category') {
          const m = classify(text);
          if (m.length !== 1) break;
          s.draft.category = m[0];
        } else {
          s.draft[field] = text;
        }
        s.step = 'review';
      }
  }

  return s;
}
