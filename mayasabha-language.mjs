import {title, titleScript, titleSubtitle} from './kootneeti-roles.mjs';

export const mayasabhaLanguages = {
  en: {
    name: 'English', title, subtitle: titleSubtitle, rulebook: 'Rulebook',
    pitch: 'Protect the sacred lights. Read the room. Find the leaders before the court goes dark.',
    play: 'Play Mayasabha', start: 'Start here', deck: 'Character deck', win: 'How to win', examples: 'Edge cases',
  },
  mr: {
    name: 'मराठी', title: titleScript, subtitle: 'भ्रमांचा राजप्रासाद', rulebook: 'नियमपुस्तिका',
    pitch: 'पवित्र ज्योती जपा. दरबारातील संकेत ओळखा. अंधार पसरण्याआधी कटाचे नेते शोधा.',
    play: 'मयसभा खेळा', start: 'सुरुवात करा', deck: 'पात्रपत्रे', win: 'विजयाचे नियम', examples: 'उदाहरणे',
    factions: {council: 'राज्यसभा', circle: 'कौरवांचा कट', independent: 'स्वतंत्र'},
  },
  hi: {
    name: 'हिन्दी', title: titleScript, subtitle: 'भ्रमों का राजप्रासाद', rulebook: 'नियम-पुस्तिका',
    pitch: 'पवित्र ज्योतियाँ बचाएँ। दरबार के संकेत समझें। अँधेरा छाने से पहले षड्यंत्र के नेताओं को खोजें।',
    play: 'मयसभा खेलें', start: 'शुरुआत करें', deck: 'पात्रपत्र', win: 'जीत के नियम', examples: 'उदाहरण',
    factions: {council: 'राज्यसभा', circle: 'कौरव षड्यंत्र', independent: 'स्वतंत्र'},
  },
  sa: {
    name: 'संस्कृतम्', title: titleScript, subtitle: 'भ्रमप्रासादः', rulebook: 'नियमपुस्तिका',
    pitch: 'पवित्राः ज्योतीः रक्षतु। सभायाः सङ्केतान् लक्षयतु। अन्धकारात् पूर्वं गूढनेतॄन् अन्विष्यतु।',
    play: 'मयसभां क्रीडतु', start: 'आरम्भः', deck: 'पात्रपत्राणि', win: 'विजयनियमाः', examples: 'उदाहरणानि',
    factions: {council: 'राज्यसभा', circle: 'कौरवगूढमन्त्रः', independent: 'स्वतन्त्रपक्षः'},
  },
};

export function mayasabhaLanguage(requested, preferred) {
  if (Object.hasOwn(mayasabhaLanguages, requested)) return requested;
  return Object.hasOwn(mayasabhaLanguages, preferred) ? preferred : 'en';
}

export function mayasabhaGuidePath(language) {
  return language === 'en' ? '/mayasabha-guide' : `/mayasabha-guide/${language}`;
}
