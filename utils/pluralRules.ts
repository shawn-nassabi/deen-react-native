/**
 * Plural rules for the app languages.
 *
 * i18next picks a plural form (`key_one`, `key_few`, ...) with Intl.PluralRules,
 * which Hermes does not have. Without it every language falls back to the
 * English one/other rule, which is wrong for Arabic and its six forms. This
 * fills the gap for whole numbers, and leaves a native version alone.
 *
 * Adding a language: add its rule here if it isn't "one for 1, other for the rest".
 */

type Category = Intl.LDMLPluralRule;

interface PluralRule {
  categories: Category[];
  select: (n: number) => Category;
}

const ONE_OTHER: PluralRule = {
  categories: ["one", "other"],
  select: (n) => (n === 1 ? "one" : "other"),
};

/** French and Farsi also use the singular for zero. */
const ZERO_IS_ONE: PluralRule = {
  categories: ["one", "other"],
  select: (n) => (n === 0 || n === 1 ? "one" : "other"),
};

const RULES: Record<string, PluralRule> = {
  ar: {
    categories: ["zero", "one", "two", "few", "many", "other"],
    select: (n) => {
      if (n === 0) return "zero";
      if (n === 1) return "one";
      if (n === 2) return "two";
      const lastTwo = n % 100;
      if (lastTwo >= 3 && lastTwo <= 10) return "few";
      if (lastTwo >= 11 && lastTwo <= 99) return "many";
      return "other";
    },
  },
  fa: ZERO_IS_ONE,
  fr: ZERO_IS_ONE,
  ms: { categories: ["other"], select: () => "other" },
};

class AppPluralRules {
  private readonly rule: PluralRule;

  constructor(locale: string) {
    this.rule = RULES[locale.split("-")[0]] ?? ONE_OTHER;
  }

  select(n: number): Category {
    return this.rule.select(n);
  }

  resolvedOptions() {
    return { pluralCategories: [...this.rule.categories] };
  }
}

if (typeof Intl !== "undefined" && !Intl.PluralRules) {
  Object.defineProperty(Intl, "PluralRules", {
    value: AppPluralRules,
    configurable: true,
    writable: true,
  });
}
