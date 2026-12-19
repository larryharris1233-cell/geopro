// Build #77 (item 2, Austin, Dec 16, 2026): the spoken-
// language pick. ONE setting — More → Navigation →
// "Address language", with a pill by the mic on the search
// panel — drives three things: the mic's speech-recognition
// language for address entry, the spoken turn-by-turn
// directions, and every other spoken alert. Austin's ruling
// (Dec 16, 10:59 PM ET): "Just the voice change language.
// The app show stays English writing" — NOTHING on screen is
// translated by this module; it only shapes what the TTS
// engine says and what language the recognizer listens for.
//
// How the directions get spoken in another language: every
// utterance in the app is composed in English from a small
// set of templates (the ladder prefixes in map.tsx, Google /
// HERE instruction phrases, the app's own alert templates)
// and ALL of it funnels through speak() in map.tsx. The
// translator below is an ordered phrase-rule table over
// those templates: maneuver verbs, exit / ramp / fork /
// merge phrases, distance prefixes, and the app's alert
// nouns are replaced per language; street names, road
// numbers, exit numbers, and place names pass through
// exactly as written (translating them would corrupt them).
// It is a phrase table, not a general translator — an
// instruction shape it doesn't know passes through in
// English rather than being mangled.
//
// The named voices (Patty / Sandy / Hadley / Henry) are
// English-only. Any other language speaks with the phone's
// system voice for that language: speak() passes the
// language tag (and a cached matching voice id when the
// engine lists one) instead of the picked English voice.

export type SpeechLanguageCode =
  | 'en'
  | 'es'
  | 'ru'
  | 'bg'
  | 'it'
  | 'pa'
  | 'pl'
  | 'uk';

export interface SpeechLanguage {
  code: SpeechLanguageCode;
  // English name — the UI stays English, so this is what the
  // More row and the search pill show.
  label: string;
  // The language's own name, shown beside the English name
  // in the picker so a speaker of it can find their row.
  nativeLabel: string;
  // BCP-47 tag for expo-speech-recognition's `lang`.
  recognizerLang: string;
  // BCP-47 prefix for the TTS language tag / voice match.
  ttsLang: string;
}

export const SPEECH_LANGUAGES: SpeechLanguage[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', recognizerLang: 'en-US', ttsLang: 'en-US' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', recognizerLang: 'es-US', ttsLang: 'es' },
  { code: 'ru', label: 'Russian', nativeLabel: 'Русский', recognizerLang: 'ru-RU', ttsLang: 'ru' },
  { code: 'bg', label: 'Bulgarian', nativeLabel: 'Български', recognizerLang: 'bg-BG', ttsLang: 'bg' },
  { code: 'it', label: 'Italian', nativeLabel: 'Italiano', recognizerLang: 'it-IT', ttsLang: 'it' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', recognizerLang: 'pa-IN', ttsLang: 'pa' },
  { code: 'pl', label: 'Polish', nativeLabel: 'Polski', recognizerLang: 'pl-PL', ttsLang: 'pl' },
  { code: 'uk', label: 'Ukrainian', nativeLabel: 'Українська', recognizerLang: 'uk-UA', ttsLang: 'uk' },
];

export function isSpeechLanguageCode(
  value: unknown,
): value is SpeechLanguageCode {
  return (
    value === 'en' ||
    value === 'es' ||
    value === 'ru' ||
    value === 'bg' ||
    value === 'it' ||
    value === 'pa' ||
    value === 'pl' ||
    value === 'uk'
  );
}

export function speechLanguageFor(code: SpeechLanguageCode): SpeechLanguage {
  return SPEECH_LANGUAGES.find((l) => l.code === code) ?? SPEECH_LANGUAGES[0];
}

export function recognizerLangFor(code: SpeechLanguageCode): string {
  return speechLanguageFor(code).recognizerLang;
}

export function ttsLangFor(code: SpeechLanguageCode): string {
  return speechLanguageFor(code).ttsLang;
}

// ---------------------------------------------------------------------
// The phrase-rule translator. Rules run in order, longest /
// most specific first. A replacement is either a string
// ($1… are the pattern's capture groups) or a function of
// the match. Cardinal-direction and side words go through
// per-language word maps so "head northeast" / "on the
// right" compose from parts.
// ---------------------------------------------------------------------

type Rule = [RegExp, string | ((m: RegExpMatchArray) => string)];

