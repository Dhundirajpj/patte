import {title, titleScript, titleSubtitle} from './kootneeti-roles.mjs';

export const mayasabhaLanguages = {
  en: {
    name: 'English', title, subtitle: titleSubtitle, rulebook: 'Rulebook',
    pdf: '/Mayasabha-Rulebook-English.pdf', download: 'Download rulebook (PDF)', close: 'Close', protect: 'Protect a player',
    pitch: 'Protect the sacred lights. Read the room. Find the leaders before the court goes dark.',
    chapter: 'The Pact of the Lamps', story: 'In Maya’s hall, stone looks like water and every flame has a reflection. A fragile truce keeps the doors open. The Council guards the Jyoti, the Conspiracy works in the dark, and the guests keep their allegiances secret.',
    play: 'Play Mayasabha', start: 'Start here', deck: 'Character deck', win: 'How to win', examples: 'Edge cases',
  },
  mr: {
    name: 'मराठी', title: titleScript, subtitle: 'भ्रमांचा राजप्रासाद', rulebook: 'नियमपुस्तिका',
    pdf: '/Mayasabha-Rulebook-Marathi.pdf', download: 'नियमपुस्तिका (PDF)', close: 'बंद करा', protect: 'खेळाडूचे रक्षण करा',
    pitch: 'पवित्र ज्योती जपा. दरबारातील संकेत ओळखा. अंधार पसरण्याआधी कटाचे नेते शोधा.',
    chapter: 'ज्योतींची शपथ', story: 'मयाच्या सभेत दगड पाण्यासारखा भासतो आणि प्रत्येक ज्योतीचे प्रतिबिंब पडते. नाजूक तहामुळे सभेची दारे उघडी आहेत. राज्यसभा ज्योती जपते, कौरव अंधारात कट रचतात आणि अतिथी आपली बाजू गुप्त ठेवतात.',
    play: 'मयसभा खेळा', start: 'सुरुवात करा', deck: 'पात्रपत्रे', win: 'विजयाचे नियम', examples: 'उदाहरणे',
    factions: {council: 'राज्यसभा', circle: 'कौरवांचा कट', external: 'अतिथी (गुप्त पक्ष)'},
  },
  hi: {
    name: 'हिन्दी', title: titleScript, subtitle: 'भ्रमों का राजप्रासाद', rulebook: 'नियम-पुस्तिका',
    pdf: '/Mayasabha-Rulebook-Hindi.pdf', download: 'नियमपुस्तिका (PDF)', close: 'बंद करें', protect: 'खिलाड़ी की रक्षा करें',
    pitch: 'पवित्र ज्योतियाँ बचाएँ। दरबार के संकेत समझें। अँधेरा छाने से पहले षड्यंत्र के नेताओं को खोजें।',
    chapter: 'ज्योतियों की शपथ', story: 'मय के सभागृह में पत्थर पानी जैसा दिखता है और हर ज्योति का प्रतिबिंब पड़ता है। एक नाज़ुक संधि ने दरवाज़े खुले रखे हैं। राज्यसभा ज्योतियाँ बचाती है, षड्यंत्र अँधेरे में चलता है और अतिथि अपना पक्ष गुप्त रखते हैं।',
    play: 'मयसभा खेलें', start: 'शुरुआत करें', deck: 'पात्रपत्र', win: 'जीत के नियम', examples: 'उदाहरण',
    factions: {council: 'राज्यसभा', circle: 'कौरव षड्यंत्र', external: 'अतिथि (गुप्त पक्ष)'},
  },
  sa: {
    name: 'संस्कृतम्', title: titleScript, subtitle: 'भ्रमप्रासादः', rulebook: 'नियमपुस्तिका',
    pdf: '/Mayasabha-Rulebook-Sanskrit.pdf', download: 'नियमपुस्तिका (PDF)', close: 'पिधत्तु', protect: 'क्रीडकं रक्षतु',
    pitch: 'पवित्राः ज्योतीः रक्षतु। सभायाः सङ्केतान् लक्षयतु। अन्धकारात् पूर्वं गूढनेतॄन् अन्विष्यतु।',
    chapter: 'ज्योतिषां प्रतिज्ञा', story: 'मयस्य सभायां शिला जलमिव दृश्यते। प्रत्येकस्याः ज्योतेः प्रतिबिम्बम् अस्ति। सन्धिना सभाद्वाराणि उद्घाटितानि। राज्यसभा ज्योतीः रक्षति, कौरवाः तमसि गूढमन्त्रं कुर्वन्ति, अतिथयः स्वपक्षं गोपयन्ति।',
    play: 'मयसभां क्रीडतु', start: 'आरम्भः', deck: 'पात्रपत्राणि', win: 'विजयनियमाः', examples: 'उदाहरणानि',
    factions: {council: 'राज्यसभा', circle: 'कौरवगूढमन्त्रः', external: 'अतिथिः (गुप्तपक्षः)'},
  },
};

export function mayasabhaLanguage(requested, preferred) {
  if (Object.hasOwn(mayasabhaLanguages, requested)) return requested;
  return Object.hasOwn(mayasabhaLanguages, preferred) ? preferred : 'en';
}

export function mayasabhaGuidePath(language) {
  return language === 'en' ? '/mayasabha-guide' : `/mayasabha-guide/${language}`;
}
