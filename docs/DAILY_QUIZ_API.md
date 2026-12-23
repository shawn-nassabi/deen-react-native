# Daily quiz endpoint (proposal)

The app currently rotates a local bank of Quran-sourced questions
(`utils/dailyQuiz.ts`). This endpoint would let the backend serve questions
drawn from Deen's own indexed sources (Quran, tafsir and hadith collections),
so the quiz grows without app releases.

## Request

`GET /quiz/daily?date=YYYY-MM-DD&lang=english`

- `date`: the user's local date, so the question changes at their midnight.
- `lang`: same language codes as chat.
- Auth: optional. The same question is served to everyone on a given date.

## Response `200`

```json
{
  "id": "2026-12-21",
  "question": "Which prophet spoke as a baby in the cradle?",
  "answers": [
    { "letter": "A", "text": "Prophet Yahya" },
    { "letter": "B", "text": "Prophet Isa" },
    { "letter": "C", "text": "Prophet Ismail" },
    { "letter": "D", "text": "Prophet Yusuf" }
  ],
  "correct": "B",
  "explanation": "Isa spoke from the cradle: \"Indeed, I am the servant of Allah.\"",
  "source": {
    "type": "quran",
    "label": "Quran 19:29-30",
    "reference": { "surah": 19, "verses": "29-30" }
  }
}
```

`source.type` is `quran` or `hadith`. For hadith, `reference` carries the same
fields the references search already returns (`book_title`, `hadith_no`,
`author`, `grade`), so the app can open it in the existing references viewer.

## Rules for generated questions

- Every question must be answerable from the single cited source; the
  explanation must quote or paraphrase that source only.
- Only authenticated or well-graded hadith, with the grade included.
- Generate and review questions ahead of time (for example a week in
  advance), store them, and serve the stored question. Do not generate on
  request.
- Return `404` when no reviewed question exists for the date; the app then
  falls back to its local bank.

## App side (once the endpoint exists)

`getDailyQuiz()` becomes async: fetch `/quiz/daily`, cache the result per
date in AsyncStorage, fall back to `QUIZ_BANK` on error or `404`, and show
`source.label` under the explanation, tapping through to the reference.
