// Message templates. {student} and {parent} are filled in per recipient on the device, so names never go to the AI.
export const TEMPLATES = ["homework", "reminder", "test", "holiday", "worksheet", "appreciation", "free_text"] as const;
export type TemplateKey = (typeof TEMPLATES)[number];
export type MsgLang = "en" | "hi" | "both";

export const TEMPLATE_INFO: Record<TemplateKey, { label: string; emoji: string; hint: string; en: string; hi: string }> = {
  homework: { label: "Homework", emoji: "📚", hint: "Subject, what to do, due date",
    en: "Dear Parents,\nToday's homework for Class 6:\n• Subject: \n• Work: \n• Submit by: \nPlease help your child complete it neatly. Thank you!",
    hi: "आदरणीय अभिभावक,\nकक्षा 6 का आज का गृहकार्य:\n• विषय: \n• कार्य: \n• जमा करने की तिथि: \nकृपया बच्चे को साफ़-सुथरा काम पूरा करने में मदद करें। धन्यवाद!" },
  reminder: { label: "Reminder", emoji: "⏰", hint: "What to remember and when",
    en: "Dear Parents,\nGentle reminder: \nThank you for your support.",
    hi: "आदरणीय अभिभावक,\nविनम्र याद दिलाना: \nआपके सहयोग के लिए धन्यवाद।" },
  test: { label: "Test announcement", emoji: "📝", hint: "Subject, date, chapters, marks",
    en: "Dear Parents,\nA test is planned for Class 6.\n• Subject: \n• Date: \n• Chapters: \n• Marks: \nPlease help your child revise. All the best!",
    hi: "आदरणीय अभिभावक,\nकक्षा 6 की परीक्षा होगी।\n• विषय: \n• तिथि: \n• अध्याय: \n• अंक: \nकृपया बच्चे को दोहराने में मदद करें। शुभकामनाएँ!" },
  holiday: { label: "Holiday notice", emoji: "🏖️", hint: "Dates and reason",
    en: "Dear Parents,\nThe school will remain closed on  for . Classes resume on .\nRegards, Class 6 team",
    hi: "आदरणीय अभिभावक,\n को  के कारण विद्यालय बंद रहेगा। कक्षाएँ  से फिर शुरू होंगी।\nसादर, कक्षा 6 टीम" },
  worksheet: { label: "Worksheet share", emoji: "📄", hint: "Which worksheet and what to do",
    en: "Dear Parents,\nPlease find today's worksheet attached. Ask your child to solve it and bring it to class by .\nThank you!",
    hi: "आदरणीय अभिभावक,\nआज की वर्कशीट संलग्न है। कृपया बच्चे से इसे हल करवाकर  तक कक्षा में लाने को कहें।\nधन्यवाद!" },
  appreciation: { label: "Appreciation", emoji: "🌟", hint: "What the child did well",
    en: "Dear {parent},\nWe are happy to share that {student} did very well in . Keep encouraging! 🌟\nRegards, Class 6 team",
    hi: "आदरणीय {parent},\nहमें यह बताते हुए खुशी है कि {student} ने  में बहुत अच्छा किया। प्रोत्साहन जारी रखें! 🌟\nसादर, कक्षा 6 टीम" },
  free_text: { label: "Free text", emoji: "💬", hint: "Anything", en: "", hi: "" },
};

export function defaultBody(t: TemplateKey, lang: MsgLang) {
  const i = TEMPLATE_INFO[t];
  return lang === "both" ? [i.en, i.hi].filter(Boolean).join("\n\n") : i[lang];
}

export function fillFor(body: string, s?: { name?: string | null; parent_name?: string | null }) {
  return body.replace(/\{student\}/g, s?.name?.split(" ")[0] ?? "your child").replace(/\{parent\}/g, s?.parent_name ?? "Parent");
}

/** Normalise an Indian number for wa.me: digits only, add 91 to bare 10-digit mobiles. */
export function waNumber(raw?: string | null) {
  const d = (raw ?? "").replace(/\D/g, "");
  if (d.length === 10) return "91" + d;
  return d.length >= 11 ? d : null;
}
