export const TRACTATE_CHAPTERS: Record<string, number> = {
  // Zeraim
  "ברכות": 9, "פאה": 8, "דמאי": 7, "כלאים": 9, "שביעית": 10, "תרומות": 11, "מעשרות": 5, "מעשר שני": 5, "חלה": 4, "ערלה": 3, "ביכורים": 3,
  // Moed
  "שבת": 24, "עירובין": 10, "פסחים": 10, "שקלים": 8, "יומא": 8, "סוכה": 5, "ביצה": 5, "ראש השנה": 4, "תענית": 4, "מגילה": 4, "מועד קטן": 3, "חגיגה": 3,
  // Nashim
  "יבמות": 16, "כתובות": 13, "נדרים": 11, "נזיר": 9, "סוטה": 9, "גיטין": 9, "קידושין": 4,
  // Nezikin
  "בבא קמא": 10, "בבא מציעא": 10, "בבא בתרא": 10, "סנהדרין": 11, "מכות": 3, "שבועות": 8, "עדויות": 8, "עבודה זרה": 5, "אבות": 6, "הוריות": 3,
  // Kodashim
  "זבחים": 14, "מנחות": 13, "חולין": 12, "בכורות": 9, "ערכין": 9, "תמורה": 7, "כריתות": 6, "מעילה": 6, "תמיד": 7, "מידות": 5, "קינים": 3,
  // Tohorot
  "כלים": 30, "אהלות": 18, "נגעים": 14, "פרה": 12, "טהרות": 10, "מקואות": 10, "נידה": 10, "מכשירין": 6, "זבים": 5, "טבול יום": 4, "ידים": 4, "עוקצין": 3
};

// The 6 Sedarim (Orders)
export const SEDARIM = [
  {
    name: "סדר זרעים",
    tractates: ["ברכות", "פאה", "דמאי", "כלאים", "שביעית", "תרומות", "מעשרות", "מעשר שני", "חלה", "ערלה", "ביכורים"]
  },
  {
    name: "סדר מועד",
    tractates: ["שבת", "עירובין", "פסחים", "שקלים", "יומא", "סוכה", "ביצה", "ראש השנה", "תענית", "מגילה", "מועד קטן", "חגיגה"]
  },
  {
    name: "סדר נשים",
    tractates: ["יבמות", "כתובות", "נדרים", "נזיר", "סוטה", "גיטין", "קידושין"]
  },
  {
    name: "סדר נזיקין",
    tractates: ["בבא קמא", "בבא מציעא", "בבא בתרא", "סנהדרין", "מכות", "שבועות", "עדויות", "עבודה זרה", "אבות", "הוריות"]
  },
  {
    name: "סדר קדשים",
    tractates: ["זבחים", "מנחות", "חולין", "בכורות", "ערכין", "תמורה", "כריתות", "מעילה", "תמיד", "מידות", "קינים"]
  },
  {
    name: "סדר טהרות",
    tractates: ["כלים", "אהלות", "נגעים", "פרה", "טהרות", "מקואות", "נידה", "מכשירין", "זבים", "טבול יום", "ידים", "עוקצין"]
  }
];

export const SEFARIA_NAMES: Record<string, string> = {
  // Zeraim
  "ברכות": "Berakhot", "פאה": "Peah", "דמאי": "Demai", "כלאים": "Kilayim", "שביעית": "Sheviit", "תרומות": "Terumot", "מעשרות": "Maasrot", "מעשר שני": "Maaser_Sheni", "חלה": "Challah", "ערלה": "Orlah", "ביכורים": "Bikkurim",
  // Moed
  "שבת": "Shabbat", "עירובין": "Eruvin", "פסחים": "Pesachim", "שקלים": "Shekalim", "יומא": "Yoma", "סוכה": "Sukkah", "ביצה": "Beitzah", "ראש השנה": "Rosh_Hashanah", "תענית": "Taanit", "מגילה": "Megillah", "מועד קטן": "Moed_Katan", "חגיגה": "Chagigah",
  // Nashim
  "יבמות": "Yevamot", "כתובות": "Ketubot", "נדרים": "Nedarim", "נזיר": "Nazir", "סוטה": "Sotah", "גיטין": "Gittin", "קידושין": "Kiddushin",
  // Nezikin
  "בבא קמא": "Bava_Kamma", "בבא מציעא": "Bava_Metzia", "בבא בתרא": "Bava_Batra", "סנהדרין": "Sanhedrin", "מכות": "Makkot", "שבועות": "Shevuot", "עדויות": "Eduyot", "עבודה זרה": "Avodah_Zarah", "אבות": "Avot", "הוריות": "Horayot",
  // Kodashim
  "זבחים": "Zevachim", "מנחות": "Menachot", "חולין": "Chullin", "בכורות": "Bekhorot", "ערכין": "Arakhin", "תמורה": "Temurah", "כריתות": "Keritot", "מעילה": "Meilah", "תמיד": "Tamid", "מידות": "Middot", "קינים": "Kinnim",
  // Tohorot
  "כלים": "Kelim", "אהלות": "Oholot", "נגעים": "Negaim", "פרה": "Parah", "טהרות": "Tahorot", "מקואות": "Mikvaot", "נידה": "Niddah", "מכשירין": "Makhshirin", "זבים": "Zavim", "טבול יום": "Tevul_Yom", "ידים": "Yadayim", "עוקצין": "Oktzin"
};

// Helper to convert chapter index (0-based) to Hebrew letter (e.g. 0 -> 'א', 1 -> 'ב')
export function getHebrewChapter(num: number): string {
  const letters = ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט", "י", "יא", "יב", "יג", "יד", "טו", "טז", "יז", "יח", "יט", "כ", "כא", "כב", "כג", "כד", "כה", "כו", "כז", "כח", "כט", "ל"];
  return letters[num] || (num + 1).toString();
}

export type CommentaryKey = 'kehati' | 'bartenura' | 'rambam' | 'tosafot';

export function getSefariaCommentaryBook(commentator: string, sefariaTractateName: string): string {
  if (sefariaTractateName === 'Avot') {
    return `${commentator}_on_Pirkei_Avot`;
  }
  if (commentator === 'Kehati' && sefariaTractateName === 'Taanit') {
    return "Kehati_on_Mishnah_Ta'anit";
  }
  return `${commentator}_on_Mishnah_${sefariaTractateName}`;
}

export function normalizeSefariaCommentary(he: unknown, mishnaCount: number): string[][] {
  if (!Array.isArray(he) || he.length === 0) return [];
  if (mishnaCount === 1 && !Array.isArray(he[0])) {
    return [he as string[]];
  }
  return he.map((item) => (Array.isArray(item) ? item : item ? [String(item)] : []));
}