interface LangTable {
  inHalfMile: string;
  inOneMile: string;
  inTwoMiles: string;
  inMiles: (n: string) => string;
  inFeet: (n: string) => string;
  in5Miles: string;
  in1Mile: string;
  takeExit: (n: string) => string;
  exitOnSide: (side: string) => string;
  rampOnSide: (side: string) => string;
  ramp: string;
  roundaboutExit: (n: string) => string;
  roundabout: string;
  turnSharp: (side: string) => string;
  turnSlight: (side: string) => string;
  turn: (side: string) => string;
  slight: (side: string) => string;
  keepFork: (side: string) => string;
  keep: (side: string) => string;
  mergeSide: (side: string) => string;
  merge: string;
  uturn: string;
  continueForward: string;
  continueWord: string;
  head: (cardinal: string) => string;
  arrived: string;
  arriveDestination: string;
  destinationOnSide: (side: string) => string;
  rerouting: string;
  onto: string;
  toward: string;
  thenWord: string;
  forMiles: (n: string) => string;
  leftWord: string;
  rightWord: string;
  onSide: (side: string) => string;
  cardinals: Record<string, string>;
  milesWord: string;
  mileWord: string;
  feetWord: string;
  truckStop: string;
  restArea: string;
  gasStation: string;
  weighStation: string;
  truckParking: string;
  statusUnavailable: string;
  openWord: string;
  closedWord: string;
  weighQuestion: (name: string) => string;
  lowBridgeAhead: string;
  lowBridge: string;
  clearance: string;
  urgent: string;
  welcomeTo: string;
  weatherAlert: string;
  reported: string;
  stopN: (n: string) => string;
  hazards: Record<string, string>;
}

