/**
 * Daily quiz bank. Every question is answered directly by the Quran verse
 * cited in `source`, so the quiz never states anything unsourced. One
 * question is shown per local calendar day, cycling through the bank.
 *
 * To add a question: keep it answerable from the cited verse alone, and keep
 * `correct` pointing at the right letter.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

export interface QuizAnswer {
  letter: "A" | "B" | "C" | "D";
  text: string;
}

export interface QuizQuestion {
  question: string;
  answers: QuizAnswer[];
  correct: QuizAnswer["letter"];
  explanation: string;
  source: string;
}

const q = (
  question: string,
  options: [string, string, string, string],
  correct: QuizAnswer["letter"],
  explanation: string,
  source: string
): QuizQuestion => ({
  question,
  answers: (["A", "B", "C", "D"] as const).map((letter, i) => ({ letter, text: options[i] })),
  correct,
  explanation,
  source,
});

export const QUIZ_BANK: QuizQuestion[] = [
  q("Allah parted the sea for which prophet?", ["Prophet Isa", "Prophet Nuh", "Prophet Musa", "Prophet Ibrahim"], "C",
    "Allah inspired Musa to strike the sea with his staff, and it parted.", "Quran 26:63"),
  q("Which prophet was swallowed by a great fish?", ["Prophet Yunus", "Prophet Yusuf", "Prophet Ayyub", "Prophet Lut"], "A",
    "Yunus was swallowed by the fish and glorified Allah until he was released.", "Quran 37:139–144"),
  q("Which prophet was commanded to build the Ark?", ["Prophet Hud", "Prophet Nuh", "Prophet Salih", "Prophet Shu'ayb"], "B",
    "Allah told Nuh to build the Ark under His eyes and His inspiration.", "Quran 11:37"),
  q("Which surah does not begin with “Bismillah”?", ["Al-Fatiha", "Al-Kahf", "Yasin", "At-Tawbah"], "D",
    "Surah At-Tawbah, the ninth surah, is the only one that opens without it.", "Quran 9:1"),
  q("The fire was made cool and safe for which prophet?", ["Prophet Ibrahim", "Prophet Musa", "Prophet Dawud", "Prophet Ismail"], "A",
    "Allah said: “O fire, be coolness and safety upon Ibrahim.”", "Quran 21:69"),
  q("Which prophet heard an ant warning the other ants?", ["Prophet Dawud", "Prophet Yahya", "Prophet Sulayman", "Prophet Zakariya"], "C",
    "Sulayman smiled at the ant's words and thanked Allah.", "Quran 27:18–19"),
  q("Which scripture was given to Prophet Dawud?", ["The Tawrat", "The Zabur", "The Injil", "The Suhuf"], "B",
    "“And to Dawud We gave the Zabur.”", "Quran 4:163"),
  q("In which month was the Quran sent down?", ["Muharram", "Rajab", "Sha'ban", "Ramadan"], "D",
    "“The month of Ramadan, in which the Quran was revealed.”", "Quran 2:185"),
  q("Laylat al-Qadr is better than how many months?", ["A thousand", "A hundred", "Seventy", "Twelve"], "A",
    "“The Night of Decree is better than a thousand months.”", "Quran 97:3"),
  q("Which surah contains the Verse of Purification (Ayat al-Tathir)?", ["Al-Ma'idah", "Al-Ahzab", "An-Nur", "Al-Insan"], "B",
    "The verse about the purification of the Ahl al-Bayt is in Surah Al-Ahzab.", "Quran 33:33"),
  q("Ayat al-Kursi is found in which surah?", ["Al-Imran", "Al-An'am", "Al-Baqarah", "Al-Hashr"], "C",
    "Ayat al-Kursi is verse 255 of Surah Al-Baqarah.", "Quran 2:255"),
  q("Which prophet was sent with a she-camel as a sign?", ["Prophet Salih", "Prophet Hud", "Prophet Idris", "Prophet Ilyas"], "A",
    "Salih told Thamud: “This is the she-camel of Allah, a sign for you.”", "Quran 7:73"),
  q("Which prophet was sent to the people of 'Ad?", ["Prophet Shu'ayb", "Prophet Lut", "Prophet Salih", "Prophet Hud"], "D",
    "“And to 'Ad, We sent their brother Hud.”", "Quran 7:65"),
  q("Prophet Shu'ayb was sent to which people?", ["Thamud", "Madyan", "'Ad", "The people of Lut"], "B",
    "“And to Madyan, We sent their brother Shu'ayb.”", "Quran 7:85"),
  q("Who gave wise advice to his son, starting with “Do not associate anything with Allah”?", ["Prophet Yaqub", "Prophet Nuh", "Luqman", "Prophet Ibrahim"], "C",
    "Allah gave Luqman wisdom, and he counselled his son against shirk.", "Quran 31:12–13"),
  q("The story of the People of the Cave is told in which surah?", ["Al-Kahf", "Maryam", "Taha", "Al-Anbiya"], "A",
    "Surah Al-Kahf is named after the cave where the youths slept.", "Quran 18:9–26"),
  q("Which prophet called on Allah patiently during severe affliction?", ["Prophet Yunus", "Prophet Ayyub", "Prophet Yusuf", "Prophet Harun"], "B",
    "Ayyub called: “Hardship has touched me, and You are the Most Merciful.”", "Quran 21:83"),
  q("Whose staff turned into a moving serpent?", ["Prophet Harun", "Prophet Sulayman", "Prophet Ibrahim", "Prophet Musa"], "D",
    "Musa threw down his staff, and it became a snake, moving swiftly.", "Quran 20:20"),
  q("Which prophet spoke as a baby in the cradle?", ["Prophet Yahya", "Prophet Isa", "Prophet Ismail", "Prophet Yusuf"], "B",
    "Isa spoke from the cradle: “Indeed, I am the servant of Allah.”", "Quran 19:29–30"),
  q("The Verse of Mubahala is in which surah?", ["Al-Imran", "An-Nisa", "Al-Baqarah", "Al-Anfal"], "A",
    "The verse calling for mubahala with “our sons, our women and ourselves” is in Al-Imran.", "Quran 3:61"),
  q("Which surah contains the verse: “Your guardian is only Allah, His Messenger and those who believe… who give zakat while bowing”?", ["At-Tawbah", "Al-Hujurat", "Al-Ma'idah", "Al-Fath"], "C",
    "This is the Verse of Wilayah in Surah Al-Ma'idah.", "Quran 5:55"),
  q("Which is the shortest surah of the Quran?", ["Al-Ikhlas", "An-Nasr", "Al-Asr", "Al-Kawthar"], "D",
    "Surah Al-Kawthar has three verses.", "Quran 108"),
  q("What was the first word revealed to the Prophet?", ["“Read”", "“Say”", "“Pray”", "“Remember”"], "A",
    "The first revelation began: “Read in the name of your Lord who created.”", "Quran 96:1"),
  q("Who raised the foundations of the Kaaba with Prophet Ibrahim?", ["Prophet Ishaq", "Prophet Ismail", "Prophet Lut", "Prophet Yaqub"], "B",
    "Ibrahim and Ismail raised the foundations of the House together.", "Quran 2:127"),
  q("How many surahs are in the Quran?", ["99", "110", "114", "120"], "C",
    "The Quran has 114 surahs, from Al-Fatiha to An-Nas.", "Quran 1–114"),
  q("Which prophet was thrown into a well by his brothers?", ["Prophet Yusuf", "Prophet Musa", "Prophet Yunus", "Prophet Isa"], "A",
    "Yusuf's brothers agreed to put him in the bottom of the well.", "Quran 12:15"),
  q("Which prophet's mother was told to place him in the river?", ["Prophet Ibrahim", "Prophet Nuh", "Prophet Yahya", "Prophet Musa"], "D",
    "Allah inspired Musa's mother to cast him into the river without fear.", "Quran 28:7"),
  q("Toward which mosque was the Qibla turned?", ["Masjid al-Aqsa", "Masjid al-Haram", "Masjid an-Nabawi", "Masjid Quba"], "B",
    "“So turn your face toward al-Masjid al-Haram.”", "Quran 2:144"),
  q("Which surah is named after the mother of Prophet Isa?", ["Al-Imran", "An-Nisa", "Maryam", "Al-Mumtahanah"], "C",
    "Surah Maryam, the nineteenth surah, is named after her.", "Quran 19"),
  q("Which prophet's people were overturned for their indecency?", ["Prophet Lut", "Prophet Hud", "Prophet Salih", "Prophet Shu'ayb"], "A",
    "Allah turned the towns of Lut's people upside down.", "Quran 11:82"),
];

/** Local calendar day as a whole number, so the quiz changes at midnight. */
export function localDayNumber(date = new Date()): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}

