import { LEARN_WORDS } from './learnWords';
import type { StoryWordMeaning } from '../types/storyLibrary';

const CACHE_KEY = 'sl_hindi_word_cache_v1';

// Irregular forms & high-frequency story words for 0ms offline lookup
const CORE_HINDI_MAP: Record<string, string> = {
  a: 'एक', about: 'के बारे में', above: 'ऊपर', across: 'के पार', after: 'के बाद', again: 'फिर से',
  against: 'के खिलाफ', ago: 'पहले', air: 'हवा', all: 'सभी', almost: 'लगभग', alone: 'अकेला',
  along: 'साथ में', already: 'पहले से', also: 'भी', although: 'हालांकि', always: 'हमेशा',
  among: 'के बीच', ancient: 'प्राचीन', and: 'और', anger: 'गुस्सा', angry: 'नाराज़',
  animal: 'जानवर', another: 'एक और', answer: 'उत्तर', any: 'कोई', anyone: 'कोई भी',
  anything: 'कुछ भी', appear: 'दिखाई देना', around: 'चारों ओर', arrive: 'पहुँचना',
  art: 'कला', ask: 'पूछना', asleep: 'सोया हुआ', attention: 'ध्यान', away: 'दूर',
  back: 'वापस', bad: 'बुरा', balance: 'संतुलन', be: 'होना', beautiful: 'सुंदर',
  because: 'क्योंकि', become: 'बनना', became: 'बन गया', before: 'पहले', begin: 'शुरू करना', began: 'शुरू किया',
  behind: 'पीछे', believe: 'विश्वास करना', below: 'नीचे', beside: 'बगल में', best: 'सबसे अच्छा',
  better: 'बेहतर', between: 'के बीच', beyond: 'से परे', big: 'बड़ा', bird: 'पक्षी',
  bitter: 'कड़वा', black: 'काला', bless: 'आशीर्वाद देना', blind: 'अंधा', blood: 'खून',
  blue: 'नीला', body: 'शरीर', bold: 'साहसी', book: 'किताब', born: 'जन्म लेना',
  both: 'दोनों', boy: 'लड़का', brave: 'बहादुर', bread: 'रोटी', break: 'तोड़ना', broke: 'तोड़ा',
  breath: 'सांस', bridge: 'पुल', bright: 'चमकीला', bring: 'लाना', brought: 'लाया', brother: 'भाई',
  build: 'बनाना', built: 'बनाया', burn: 'जलना', busy: 'व्यस्त', but: 'लेकिन', buy: 'खरीदना', bought: 'खरीदा',
  call: 'बुलाना', calm: 'शांत', came: 'आया', can: 'सकना', care: 'परवाह',
  carry: 'ले जाना', catch: 'पकड़ना', caught: 'पकड़ा', cause: 'कारण', celebrate: 'जश्न मनाना',
  certain: 'निश्चित', chance: 'मौका', change: 'बदलाव', chapter: 'अध्याय',
  character: 'चरित्र', child: 'बच्चा', children: 'बच्चे', choice: 'चुनाव', choose: 'चुनना', chose: 'चुना',
  city: 'शहर', class: 'कक्षा', clean: 'साफ़', clear: 'स्पष्ट', clever: 'चतुर',
  climb: 'चढ़ना', clock: 'घड़ी', close: 'करीब / बंद करना', cloud: 'बादल',
  cold: 'ठंडा', collect: 'इकट्ठा करना', color: 'रंग', come: 'आना', comfort: 'आराम / दिलासा',
  common: 'सामान्य', company: 'साथ / संगति', compare: 'तुलना करना', complete: 'पूरा',
  confidence: 'आत्मविश्वास', connect: 'जोड़ना', continue: 'जारी रखना', control: 'नियंत्रण',
  cook: 'पकाना', cool: 'ठंडा', corner: 'कोना', cost: 'कीमत', could: 'सकता था',
  count: 'गिनना', country: 'देश', courage: 'साहस', course: 'रास्ता / कोर्स',
  cover: 'ढकना / आवरण', create: 'बनाना', cross: 'पार करना', crowd: 'भीड़',
  cry: 'रोना', curious: 'जिज्ञासु', cut: 'काटना',
  daily: 'रोज़ाना', dance: 'नाचना', danger: 'खतरा', dark: 'अंधेरा', daughter: 'बेटी',
  day: 'दिन', dead: 'मृत', dear: 'प्रिय', decide: 'निर्णय लेना', decision: 'निर्णय',
  deep: 'गहरा', defeat: 'हार', defend: 'बचाव करना', delay: 'देरी', describe: 'वर्णन करना',
  deserve: 'लायक होना', desire: 'इच्छा', desk: 'मेज़', destiny: 'किस्मत',
  detail: 'विवरण', determine: 'तय करना', develop: 'विकसित करना', difference: 'अंतर',
  different: 'अलग', difficult: 'कठिन', difficulty: 'कठिनाई', direction: 'दिशा',
  discover: 'खोज करना', distance: 'दूरी', do: 'करना', did: 'किया', done: 'किया हुआ',
  doctor: 'डॉक्टर', dog: 'कुत्ता', door: 'दरवाज़ा', doubt: 'संदेह', down: 'नीचे',
  dream: 'सपना', dress: 'पोशाक', drink: 'पीना', drive: 'चलाना', drop: 'गिराना / बूंद',
  dry: 'सूखा', during: 'के दौरान', dust: 'धूल', duty: 'कर्तव्य',
  each: 'हर एक', eager: 'उत्सुक', early: 'जल्दी', earn: 'कमाना', earth: 'धरती',
  easy: 'आसान', eat: 'खाना', ate: 'खाया', edge: 'किनारा', education: 'शिक्षा', effect: 'प्रभाव',
  effort: 'प्रयास', either: 'दोनों में से एक', emotion: 'भावना', empty: 'खाली',
  encourage: 'प्रोत्साहित करना', end: 'अंत', enemy: 'दुश्मन', energy: 'ऊर्जा',
  enjoy: 'आनंद लेना', enough: 'पर्याप्त', enter: 'प्रवेश करना', equal: 'बराबर',
  error: 'गलती', escape: 'बच निकलना', especially: 'खासकर', even: 'यहाँ तक कि',
  evening: 'शाम', event: 'घटना', ever: 'कभी', every: 'हर', everyone: 'हर कोई',
  everything: 'सब कुछ', everywhere: 'हर जगह', exact: 'सटीक', example: 'उदाहरण',
  excited: 'उत्साहित', excuse: 'बहाना', exercise: 'अभ्यास', exist: 'अस्तित्व में होना',
  expect: 'उम्मीद करना', experience: 'अनुभव', explain: 'समझाना', express: 'व्यक्त करना',
  extra: 'अतिरिक्त', eye: 'आँख',
  face: 'चेहरा / सामना करना', fact: 'तथ्य', fail: 'असफल होना', failure: 'असफलता',
  fair: 'निष्पक्ष / मेला', faith: 'विश्वास', fall: 'गिरना', fell: 'गिर गया', false: 'झूठा',
  familiar: 'परिचित', family: 'परिवार', famous: 'प्रसिद्ध', far: 'दूर',
  fast: 'तेज़', father: 'पिता', fault: 'गलती', fear: 'डर', feel: 'महसूस करना', felt: 'महसूस किया',
  feeling: 'भावना', feet: 'पैर', few: 'कुछ', field: 'मैदान / क्षेत्र', fight: 'लड़ना',
  fill: 'भरना', final: 'अंतिम', find: 'ढूँढना', found: 'मिला', fine: 'ठीक', finger: 'उंगली',
  finish: 'समाप्त करना', fire: 'आग', first: 'पहला', fish: 'मछली', fit: 'उपयुक्त',
  fix: 'ठीक करना', flame: 'लौ', floor: 'फर्श', flower: 'फूल', fly: 'उड़ना', flew: 'उड़ा',
  focus: 'ध्यान', follow: 'पीछा करना / पालन करना', food: 'भोजन', fool: 'मूर्ख',
  foot: 'पैर', for: 'के लिए', force: 'ताकत', forest: 'जंगल', forever: 'हमेशा के लिए',
  forget: 'भूलना', forgot: 'भूल गया', forgive: 'माफ़ करना', form: 'रूप', forward: 'आगे',
  free: 'आज़ाद / मुफ़्त', freedom: 'आज़ादी', fresh: 'ताज़ा', friend: 'दोस्त',
  friendship: 'दोस्ती', from: 'से', front: 'सामने', fruit: 'फल', full: 'भरा हुआ',
  fun: 'मज़ा', future: 'भविष्य',
  gain: 'लाभ / पाना', game: 'खेल', garden: 'बगीचा', gate: 'दरवाज़ा', gather: 'इकट्ठा करना',
  gentle: 'विनम्र / कोमल', get: 'पाना', got: 'मिला', gift: 'उपहार', girl: 'लड़की',
  give: 'देना', gave: 'दिया', glad: 'खुश', glass: 'कांच / गिलास', glow: 'चमकना',
  go: 'जाना', went: 'गया', gone: 'गया हुआ', goal: 'लक्ष्य', gold: 'सोना', good: 'अच्छा',
  goodbye: 'अलविदा', grace: 'कृपा / शालीनता', grateful: 'आभारी', great: 'महान / बढ़िया',
  green: 'हरा', greet: 'अभिवादन करना', ground: 'ज़मीन', group: 'समूह',
  grow: 'बढ़ना', grew: 'बढ़ा', growth: 'विकास', guard: 'रक्षा करना',
  guess: 'अनुमान लगाना', guide: 'मार्गदर्शन करना',
  habit: 'आदत', half: 'आधा', hall: 'हॉल', hand: 'हाथ', handle: 'संभालना',
  happen: 'होना', happiness: 'खुशी', happy: 'खुश', hard: 'कठिन / मेहनत',
  harm: 'नुकसान', haste: 'जल्दबाज़ी', have: 'पास होना', had: 'था / पास था', has: 'पास है',
  he: 'वह', head: 'सिर', heal: 'ठीक होना', health: 'स्वास्थ्य', hear: 'सुनना', heard: 'सुना',
  heart: 'दिल', heat: 'गर्मी', heavy: 'भारी', help: 'मदद', her: 'उसकी', here: 'यहाँ', hero: 'नायक',
  hide: 'छिपाना', hid: 'छिपाया', high: 'ऊँचा', hill: 'पहाड़ी', him: 'उसे', his: 'उसका',
  history: 'इतिहास', hold: 'पकड़ना', held: 'पकड़ा', hole: 'छेद', home: 'घर', honest: 'ईमानदार',
  honesty: 'ईमानदारी', honor: 'सम्मान', hope: 'उम्मीद', horse: 'घोड़ा', hot: 'गरम',
  hour: 'घंटा', house: 'मकान', how: 'कैसे', huge: 'विशाल', human: 'इंसान',
  humble: 'विनम्र', humor: 'हास्य', hungry: 'भूखा', hurry: 'जल्दी करना', hurt: 'चोट पहुँचाना',
  idea: 'विचार', if: 'अगर', ignore: 'अनदेखा करना', ill: 'बीमार', imagine: 'कल्पना करना',
  important: 'महत्वपूर्ण', improve: 'सुधारना', in: 'में', include: 'शामिल करना',
  increase: 'बढ़ाना', indeed: 'वास्तव में', independent: 'आत्मनिर्भर', inner: 'आंतरिक',
  innocent: 'मासूम', inspire: 'प्रेरित करना', instead: 'के बजाय', interest: 'रुचि',
  into: 'के अंदर', invite: 'आमंत्रित करना', is: 'है', island: 'द्वीप', it: 'यह', its: 'इसका',
  job: 'काम / नौकरी', join: 'जुड़ना', journey: 'यात्रा', joy: 'आनंद', judge: 'न्याय करना',
  jump: 'कूदना', just: 'बस / न्यायसंगत',
  keep: 'रखना', kept: 'रखा', key: 'चाबी / मुख्य', kind: 'दयालु / प्रकार', kindness: 'दयालुता',
  king: 'राजा', kitchen: 'रसोई', knee: 'घुटना', knew: 'जानता था', knock: 'खटखटाना',
  know: 'जानना', known: 'ज्ञात', knowledge: 'ज्ञान',
  lack: 'कमी', lady: 'महिला', lake: 'झील', lamp: 'दीपक', land: 'ज़मीन',
  language: 'भाषा', large: 'बड़ा', last: 'आखिरी', late: 'देर', laugh: 'हँसना',
  law: 'कानून', lead: 'नेतृत्व करना', led: 'नेतृत्व किया', leader: 'नेता', leaf: 'पत्ता',
  learn: 'सीखना', learner: 'सीखने वाला', least: 'कम से कम', leave: 'छोड़ना', left: 'बायाँ / छोड़ा',
  leg: 'पैर', lesson: 'सबक', let: 'देना', letter: 'पत्र', level: 'स्तर',
  library: 'पुस्तकालय', lie: 'झूठ / लेटना', life: 'जीवन', lift: 'उठाना',
  light: 'रोशनी / हल्का', like: 'पसंद करना / जैसा', limit: 'सीमा', line: 'रेखा',
  listen: 'सुनना', little: 'छोटा / थोड़ा', live: 'जीना / रहना', local: 'स्थानीय',
  lock: 'ताला', lonely: 'अकेला', long: 'लंबा', look: 'देखना', lose: 'खोना', lost: 'खोया हुआ',
  loss: 'नुकसान', lot: 'बहुत', loud: 'तेज़ आवाज़', love: 'प्यार',
  low: 'कम / नीचा', luck: 'किस्मत', lucky: 'भाग्यशाली',
  machine: 'मशीन', magic: 'जादू', main: 'मुख्य', make: 'बनाना', made: 'बनाया', man: 'आदमी', men: 'आदमी (बहुवचन)',
  manage: 'प्रबंध करना', many: 'कई', map: 'नक्शा', mark: 'निशान', market: 'बाज़ार',
  master: 'उस्ताद / महारत', match: 'मेल / मुकाबला', matter: 'मामला / महत्व',
  may: 'सकना', maybe: 'शायद', me: 'मुझे', meal: 'भोजन', mean: 'मतलब', meant: 'मतलब था',
  meaning: 'अर्थ', measure: 'मापना', meet: 'मिलना', met: 'मिला', memory: 'याद', mention: 'उल्लेख करना',
  message: 'संदेश', middle: 'बीच', might: 'शायद / ताकत', mild: 'हल्का',
  mile: 'मील', mind: 'मन / दिमाग', mine: 'मेरा', minute: 'मिनट', mirror: 'आईना',
  miss: 'चूकना / याद करना', mistake: 'गलती', mix: 'मिलाना', moment: 'पल',
  money: 'पैसा', month: 'महीना', moon: 'चाँद', more: 'अधिक', morning: 'सुबह',
  most: 'सबसे अधिक', mother: 'माँ', mountain: 'पहाड़', move: 'हिलना / चलना',
  much: 'बहुत', music: 'संगीत', must: 'जरूर', my: 'मेरा', myself: 'खुद', mystery: 'रहस्य',
  name: 'नाम', narrow: 'संकरा', nation: 'राष्ट्र', natural: 'प्राकृतिक', naturally: 'स्वाभाविक रूप से',
  nature: 'प्रकृति', near: 'पास', nearly: 'लगभग', neat: 'साफ़-सुथरा', necessary: 'आवश्यक',
  need: 'ज़रूरत', neighbor: 'पड़ोसी', neither: 'न तो', nerve: 'नस / हिम्मत',
  never: 'कभी नहीं', new: 'नया', news: 'खबर', next: 'अगला', nice: 'अच्छा',
  night: 'रात', no: 'नहीं', noble: 'नेक', nobody: 'कोई नहीं', noise: 'शोर',
  none: 'कोई नहीं', normal: 'सामान्य', north: 'उत्तर', not: 'नहीं', note: 'नोट / ध्यान देना',
  notebook: 'नोटबुक', nothing: 'कुछ नहीं', notice: 'ध्यान देना', now: 'अभी', number: 'संख्या',
  obey: 'आज्ञा मानना', object: 'वस्तु', observe: 'ध्यान से देखना', ocean: 'समुद्र',
  of: 'का', off: 'बंद / दूर', offer: 'प्रस्ताव देना', office: 'दफ़्तर', often: 'अक्सर',
  old: 'पुराना / बूढ़ा', on: 'पर', once: 'एक बार', one: 'एक', only: 'केवल',
  open: 'खोलना / खुला', opinion: 'राय', opportunity: 'अवसर', opposite: 'विपरीत',
  or: 'या', order: 'आदेश / क्रम', ordinary: 'साधारण', other: 'अन्य', our: 'हमारा',
  out: 'बाहर', outside: 'बाहर', over: 'ऊपर / समाप्त', own: 'अपना',
  page: 'पन्ना', pain: 'दर्द', paint: 'रंगना', pair: 'जोड़ा', paper: 'कागज़',
  parent: 'माता-पिता', part: 'हिस्सा', pass: 'गुज़रना / पास होना', past: 'अतीत',
  path: 'रास्ता', patience: 'धैर्य', patient: 'धैर्यवान / मरीज़', pause: 'रुकना',
  pay: 'भुगतान करना', paid: 'भुगतान किया', peace: 'शांति', pen: 'कलम', people: 'लोग', perfect: 'उत्तम',
  perhaps: 'शायद', period: 'अवधि', person: 'व्यक्ति', pick: 'चुनना / उठाना',
  picture: 'तस्वीर', piece: 'टुकड़ा', place: 'जगह', plan: 'योजना', planet: 'ग्रह',
  plant: 'पौधा', play: 'खेलना', pleasant: 'सुहावना', please: 'कृपया / खुश करना',
  pleasure: 'खुशी', plenty: 'भरपूर', pocket: 'जेब', poem: 'कविता', point: 'बिंदु',
  poor: 'गरीब', popular: 'लोकप्रिय', possible: 'संभव', power: 'शक्ति',
  practice: 'अभ्यास', praise: 'प्रशंसा', pray: 'प्रार्थना करना', prepare: 'तैयारी करना',
  present: 'वर्तमान / उपहार', pretty: 'सुंदर', prevent: 'रोकना', price: 'कीमत',
  pride: 'गर्व', problem: 'समस्या', progress: 'प्रगति', promise: 'वादा',
  proper: 'उचित', protect: 'रक्षा करना', proud: 'गर्वित', prove: 'साबित करना',
  provide: 'प्रदान करना', public: 'सार्वजनिक', pull: 'खींचना', pure: 'शुद्ध',
  purpose: 'उद्देश्य', push: 'धक्का देना', put: 'रखना',
  question: 'सवाल', quick: 'तेज़', quickly: 'जल्दी से', quiet: 'शांत', quietly: 'चुपचाप', quite: 'काफ़ी',
  race: 'दौड़', rain: 'बारिश', raise: 'उठाना', reach: 'पहुँचना', read: 'पढ़ना',
  reader: 'पाठक', ready: 'तैयार', real: 'असली', realize: 'महसूस करना', really: 'सच में',
  reason: 'कारण', receive: 'प्राप्त करना', recognize: 'पहचानना', record: 'रिकॉर्ड',
  red: 'लाल', reflect: 'सोचना / प्रतिबिंबित करना', refuse: 'मना करना', regret: 'पछतावा',
  regular: 'नियमित', relate: 'संबंधित होना', relax: 'आराम करना', remain: 'बने रहना',
  remember: 'याद रखना', remind: 'याद दिलाना', remove: 'हटाना', repair: 'मरम्मत करना',
  repeat: 'दोहराना', reply: 'जवाब देना', report: 'रिपोर्ट', respect: 'सम्मान',
  rest: 'आराम / बाकी', result: 'परिणाम', return: 'लौटना', reward: 'इनाम',
  rich: 'अमीर', right: 'सही / दायाँ', rise: 'उठना', rose: 'उठा / गुलाब', risk: 'जोखिम', river: 'नदी',
  road: 'सड़क', rock: 'चट्टान', role: 'भूमिका', room: 'कमरा', root: 'जड़',
  rough: 'खुरदरा', round: 'गोल', rule: 'नियम', run: 'दौड़ना', ran: 'दौड़ा',
  sad: 'उदास', safe: 'सुरक्षित', safety: 'सुरक्षा', same: 'एक जैसा', sand: 'रेत',
  save: 'बचाना', say: 'कहना', said: 'कहा', school: 'स्कूल', science: 'विज्ञान', sea: 'समुद्र',
  search: 'खोजना', season: 'मौसम', seat: 'सीट', second: 'दूसरा', secret: 'रहस्य',
  see: 'देखना', saw: 'देखा', seen: 'देखा हुआ', seed: 'बीज', seek: 'खोजना', seem: 'लगना', self: 'स्वयं',
  sell: 'बेचना', sold: 'बेचा', send: 'भेजना', sent: 'भेजा', sense: 'समझ / एहसास', sentence: 'वाक्य',
  separate: 'अलग', serious: 'गंभीर', serve: 'सेवा करना', service: 'सेवा',
  set: 'तय करना / सेट', settle: 'बसना / सुलझाना', several: 'कई', shadow: 'परछाई',
  shake: 'हिलाना', shook: 'हिला / काँपा', shame: 'शर्म', shape: 'आकार', share: 'साझा करना',
  sharp: 'तेज़', she: 'वह', shine: 'चमकना', shone: 'चमका', ship: 'जहाज़', shock: 'झटका',
  shoe: 'जूता', short: 'छोटा', should: 'चाहिए', shoulder: 'कंधा', shout: 'चिल्लाना',
  show: 'दिखाना', shut: 'बंद करना', shy: 'शर्मीला', sick: 'बीमार', side: 'तरफ',
  sight: 'दृष्टि', sign: 'संकेत', silence: 'सन्नाटा / चुप्पी', silent: 'चुप',
  silver: 'चांदी', similar: 'समान', simple: 'सरल', simply: 'बस / सरलता से',
  since: 'तब से', sing: 'गाना', sang: 'गाया', single: 'एकल', sister: 'बहन', sit: 'बैठना', sat: 'बैठा',
  situation: 'स्थिति', size: 'आकार', skill: 'कौशल', sky: 'आसमान', sleep: 'नींद / सोना', slept: 'सोया',
  slow: 'धीमा', slowly: 'धीरे-धीरे', small: 'छोटा', smart: 'होशियार', smell: 'गंध',
  smile: 'मुस्कान', smoke: 'धुआँ', smooth: 'चिकना', snow: 'बर्फ', so: 'तो / इसलिए',
  soft: 'नरम', soil: 'मिट्टी', solve: 'हल करना', some: 'कुछ', someone: 'कोई',
  something: 'कुछ', sometimes: 'कभी-कभी', son: 'बेटा', song: 'गाना', soon: 'जल्द ही',
  sorry: 'माफ़ करना', sort: 'प्रकार', soul: 'आत्मा', sound: 'आवाज़', south: 'दक्षिण',
  space: 'जगह / अंतरिक्ष', speak: 'बोलना', spoke: 'बोला', special: 'खास', speed: 'गति',
  spend: 'खर्च करना / बिताना', spent: 'खर्च किया / बिताया', spirit: 'जज़्बा / आत्मा',
  spot: 'जगह / धब्बा', spread: 'फैलाना', spring: 'वसंत', stand: 'खड़े होना', stood: 'खड़ा हुआ',
  star: 'तारा', start: 'शुरू करना', state: 'स्थिति / राज्य', stay: 'रुकना',
  steady: 'स्थिर', step: 'कदम', still: 'अभी भी / शांत', stone: 'पत्थर',
  stop: 'रुकना', store: 'दुकान / जमा करना', storm: 'तूफ़ान', story: 'कहानी',
  straight: 'सीधा', strange: 'अजीब', stranger: 'अजनबी', street: 'गली',
  strength: 'ताकत', strict: 'सख्त', strong: 'मज़बूत', struggle: 'संघर्ष',
  student: 'छात्र', study: 'अध्ययन करना', style: 'अंदाज़',
  subject: 'विषय', succeed: 'सफल होना', success: 'सफलता', such: 'ऐसा',
  sudden: 'अचानक', suddenly: 'अचानक', suffer: 'कष्ट सहना', suggest: 'सुझाव देना',
  summer: 'गर्मी', sun: 'सूरज', sunlight: 'धूप', support: 'सहारा / समर्थन',
  sure: 'निश्चित', surface: 'सतह', surprise: 'आश्चर्य', survive: 'जीवित रहना',
  sweet: 'मीठा', swim: 'तैरना', swam: 'तैरा',
  table: 'मेज़', take: 'लेना', took: 'लिया', taken: 'लिया हुआ', tale: 'कथा', talent: 'प्रतिभा', talk: 'बात करना',
  tall: 'लंबा', task: 'कार्य', taste: 'स्वाद', teach: 'सिखाना', taught: 'सिखाया', teacher: 'शिक्षक',
  team: 'टीम', tear: 'आँसू / फाड़ना', tell: 'बताना', told: 'बताया', test: 'परीक्षा', than: 'से',
  thank: 'धन्यवाद', that: 'वह', the: 'यह / वह', their: 'उनका', them: 'उन्हें',
  then: 'तब', there: 'वहाँ', these: 'ये', they: 'वे', thick: 'मोटा', thin: 'पतला',
  thing: 'चीज़', think: 'सोचना', thought: 'सोचा / विचार', third: 'तीसरा', this: 'यह', those: 'वे',
  though: 'हालांकि', thousand: 'हज़ार', thread: 'धागा',
  three: 'तीन', through: 'के माध्यम से', throw: 'फेंकना', threw: 'फेंका', thus: 'इस प्रकार',
  ticket: 'टिकट', tidy: 'व्यवस्थित', tie: 'बांधना', tight: 'कसा हुआ',
  till: 'तक', time: 'समय', tiny: 'बहुत छोटा', tired: 'थका हुआ', title: 'शीर्षक',
  to: 'को', today: 'आज', together: 'साथ में', tomorrow: 'कल',
  tone: 'स्वर', too: 'भी / बहुत', tool: 'औज़ार', top: 'शीर्ष',
  touch: 'छूना', toward: 'की ओर', town: 'कस्बा', track: 'रास्ता / ट्रैक',
  trade: 'व्यापार', train: 'रेल / प्रशिक्षित करना', travel: 'यात्रा करना',
  treasure: 'खज़ाना', treat: 'व्यवहार करना', tree: 'पेड़', trick: 'चाल',
  trip: 'यात्रा', trouble: 'मुसीबत', true: 'सच', trust: 'भरोसा', truth: 'सच्चाई',
  try: 'कोशिश करना', turn: 'मुड़ना / बारी', twice: 'दो बार', two: 'दो', type: 'प्रकार',
  ugly: 'बदसूरत', uncle: 'चाचा / मामा', under: 'नीचे', understand: 'समझना', understood: 'समझा',
  unfamiliar: 'अपरिचित / नया', unhappy: 'दुखी', unique: 'अनोखा', unit: 'इकाई',
  unite: 'एकजुट होना', universe: 'ब्रह्मांड', unknown: 'अज्ञात', unless: 'जब तक नहीं',
  until: 'जब तक', up: 'ऊपर', upon: 'पर', upset: 'परेशान', us: 'हमें',
  use: 'उपयोग करना', useful: 'उपयोगी', usual: 'सामान्य', usually: 'आमतौर पर',
  vain: 'व्यर्थ', valley: 'घाटी', value: 'मूल्य', various: 'विभिन्न',
  very: 'बहुत', victory: 'जीत', view: 'दृश्य', village: 'गाँव', visit: 'मिलने जाना', voice: 'आवाज़',
  wait: 'इंतज़ार करना', wake: 'जागना', woke: 'जागा', walk: 'चलना', wall: 'दीवार', want: 'चाहना',
  war: 'युद्ध', warm: 'गर्म', warn: 'चेतावनी देना', was: 'था', wash: 'धोना',
  waste: 'बर्बाद करना', watch: 'देखना / घड़ी', water: 'पानी', wave: 'लहर',
  way: 'रास्ता / तरीका', we: 'हम', weak: 'कमज़ोर', wealth: 'दौलत', wear: 'पहनना', wore: 'पहना',
  weather: 'मौसम', week: 'सप्ताह', weight: 'वज़न', welcome: 'स्वागत',
  well: 'अच्छा / कुआँ', were: 'थे', west: 'पश्चिम', wet: 'गीला',
  what: 'क्या', whatever: 'जो भी', wheel: 'पहिया', when: 'जब / कब',
  where: 'जहाँ / कहाँ', whether: 'चाहे', which: 'कौन सा', while: 'जबकि',
  whisper: 'फुसफुसाना', white: 'सफ़ेद', who: 'कौन', whole: 'पूरा', whom: 'किसे',
  whose: 'किसका', why: 'क्यों', wide: 'चौड़ा', wife: 'पत्नी', wild: 'जंगली',
  will: 'इच्छा / होगा', win: 'जीतना', won: 'जीता', wind: 'हवा', window: 'खिड़की',
  winter: 'सर्दी', wisdom: 'बुद्धिमत्ता', wise: 'बुद्धिमान', wish: 'इच्छा',
  with: 'के साथ', within: 'के भीतर', without: 'के बिना', witness: 'गवाह',
  woman: 'महिला', women: 'महिलाएं', wonder: 'आश्चर्य', wonderful: 'अद्भुत', wood: 'लकड़ी',
  word: 'शब्द', work: 'काम', world: 'दुनिया', worry: 'चिंता करना', worse: 'बदतर',
  worst: 'सबसे बुरा', worth: 'योग्य', would: 'होगा', wound: 'घाव',
  write: 'लिखना', wrote: 'लिखा', written: 'लिखा हुआ', writer: 'लेखक', wrong: 'गलत',
  year: 'साल', yellow: 'पीला', yes: 'हाँ', yesterday: 'कल', yet: 'अभी तक',
  you: 'तुम / आप', young: 'जवान', your: 'तुम्हारा / आपका', youth: 'जवानी',
  zero: 'शून्य', zone: 'क्षेत्र',
};