const TABLES: Record<Exclude<SpeechLanguageCode, 'en'>, LangTable> = {
  es: {
    inHalfMile: 'En media milla, ',
    inOneMile: 'En una milla, ',
    inTwoMiles: 'En dos millas, ',
    inMiles: (n) => `En ${n} millas, `,
    inFeet: (n) => `En ${n} pies, `,
    in5Miles: 'en 5 millas',
    in1Mile: 'en 1 milla',
    takeExit: (n) => `tome la salida ${n}`,
    exitOnSide: (s) => `tome la salida a la ${s}`,
    rampOnSide: (s) => `tome la rampa a la ${s}`,
    ramp: 'tome la rampa',
    roundaboutExit: (n) => `en la rotonda, tome la salida ${n}`,
    roundabout: 'tome la rotonda',
    turnSharp: (s) => `gire bruscamente a la ${s}`,
    turnSlight: (s) => `gire ligeramente a la ${s}`,
    turn: (s) => `gire a la ${s}`,
    slight: (s) => `gire ligeramente a la ${s}`,
    keepFork: (s) => `manténgase a la ${s} en la bifurcación`,
    keep: (s) => `manténgase a la ${s}`,
    mergeSide: (s) => `incorpórese a la ${s}`,
    merge: 'incorpórese',
    uturn: 'haga un cambio de sentido',
    continueForward: 'siga recto',
    continueWord: 'siga',
    head: (c) => `vaya hacia el ${c}`,
    arrived: 'ha llegado a su destino',
    arriveDestination: 'llegue a su destino',
    destinationOnSide: (s) => `su destino está a la ${s}`,
    rerouting: 'Recalculando la ruta',
    onto: 'a',
    toward: 'hacia',
    thenWord: 'luego,',
    forMiles: (n) => `durante ${n} millas`,
    leftWord: 'izquierda',
    rightWord: 'derecha',
    onSide: (s) => `a la ${s}`,
    cardinals: {
      north: 'norte', south: 'sur', east: 'este', west: 'oeste',
      northeast: 'noreste', northwest: 'noroeste',
      southeast: 'sureste', southwest: 'suroeste',
    },
    milesWord: 'millas',
    mileWord: 'milla',
    feetWord: 'pies',
    truckStop: 'Parada de camiones',
    restArea: 'Área de descanso',
    gasStation: 'Gasolinera',
    weighStation: 'Estación de pesaje',
    truckParking: 'Estacionamiento de camiones',
    statusUnavailable: 'estado no disponible',
    openWord: 'abierta',
    closedWord: 'cerrada',
    weighQuestion: (name) =>
      `¿La estación de pesaje ${name} estaba abierta o cerrada?`,
    lowBridgeAhead: 'Puente bajo adelante',
    lowBridge: 'puente bajo',
    clearance: 'Altura libre',
    urgent: 'Urgente:',
    welcomeTo: 'Bienvenido a',
    weatherAlert: 'Alerta meteorológica:',
    reported: 'Reportado:',
    stopN: (n) => `Parada ${n}.`,
    hazards: {
      police: 'Policía reportada adelante',
      object: 'Objeto en la carretera adelante',
      accident: 'Accidente adelante',
      vehicle: 'Vehículo detenido adelante',
      construction: 'Obras adelante',
      hazard: 'Peligro adelante',
    },
  },
  ru: {
    inHalfMile: 'Через полмили, ',
    inOneMile: 'Через милю, ',
    inTwoMiles: 'Через две мили, ',
    inMiles: (n) => `Через ${n} мили, `,
    inFeet: (n) => `Через ${n} футов, `,
    in5Miles: 'через 5 миль',
    in1Mile: 'через 1 милю',
    takeExit: (n) => `сверните на съезде ${n}`,
    // The side argument arrives as the TURN word (налево /
    // направо, from sideOf); the place forms these phrases
    // need are слева / справа.
    exitOnSide: (s) => `сверните на съезд ${s === 'налево' ? 'слева' : 'справа'}`,
    rampOnSide: (s) => `сверните на съезд ${s === 'налево' ? 'слева' : 'справа'}`,
    ramp: 'сверните на съезд',
    roundaboutExit: (n) => `на круговом движении сверните на ${n} съезд`,
    roundabout: 'проезжайте круговое движение',
    turnSharp: (s) => `резко поверните ${s}`,
    turnSlight: (s) => `плавно поверните ${s}`,
    turn: (s) => `поверните ${s}`,
    slight: (s) => `плавно поверните ${s}`,
    keepFork: (s) => `на развилке держитесь ${s === 'налево' ? 'левее' : 'правее'}`,
    keep: (s) => `держитесь ${s === 'налево' ? 'левее' : 'правее'}`,
    mergeSide: (s) => `перестройтесь ${s === 'налево' ? 'левее' : 'правее'}`,
    merge: 'вливайтесь в движение',
    uturn: 'развернитесь',
    continueForward: 'продолжайте движение прямо',
    continueWord: 'продолжайте',
    head: (c) => `двигайтесь на ${c}`,
    arrived: 'вы прибыли в пункт назначения',
    arriveDestination: 'вы прибудете в пункт назначения',
    destinationOnSide: (s) =>
      `пункт назначения ${s === 'налево' ? 'слева' : 'справа'}`,
    rerouting: 'Перестраиваю маршрут',
    onto: 'на',
    toward: 'в сторону',
    thenWord: 'затем,',
    forMiles: (n) => `${n} мили`,
    leftWord: 'налево',
    rightWord: 'направо',
    onSide: (s) => s,
    cardinals: {
      north: 'север', south: 'юг', east: 'восток', west: 'запад',
      northeast: 'северо-восток', northwest: 'северо-запад',
      southeast: 'юго-восток', southwest: 'юго-запад',
    },
    milesWord: 'мили',
    mileWord: 'милю',
    feetWord: 'футов',
    truckStop: 'Стоянка для грузовиков',
    restArea: 'Зона отдыха',
    gasStation: 'Заправка',
    weighStation: 'Весовой контроль',
    truckParking: 'Парковка для грузовиков',
    statusUnavailable: 'статус недоступен',
    openWord: 'открыт',
    closedWord: 'закрыт',
    weighQuestion: (name) =>
      `Весовой контроль ${name} был открыт или закрыт?`,
    lowBridgeAhead: 'Впереди низкий мост',
    lowBridge: 'низкий мост',
    clearance: 'Высота',
    urgent: 'Срочно:',
    welcomeTo: 'Добро пожаловать в',
    weatherAlert: 'Предупреждение о погоде:',
    reported: 'Сообщение:',
    stopN: (n) => `Остановка ${n}.`,
    hazards: {
      police: 'Впереди полиция',
      object: 'Впереди препятствие на дороге',
      accident: 'Впереди авария',
      vehicle: 'Впереди остановившаяся машина',
      construction: 'Впереди дорожные работы',
      hazard: 'Впереди опасность',
    },
  },
  bg: {
    inHalfMile: 'След половин миля, ',
    inOneMile: 'След една миля, ',
    inTwoMiles: 'След две мили, ',
    inMiles: (n) => `След ${n} мили, `,
    inFeet: (n) => `След ${n} фута, `,
    in5Miles: 'след 5 мили',
    in1Mile: 'след 1 миля',
    takeExit: (n) => `вземете изход ${n}`,
    exitOnSide: (s) => `вземете изхода ${s}`,
    rampOnSide: (s) => `вземете рампата ${s}`,
    ramp: 'вземете рампата',
    roundaboutExit: (n) => `на кръговото вземете изход ${n}`,
    roundabout: 'минете през кръговото',
    turnSharp: (s) => `завийте рязко ${s}`,
    turnSlight: (s) => `завийте леко ${s}`,
    turn: (s) => `завийте ${s}`,
    slight: (s) => `завийте леко ${s}`,
    keepFork: (s) => `на разклона се дръжте ${s}`,
    keep: (s) => `дръжте се ${s}`,
    mergeSide: (s) => `включете се ${s}`,
    merge: 'включете се в движението',
    uturn: 'направете обратен завой',
    continueForward: 'продължете направо',
    continueWord: 'продължете',
    head: (c) => `движете се на ${c}`,
    arrived: 'пристигнахте на местоназначението',
    arriveDestination: 'пристигнете на местоназначението',
    destinationOnSide: (s) => `местоназначението ви е ${s}`,
    rerouting: 'Преизчисляване на маршрута',
    onto: 'на',
    toward: 'към',
    thenWord: 'след това,',
    forMiles: (n) => `за ${n} мили`,
    leftWord: 'наляво',
    rightWord: 'надясно',
    onSide: (s) => s,
    cardinals: {
      north: 'север', south: 'юг', east: 'изток', west: 'запад',
      northeast: 'североизток', northwest: 'северозапад',
      southeast: 'югоизток', southwest: 'югозапад',
    },
    milesWord: 'мили',
    mileWord: 'миля',
    feetWord: 'фута',
    truckStop: 'Спирка за камиони',
    restArea: 'Зона за отдих',
    gasStation: 'Бензиностанция',
    weighStation: 'Станция за теглене',
    truckParking: 'Паркинг за камиони',
    statusUnavailable: 'статусът е недостъпен',
    openWord: 'отворена',
    closedWord: 'затворена',
    weighQuestion: (name) =>
      `Станцията за теглене ${name} беше ли отворена или затворена?`,
    lowBridgeAhead: 'Нисък мост напред',
    lowBridge: 'нисък мост',
    clearance: 'Височина',
    urgent: 'Спешно:',
    welcomeTo: 'Добре дошли в',
    weatherAlert: 'Метеорологично предупреждение:',
    reported: 'Докладвано:',
    stopN: (n) => `Спирка ${n}.`,
    hazards: {
      police: 'Полиция напред',
      object: 'Обект на пътя напред',
      accident: 'Катастрофа напред',
      vehicle: 'Спряло превозно средство напред',
      construction: 'Ремонт на пътя напред',
      hazard: 'Опасност напред',
    },
  },
  it: {
    inHalfMile: 'Tra mezzo miglio, ',
    inOneMile: 'Tra un miglio, ',
    inTwoMiles: 'Tra due miglia, ',
    inMiles: (n) => `Tra ${n} miglia, `,
    inFeet: (n) => `Tra ${n} piedi, `,
    in5Miles: 'tra 5 miglia',
    in1Mile: 'tra 1 miglio',
    takeExit: (n) => `prendete l'uscita ${n}`,
    exitOnSide: (s) => `prendete l'uscita a ${s}`,
    rampOnSide: (s) => `prendete la rampa a ${s}`,
    ramp: 'prendete la rampa',
    roundaboutExit: (n) => `alla rotonda, prendete l'uscita ${n}`,
    roundabout: 'prendete la rotonda',
    turnSharp: (s) => `girate bruscamente a ${s}`,
    turnSlight: (s) => `girate leggermente a ${s}`,
    turn: (s) => `girate a ${s}`,
    slight: (s) => `girate leggermente a ${s}`,
    keepFork: (s) => `al bivio restate a ${s}`,
    keep: (s) => `restate a ${s}`,
    mergeSide: (s) => `unitevi a ${s}`,
    merge: 'unitevi al traffico',
    uturn: "fate un'inversione a U",
    continueForward: 'continuate dritto',
    continueWord: 'continuate',
    head: (c) => `andate verso ${c}`,
    arrived: 'siete arrivati a destinazione',
    arriveDestination: 'arrivate a destinazione',
    destinationOnSide: (s) => `la destinazione è a ${s}`,
    rerouting: 'Ricalcolo del percorso',
    onto: 'su',
    toward: 'verso',
    thenWord: 'poi,',
    forMiles: (n) => `per ${n} miglia`,
    leftWord: 'sinistra',
    rightWord: 'destra',
    onSide: (s) => `a ${s}`,
    cardinals: {
      north: 'nord', south: 'sud', east: 'est', west: 'ovest',
      northeast: 'nord-est', northwest: 'nord-ovest',
      southeast: 'sud-est', southwest: 'sud-ovest',
    },
    milesWord: 'miglia',
    mileWord: 'miglio',
    feetWord: 'piedi',
    truckStop: 'Area di sosta per camion',
    restArea: 'Area di sosta',
    gasStation: 'Stazione di servizio',
    weighStation: 'Stazione di pesatura',
    truckParking: 'Parcheggio camion',
    statusUnavailable: 'stato non disponibile',
    openWord: 'aperta',
    closedWord: 'chiusa',
    weighQuestion: (name) =>
      `La stazione di pesatura ${name} era aperta o chiusa?`,
    lowBridgeAhead: 'Ponte basso avanti',
    lowBridge: 'ponte basso',
    clearance: 'Altezza',
    urgent: 'Urgente:',
    welcomeTo: 'Benvenuti in',
    weatherAlert: 'Allerta meteo:',
    reported: 'Segnalato:',
    stopN: (n) => `Fermata ${n}.`,
    hazards: {
      police: 'Polizia segnalata avanti',
      object: 'Oggetto sulla strada avanti',
      accident: 'Incidente avanti',
      vehicle: 'Veicolo fermo avanti',
      construction: 'Lavori in corso avanti',
      hazard: 'Pericolo avanti',
    },
  },
  pa: {
    inHalfMile: 'ਅੱਧੇ ਮੀਲ ਬਾਅਦ, ',
    inOneMile: 'ਇੱਕ ਮੀਲ ਬਾਅਦ, ',
    inTwoMiles: 'ਦੋ ਮੀਲ ਬਾਅਦ, ',
    inMiles: (n) => `${n} ਮੀਲ ਬਾਅਦ, `,
    inFeet: (n) => `${n} ਫੁੱਟ ਬਾਅਦ, `,
    in5Miles: '5 ਮੀਲ ਬਾਅਦ',
    in1Mile: '1 ਮੀਲ ਬਾਅਦ',
    takeExit: (n) => `ਨਿਕਾਸ ${n} ਲਓ`,
    exitOnSide: (s) => `${s} ਵਾਲਾ ਨਿਕਾਸ ਲਓ`,
    rampOnSide: (s) => `${s} ਵਾਲਾ ਰੈਂਪ ਲਓ`,
    ramp: 'ਰੈਂਪ ਲਓ',
    roundaboutExit: (n) => `ਗੋਲ ਚੱਕਰ ਤੇ ਨਿਕਾਸ ${n} ਲਓ`,
    roundabout: 'ਗੋਲ ਚੱਕਰ ਲਓ',
    turnSharp: (s) => `ਤੇਜ਼ੀ ਨਾਲ ${s} ਮੁੜੋ`,
    turnSlight: (s) => `ਹਲਕਾ ${s} ਮੁੜੋ`,
    turn: (s) => `${s} ਮੁੜੋ`,
    slight: (s) => `ਹਲਕਾ ${s} ਮੁੜੋ`,
    keepFork: (s) => `ਫੋਰਕ ਤੇ ${s} ਰਹੋ`,
    keep: (s) => `${s} ਰਹੋ`,
    mergeSide: (s) => `${s} ਟ੍ਰੈਫਿਕ ਵਿੱਚ ਮਿਲੋ`,
    merge: 'ਟ੍ਰੈਫਿਕ ਵਿੱਚ ਮਿਲੋ',
    uturn: 'ਯੂ-ਟਰਨ ਲਓ',
    continueForward: 'ਸਿੱਧੇ ਜਾਰੀ ਰੱਖੋ',
    continueWord: 'ਜਾਰੀ ਰੱਖੋ',
    head: (c) => `${c} ਵੱਲ ਜਾਓ`,
    arrived: 'ਤੁਸੀਂ ਮੰਜ਼ਿਲ ਤੇ ਪਹੁੰਚ ਗਏ ਹੋ',
    arriveDestination: 'ਮੰਜ਼ਿਲ ਤੇ ਪਹੁੰਚੋ',
    destinationOnSide: (s) => `ਮੰਜ਼ਿਲ ${s} ਹੈ`,
    rerouting: 'ਰੂਟ ਦੁਬਾਰਾ ਬਣਾਇਆ ਜਾ ਰਿਹਾ ਹੈ',
    onto: 'ਤੇ',
    toward: 'ਵੱਲ',
    thenWord: 'ਫਿਰ,',
    forMiles: (n) => `${n} ਮੀਲ ਲਈ`,
    leftWord: 'ਖੱਬੇ',
    rightWord: 'ਸੱਜੇ',
    onSide: (s) => `${s} ਪਾਸੇ`,
    cardinals: {
      north: 'ਉੱਤਰ', south: 'ਦੱਖਣ', east: 'ਪੂਰਬ', west: 'ਪੱਛਮ',
      northeast: 'ਉੱਤਰ-ਪੂਰਬ', northwest: 'ਉੱਤਰ-ਪੱਛਮ',
      southeast: 'ਦੱਖਣ-ਪੂਰਬ', southwest: 'ਦੱਖਣ-ਪੱਛਮ',
    },
    milesWord: 'ਮੀਲ',
    mileWord: 'ਮੀਲ',
    feetWord: 'ਫੁੱਟ',
    truckStop: 'ਟਰੱਕ ਸਟਾਪ',
    restArea: 'ਆਰਾਮ ਸਥਾਨ',
    gasStation: 'ਪੈਟਰੋਲ ਪੰਪ',
    weighStation: 'ਤੋਲ ਕੇਂਦਰ',
    truckParking: 'ਟਰੱਕ ਪਾਰਕਿੰਗ',
    statusUnavailable: 'ਸਥਿਤੀ ਉਪਲਬਧ ਨਹੀਂ',
    openWord: 'ਖੁੱਲ੍ਹਾ',
    closedWord: 'ਬੰਦ',
    weighQuestion: (name) => `ਕੀ ${name} ਤੋਲ ਕੇਂਦਰ ਖੁੱਲ੍ਹਾ ਸੀ ਜਾਂ ਬੰਦ?`,
    lowBridgeAhead: 'ਅੱਗੇ ਨੀਵਾਂ ਪੁਲ',
    lowBridge: 'ਨੀਵਾਂ ਪੁਲ',
    clearance: 'ਉਚਾਈ',
    urgent: 'ਜ਼ਰੂਰੀ:',
    welcomeTo: 'ਜੀ ਆਇਆਂ ਨੂੰ',
    weatherAlert: 'ਮੌਸਮ ਚੇਤਾਵਨੀ:',
    reported: 'ਰਿਪੋਰਟ:',
    stopN: (n) => `ਸਟਾਪ ${n}.`,
    hazards: {
      police: 'ਅੱਗੇ ਪੁਲਿਸ',
      object: 'ਅੱਗੇ ਸੜਕ ਤੇ ਚੀਜ਼',
      accident: 'ਅੱਗੇ ਹਾਦਸਾ',
      vehicle: 'ਅੱਗੇ ਰੁਕੀ ਗੱਡੀ',
      construction: 'ਅੱਗੇ ਸੜਕ ਦਾ ਕੰਮ',
      hazard: 'ਅੱਗੇ ਖਤਰਾ',
    },
  },
  pl: {
    inHalfMile: 'Za pół mili, ',
    inOneMile: 'Za milę, ',
    inTwoMiles: 'Za dwie mile, ',
    inMiles: (n) => `Za ${n} mili, `,
    inFeet: (n) => `Za ${n} stóp, `,
    in5Miles: 'za 5 mil',
    in1Mile: 'za 1 milę',
    takeExit: (n) => `zjedź zjazdem ${n}`,
    exitOnSide: (s) => `zjedź zjazdem ${s}`,
    rampOnSide: (s) => `zjedź zjazdem ${s}`,
    ramp: 'zjedź zjazdem',
    roundaboutExit: (n) => `na rondzie zjedź zjazdem ${n}`,
    roundabout: 'przejedź rondo',
    turnSharp: (s) => `skręć ostro ${s}`,
    turnSlight: (s) => `skręć lekko ${s}`,
    turn: (s) => `skręć ${s}`,
    slight: (s) => `skręć lekko ${s}`,
    keepFork: (s) => `na rozwidleniu trzymaj się ${s}`,
    keep: (s) => `trzymaj się ${s}`,
    mergeSide: (s) => `włącz się ${s}`,
    merge: 'włącz się do ruchu',
    uturn: 'zawróć',
    continueForward: 'jedź dalej prosto',
    continueWord: 'jedź dalej',
    head: (c) => `kieruj się na ${c}`,
    arrived: 'dojechałeś do celu',
    arriveDestination: 'dojedź do celu',
    destinationOnSide: (s) => `cel jest ${s}`,
    rerouting: 'Przeliczam trasę',
    onto: 'w',
    toward: 'w kierunku',
    thenWord: 'potem,',
    forMiles: (n) => `przez ${n} mili`,
    leftWord: 'w lewo',
    rightWord: 'w prawo',
    onSide: (s) => (s === 'w lewo' ? 'po lewej stronie' : 'po prawej stronie'),
    cardinals: {
      north: 'północ', south: 'południe', east: 'wschód', west: 'zachód',
      northeast: 'północny wschód', northwest: 'północny zachód',
      southeast: 'południowy wschód', southwest: 'południowy zachód',
    },
    milesWord: 'mile',
    mileWord: 'milę',
    feetWord: 'stóp',
    truckStop: 'Postój dla ciężarówek',
    restArea: 'Miejsce odpoczynku',
    gasStation: 'Stacja paliw',
    weighStation: 'Stacja ważenia',
    truckParking: 'Parking dla ciężarówek',
    statusUnavailable: 'status niedostępny',
    openWord: 'otwarta',
    closedWord: 'zamknięta',
    weighQuestion: (name) =>
      `Czy stacja ważenia ${name} była otwarta czy zamknięta?`,
    lowBridgeAhead: 'Niski most przed tobą',
    lowBridge: 'niski most',
    clearance: 'Wysokość',
    urgent: 'Pilne:',
    welcomeTo: 'Witamy w',
    weatherAlert: 'Alert pogodowy:',
    reported: 'Zgłoszono:',
    stopN: (n) => `Przystanek ${n}.`,
    hazards: {
      police: 'Policja przed tobą',
      object: 'Obiekt na drodze przed tobą',
      accident: 'Wypadek przed tobą',
      vehicle: 'Zatrzymany pojazd przed tobą',
      construction: 'Roboty drogowe przed tobą',
      hazard: 'Niebezpieczeństwo przed tobą',
    },
  },
  uk: {
    inHalfMile: 'Через пів милі, ',
    inOneMile: 'Через милю, ',
    inTwoMiles: 'Через дві милі, ',
    inMiles: (n) => `Через ${n} милі, `,
    inFeet: (n) => `Через ${n} футів, `,
    in5Miles: 'через 5 миль',
    in1Mile: 'через 1 милю',
    takeExit: (n) => `зверніть на з'їзд ${n}`,
    exitOnSide: (s) => `зверніть на з'їзд ${s}`,
    rampOnSide: (s) => `зверніть на з'їзд ${s}`,
    ramp: "зверніть на з'їзд",
    roundaboutExit: (n) => `на кільці зверніть на з'їзд ${n}`,
    roundabout: 'проїжджайте кільце',
    turnSharp: (s) => `різко поверніть ${s}`,
    turnSlight: (s) => `плавно поверніть ${s}`,
    turn: (s) => `поверніть ${s}`,
    slight: (s) => `плавно поверніть ${s}`,
    keepFork: (s) => `на розвилці тримайтеся ${s === 'ліворуч' ? 'лівіше' : 'правіше'}`,
    keep: (s) => `тримайтеся ${s === 'ліворуч' ? 'лівіше' : 'правіше'}`,
    mergeSide: (s) => `перелаштуйтеся ${s === 'ліворуч' ? 'лівіше' : 'правіше'}`,
    merge: 'вливайтеся в рух',
    uturn: 'розверніться',
    continueForward: 'продовжуйте рух прямо',
    continueWord: 'продовжуйте',
    head: (c) => `рухайтеся на ${c}`,
    arrived: 'ви прибули до пункту призначення',
    arriveDestination: 'ви прибудете до пункту призначення',
    destinationOnSide: (s) => `пункт призначення ${s}`,
    rerouting: 'Перебудовую маршрут',
    onto: 'на',
    toward: 'у напрямку',
    thenWord: 'потім,',
    forMiles: (n) => `ще ${n} милі`,
    leftWord: 'ліворуч',
    rightWord: 'праворуч',
    onSide: (s) => s,
    cardinals: {
      north: 'північ', south: 'південь', east: 'схід', west: 'захід',
      northeast: 'північний схід', northwest: 'північний захід',
      southeast: 'південний схід', southwest: 'південний захід',
    },
    milesWord: 'милі',
    mileWord: 'милю',
    feetWord: 'футів',
    truckStop: 'Стоянка для вантажівок',
    restArea: 'Зона відпочинку',
    gasStation: 'Заправка',
    weighStation: 'Ваговий контроль',
    truckParking: 'Парковка для вантажівок',
    statusUnavailable: 'статус недоступний',
    openWord: 'відкритий',
    closedWord: 'закритий',
    weighQuestion: (name) =>
      `Ваговий контроль ${name} був відкритий чи закритий?`,
    lowBridgeAhead: 'Попереду низький міст',
    lowBridge: 'низький міст',
    clearance: 'Висота',
    urgent: 'Терміново:',
    welcomeTo: 'Ласкаво просимо до',
    weatherAlert: 'Попередження про погоду:',
    reported: 'Повідомлено:',
    stopN: (n) => `Зупинка ${n}.`,
    hazards: {
      police: 'Попереду поліція',
      object: "Попереду об'єкт на дорозі",
      accident: 'Попереду аварія',
      vehicle: 'Попереду зупинений транспорт',
      construction: 'Попереду дорожні роботи',
      hazard: 'Попереду небезпека',
    },
  },
};