/** Today's question: the same all day, a different one tomorrow. */
export function getDailyQuiz(day = localDayNumber()): QuizQuestion {
  return QUIZ_BANK[day % QUIZ_BANK.length];
}

// ---- Streak: consecutive days the person answered the daily question ----


const STREAK_KEY = "deen:quizStreak:v1";

export interface QuizStreak {
  count: number;
  lastDay: number | null;
  /** Today's answer letter, so the card remembers it after a restart. */
  todayAnswer: string | null;
}

const EMPTY_STREAK: QuizStreak = { count: 0, lastDay: null, todayAnswer: null };

/** Loads the streak; a gap of more than one day resets the count to 0. */
export async function loadQuizStreak(today = localDayNumber()): Promise<QuizStreak> {
  try {
    const raw = await AsyncStorage.getItem(STREAK_KEY);
    if (!raw) return EMPTY_STREAK;
    const s = { ...EMPTY_STREAK, ...JSON.parse(raw) } as QuizStreak;
    if (s.lastDay === today) return s;
    if (s.lastDay === today - 1) return { ...s, todayAnswer: null };
    return EMPTY_STREAK;
  } catch (error) {
    console.warn("Quiz streak: could not load", error);
    return EMPTY_STREAK;
  }
}

/** Records today's answer; the streak grows once per day. */
export async function recordQuizAnswer(
  letter: string,
  today = localDayNumber()
): Promise<QuizStreak> {
  const current = await loadQuizStreak(today);
  const next: QuizStreak =
    current.lastDay === today
      ? { ...current, todayAnswer: letter }
      : { count: current.count + 1, lastDay: today, todayAnswer: letter };
  try {
    await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(next));
  } catch (error) {
    console.warn("Quiz streak: could not save", error);
  }
  return next;
}