let learnWordMap: Map<string, { meaning: string; example?: string }> | null = null;
let memoryCache: Record<string, string> | null = null;

function getLearnWordMap() {
  if (learnWordMap) return learnWordMap;
  learnWordMap = new Map();
  for (const item of LEARN_WORDS) {
    if (item.word && item.meaning) {
      learnWordMap.set(item.word.toLowerCase(), {
        meaning: item.meaning,
        example: item.example,
      });
    }
  }
  return learnWordMap;
}

function loadLocalCache(): Record<string, string> {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    memoryCache = raw ? JSON.parse(raw) : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache!;
}

export function saveHindiWordToCache(word: string, meaning: string) {
  const clean = normalizeWord(word);
  if (!clean || !meaning) return;
  try {
    const cache = loadLocalCache();
    cache[clean] = meaning;
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/gi, '');
}

function candidateStems(word: string): string[] {
  const out = [word];
  if (word.endsWith('ies') && word.length > 4) out.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('ied') && word.length > 4) out.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('ing') && word.length > 5) {
    out.push(word.slice(0, -3), `${word.slice(0, -3)}e`);
  }
  if (word.endsWith('ed') && word.length > 4) {
    out.push(word.slice(0, -2), word.slice(0, -1));
  }
  if (word.endsWith('es') && word.length > 4) out.push(word.slice(0, -2));
  if (word.endsWith('s') && word.length > 3) out.push(word.slice(0, -1));
  if (word.endsWith('ly') && word.length > 4) out.push(word.slice(0, -2));
  return out;
}