function sideOf(word: string, t: LangTable): string {
  return word.toLowerCase() === 'left' ? t.leftWord : t.rightWord;
}

function buildRules(t: LangTable): Rule[] {
  const rules: Rule[] = [
    // Whole-template rules first.
    [
      /^Did you pass the (.+?) weigh station open or closed\??$/i,
      (m) => t.weighQuestion(m[1]),
    ],
    [/^Rerouting\.?$/i, () => t.rerouting],
    [/^You have arrived\.?$/i, () => `${t.arrived}.`],
    // Ladder distance prefixes.
    [/^In half a mile, /i, () => t.inHalfMile],
    [/^In one mile, /i, () => t.inOneMile],
    [/^In two miles, /i, () => t.inTwoMiles],
    [/^In ([\d.]+) miles, /i, (m) => t.inMiles(m[1])],
    [/^In ([\d,]+) (?:feet|ft), /i, (m) => t.inFeet(m[1])],
    // Maneuver phrases.
    [
      /at the roundabout, take the (\d+)(?:st|nd|rd|th) exit/i,
      (m) => t.roundaboutExit(m[1]),
    ],
    [/\btake the roundabout\b/i, () => t.roundabout],
    [/\btake exit (\d+)\b/i, (m) => t.takeExit(m[1])],
    [
      /\btake the exit on the (left|right)\b/i,
      (m) => t.exitOnSide(sideOf(m[1], t)),
    ],
    [
      /\btake the ramp on the (left|right)\b/i,
      (m) => t.rampOnSide(sideOf(m[1], t)),
    ],
    [/\btake the ramp\b/i, () => t.ramp],
    [
      /\bturn sharp (left|right)\b/i,
      (m) => t.turnSharp(sideOf(m[1], t)),
    ],
    [
      /\bturn slightly (left|right)\b/i,
      (m) => t.turnSlight(sideOf(m[1], t)),
    ],
    [/\bturn (left|right)\b/i, (m) => t.turn(sideOf(m[1], t))],
    [/\bslight (left|right)\b/i, (m) => t.slight(sideOf(m[1], t))],
    [
      /\bkeep (left|right) at the fork\b/i,
      (m) => t.keepFork(sideOf(m[1], t)),
    ],
    [/\bkeep (left|right)\b/i, (m) => t.keep(sideOf(m[1], t))],
    [/\bmerge (left|right)\b/i, (m) => t.mergeSide(sideOf(m[1], t))],
    [/\bmerge\b/i, () => t.merge],
    [/\bmake a u-turn\b/i, () => t.uturn],
    [/\bu-turn\b/i, () => t.uturn],
    [/\bcontinue forward\b/i, () => t.continueForward],
    [/\bcontinue straight\b/i, () => t.continueForward],
    [/\bcontinue\b/i, () => t.continueWord],
    [
      /\bhead (northeast|northwest|southeast|southwest|north|south|east|west)\b/i,
      (m) => t.head(t.cardinals[m[1].toLowerCase()] ?? m[1]),
    ],
    [/\barrive at your destination\b/i, () => t.arriveDestination],
    [
      /\byour destination is on the (left|right)\b/i,
      (m) => t.destinationOnSide(sideOf(m[1], t)),
    ],
    [/\byou have arrived\b/i, () => t.arrived],
    // Distance fragments anywhere else in the utterance.
    [/\bin 5 miles\b/i, () => t.in5Miles],
    [/\bin 1 mile\b/i, () => t.in1Mile],
    [/\bin half a mile\b/i, () => t.inHalfMile.trim().replace(/,$/, '')],
    [/\bfor ([\d.]+) miles?\b/i, (m) => t.forMiles(m[1])],
    [/\bin ([\d.]+) miles?\b/i, (m) => t.inMiles(m[1]).replace(/,$/, '')],
    [/\bin ([\d,]+) (?:feet|ft)\b/i, (m) => t.inFeet(m[1]).replace(/,$/, '')],
    // App alert templates.
    [/\bTruck stop\b/i, () => t.truckStop],
    [/\bRest area\b/i, () => t.restArea],
    [/\bGas station\b/i, () => t.gasStation],
    [/\bWeigh station\b/i, () => t.weighStation],
    [/\bTruck parking\b/i, () => t.truckParking],
    [/\bstatus unavailable\b/i, () => t.statusUnavailable],
    [/\bLow bridge ahead\b/i, () => t.lowBridgeAhead],
    [/\blow bridge\b/i, () => t.lowBridge],
    [/\bClearance\b/i, () => t.clearance],
    [/\bUrgent:/i, () => t.urgent],
    [/\bWelcome to\b/i, () => t.welcomeTo],
    [/\bWeather alert:/i, () => t.weatherAlert],
    [/\bReported:/i, () => t.reported],
    [/\bStop (\d+)\./i, (m) => t.stopN(m[1])],
    [/— open\b/i, () => `— ${t.openWord}`],
    [/— closed\b/i, () => `— ${t.closedWord}`],
    // Hazard labels.
    [/\bPolice reported ahead\b/i, () => t.hazards.police],
    [/\bObject in the road ahead\b/i, () => t.hazards.object],
    [/\bAccident ahead\b/i, () => t.hazards.accident],
    [/\bStopped vehicle ahead\b/i, () => t.hazards.vehicle],
    [/\bConstruction ahead\b/i, () => t.hazards.construction],
    [/\bHazard ahead\b/i, () => t.hazards.hazard],
    // Connective tissue — after every phrase that already
    // consumed its own side words.
    [/\bthen,\s*/i, () => `${t.thenWord} `],
    [/\btoward(s)?\b/i, () => t.toward],
    [/\bonto\b/i, () => t.onto],
    [
      /\bon the (left|right)\b/i,
      (m) => t.onSide(sideOf(m[1], t)),
    ],
    // Bare units, last.
    [/\bmiles\b/i, () => t.milesWord],
    [/\bmile\b/i, () => t.mileWord],
    [/\bfeet\b/i, () => t.feetWord],
  ];
  return rules;
}

const RULES: Partial<Record<SpeechLanguageCode, Rule[]>> = {};
for (const code of Object.keys(TABLES) as Exclude<
  SpeechLanguageCode,
  'en'
>[]) {
  RULES[code] = buildRules(TABLES[code]);
}

// Translate one composed English utterance into the picked
// spoken language. English returns the text untouched. The
// first letter is re-capitalized (the phrase replacements
// are mid-sentence forms; TTS barely cares, but the
// diagnostics' last-spoken line reads better this way).
export function translateSpokenText(
  text: string,
  code: SpeechLanguageCode,
): string {
  if (code === 'en') return text;
  const rules = RULES[code];
  if (!rules) return text;
  let out = text;
  for (const [pattern, replacement] of rules) {
    out = out.replace(pattern, (match, ...rest) => {
      if (typeof replacement === 'string') {
        // Rebuild $1-style groups for string replacements.
        return replacement.replace(/\$(\d+)/g, (_, n) =>
          String(rest[Number(n) - 1] ?? ''),
        );
      }
      const groups: string[] = rest.slice(0, -2).map((g) => String(g ?? ''));
      const m = Object.assign([match], groups) as unknown as RegExpMatchArray;
      return replacement(m);
    });
  }
  return out.length > 0 ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}
