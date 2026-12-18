import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import { messages } from "./languages";

i18n.on("languageChanged", () => {
	document.documentElement.lang = i18n.resolvedLanguage || "id";
});

i18n.use(LanguageDetector).init({
	debug: false,
	defaultNS: ["translations"],
	detection: { order: ["querystring", "cookie", "localStorage", "sessionStorage"] },
	supportedLngs: Object.keys(messages),
	nonExplicitSupportedLngs: true,
	fallbackLng: { en: [], es: ["en"], pt: ["en"], default: ["id", "en"] },
	ns: ["translations"],
	resources: messages,
});

export { i18n };