export function lookupInstantHindi(
  rawWord: string,
  storyWords: StoryWordMeaning[] = []
): { word: string; meaning: string | null; source: 'story' | 'local' | 'cache' | 'miss' } {
  const clean = normalizeWord(rawWord);
  if (!clean) return { word: rawWord, meaning: null, source: 'miss' };

  for (const sw of storyWords) {
    if (normalizeWord(sw.word) === clean && sw.meaning) {
      return { word: clean, meaning: sw.meaning, source: 'story' };
    }
  }

  const cache = loadLocalCache();
  const lMap = getLearnWordMap();

  for (const stem of candidateStems(clean)) {
    if (cache[stem]) return { word: clean, meaning: cache[stem], source: 'cache' };
    const lw = lMap.get(stem);
    if (lw?.meaning) return { word: clean, meaning: lw.meaning, source: 'local' };
    if (CORE_HINDI_MAP[stem]) return { word: clean, meaning: CORE_HINDI_MAP[stem], source: 'local' };
  }

  return { word: clean, meaning: null, source: 'miss' };
}

/**
 * Free, unlimited, zero-API-key English -> Hindi lookup using Google Translate gtx endpoint
 * with MyMemory fallback. Results are cached permanently in localStorage.
 */
export async function fetchFreeHindiMeaning(rawWord: string): Promise<string | null> {
  const clean = normalizeWord(rawWord);
  if (!clean) return null;

  const existing = lookupInstantHindi(clean);
  if (existing.meaning) return existing.meaning;

  // 1. Free Google Translate gtx endpoint (no API key, fast, reliable)
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=${encodeURIComponent(clean)}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      const translated = String(data?.[0]?.[0]?.[0] || '').trim();
      if (translated && translated.toLowerCase() !== clean) {
        saveHindiWordToCache(clean, translated);
        return translated;
      }
    }
  } catch {
    // Fall through to MyMemory
  }

  // 2. Free MyMemory Translation API fallback
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|hi`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      const translated = String(data?.responseData?.translatedText || '').trim();
      if (translated && translated.toLowerCase() !== clean) {
        saveHindiWordToCache(clean, translated);
        return translated;
      }
    }
  } catch {
    // Offline or network blocked
  }

  return null;
}

/**
 * Silently pre-warms missing words in the active story in the background
 * so tapping ANY word becomes 0ms instant without using AI quota.
 */
export async function prewarmStoryHindiMeanings(
  flatWords: string[],
  storyWords: StoryWordMeaning[] = []
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const raw of flatWords) {
    const clean = normalizeWord(raw);
    if (!clean || clean.length < 3 || seen.has(clean)) continue;
    seen.add(clean);
    if (!lookupInstantHindi(clean, storyWords).meaning) {
      missing.push(clean);
      if (missing.length >= 25) break;
    }
  }
  for (const w of missing) {
    await fetchFreeHindiMeaning(w);
  }
}
