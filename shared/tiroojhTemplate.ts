export type OutputMode = 'tiroojh_merged' | 'pure_paragraphs';
export type MergeMode = 'smart_merge' | 'merge_styled' | 'append_only';

export interface TiroojhSectionToggles {
  specs: boolean;
  compatibility: boolean;
  meters: boolean;
  properties: boolean;
  reviews: boolean;
  ingredients: boolean;
  usage: boolean;
  routine: boolean;
  faqs: boolean;
  closing: boolean;
}

export const DEFAULT_TIROOJH_SECTIONS: TiroojhSectionToggles = {
  specs: true,
  compatibility: true,
  meters: true,
  properties: true,
  reviews: true,
  ingredients: true,
  usage: true,
  routine: true,
  faqs: true,
  closing: true,
};

export interface TiroojhStructuredPayload {
  englishName?: string;
  metaDescription?: string;
  mainKeywords?: string[];
  secondaryKeywords?: string[];
  seoAngleSummary?: string;
  paragraphs?: string[];
  shortFeatures?: string[];
  shortDetails?: { label: string; value: string }[];
  quickSpecsHeading?: string;
  quickSpecs?: { label: string; value: string; icon?: string }[];
  compatibilityHeading?: string;
  compatibilityList?: { target: string; status: string; advice: string }[];
  visualMetersHeading?: string;
  visualMeters?: {
    title: string;
    icon?: string;
    options: string[];
    activeIndex: number;
    description: string;
  }[];
  propertiesHeading?: string;
  propertiesList?: string[];
  resultsHeading?: string;
  resultsList?: string[];
  reviewsHeading?: string;
  reviewsList?: string[];
  ingredientsHeading?: string;
  ingredientsSummary?: string;
  ingredientsList?: { name: string; description: string }[];
  ingredientsCaution?: string;
  ingredientsShelfLife?: string;
  usageHeading?: string;
  usageParagraph?: string;
  usageSteps?: { title: string; description: string; icon?: string }[];
  routineHeading?: string;
  routineSteps?: {
    stage?: string;
    title: string;
    description: string;
    tag?: string;
    isCurrent?: boolean;
  }[];
  usageTime?: string;
  usageArea?: string;
  faqHeading?: string;
  faqs?: { question: string; answer: string }[];
  closingHeading?: string;
  closingParagraph?: string;
}

const BOX_STYLE =
  'border: 1.5px solid #dc143c; border-radius: 14px; padding: 14px 12px; margin: 14px 0; background-color: #ffffff; letter-spacing: -0.3px; box-sizing: border-box;';
const SUBTLE_BOX_STYLE =
  'border: 1px solid #ececec; border-radius: 12px; padding: 12px 14px; background-color: #ffffff; box-sizing: border-box;';
const H2_STYLE =
  'color: #dc143c; margin: 0 0 12px 0; font-size: 18px; font-weight: normal; line-height: 1.5; border-bottom: 1px solid #f5c2cc; padding-bottom: 8px;';
const H2_CLOSING_STYLE =
  'color: #dc143c; margin: 0 0 12px 0; font-size: 18px; font-weight: normal; line-height: 1.5; border-bottom: 2px solid #dc143c; padding-bottom: 8px;';
const H3_STYLE =
  'color: #222222; margin: 0 0 6px 0; font-size: 15px; font-weight: normal; line-height: 1.55;';
const SUBTITLE_STYLE =
  'color: #dc143c; font-weight: normal; font-size: 16px; margin: 0 0 10px 0; border-bottom: 1px solid #f5c2cc; padding-bottom: 6px;';
const BADGE_STYLE =
  'display: inline-block; background-color: #fff0f3; color: #dc143c; border: 1px solid #f5c2cc; border-radius: 8px; padding: 3px 10px; font-size: 11px; font-weight: normal; margin-bottom: 6px; letter-spacing: 0;';

export function toPersianDigits(num: number | string): string {
  return String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/**
 * Removes all half-spaces (U+200C), zero-width characters, and soft hyphens cleanly.
 */
export function removeHalfSpaces(input: string): string {
  return String(input || '')
    .replace(/&zwnj;|&#8204;|&#x200c;|&#x200C;|&zwj;|&#8205;|&#x200d;|&#x200D;|&shy;/gi, ' ')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, ' ')
    .replace(/[\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFF00-\uFFEF]+/g, ' ')
    .replace(/&nbsp;|&#160;|\u00A0/gi, ' ')
    .replace(/[ \t]{2,}/g, ' ');
}

export function sanitizeHalfSpacesDeep<T>(value: T): T {
  if (typeof value === 'string') {
    return removeHalfSpaces(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeHalfSpacesDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeHalfSpacesDeep(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Deterministically removes banned robotic Persian AI clichés from Tiroojh SEO guidelines.
 */
export function stripBannedPhrasesDeep<T>(value: T): T {
  if (typeof value === 'string') {
    return value
      .replace(/اگر\s+به\s+دنبال[^،,.!?؟]{0,80}(?:هستید|می\s*گردید)\s*[،,]?\s*/g, '')
      .replace(/اگر\s+به\s+دنبال/g, 'برای')
      .replace(/کسانی\s+که\s+به\s+دنبال/g, 'افرادی که خواهان')
      .replace(/در\s+دنیای\s+امروز\s*[،,]?\s*/g, '')
      .replace(/امروزه\s*[،,]?\s*/g, '')
      .replace(/بدون\s+شک\s*[،,]?\s*/g, '')
      .replace(/تحولی\s+شگرف/g, 'تغییر محسوسی')
      .replace(/به\s+ارمغان\s+می\s*آورد/g, 'فراهم می کند')
      .replace(/جایگاه\s+ویژه\s*ای\s+پیدا\s+کرده\s+است/g, 'محبوبیت بالایی دارد')
      .replace(/[ \t]{2,}/g, ' ')
      .trim() as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripBannedPhrasesDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = stripBannedPhrasesDeep(v);
    }
    return out as T;
  }
  return value;
}

const PERSIAN_STOPWORDS = new Set([
  'در', 'از', 'به', 'با', 'برای', 'که', 'این', 'آن', 'یک', 'و', 'را', 'است', 'هست', 'ها', 'های',
  'می', 'شود', 'می شود', 'کند', 'می کند', 'دارد', 'دارند', 'هم', 'تا', 'یا', 'بر', 'روی', 'شد',
  'بود', 'باشد', 'باشد', 'نیز', 'اما', 'ولی', 'اگر', 'چون', 'پس', 'هر', 'همه', 'خود', 'شما', 'ما',
  'آنها', 'بین', 'توسط', 'بدون', 'علاوه', 'بسیار', 'خیلی', 'کاملا', 'فقط', 'حتی', 'مورد', 'محصول',
  'استفاده', 'پوست', 'مو', 'صورت', 'روزانه', 'مناسب',
]);

export function normalizePersianCompare(input: string): string {
  return removeHalfSpaces(String(input || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/[يی]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[.,،؛:!?؟«»()"'[\]{}|/\\\-_–—+*=~`@#$%^&]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes consecutive duplicate whole words (e.g. "پوست پوست", "و و", "<strong>محصول</strong> محصول").
 */
export function deduplicateConsecutiveWords(text: string): { text: string; removedCount: number } {
  const raw = String(text || '').trim();
  if (!raw) return { text: '', removedCount: 0 };

  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return { text: raw, removedCount: 0 };

  const result: string[] = [];
  let removedCount = 0;

  const bareWord = (tok: string) =>
    normalizePersianCompare(tok.replace(/<\/?strong>/gi, ''));

  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i];
    const curNorm = bareWord(cur);

    if (result.length > 0 && curNorm && curNorm.length >= 1) {
      const prev = result[result.length - 1];
      const prevNorm = bareWord(prev);
      const prevEndsPunct = /[.,،؛:!?؟)]$/.test(prev.replace(/<\/?strong>/gi, ''));

      if (curNorm === prevNorm && !prevEndsPunct) {
        // Keep whichever version preserves <strong> if one has it
        if (!/<strong>/i.test(prev) && /<strong>/i.test(cur)) {
          result[result.length - 1] = cur;
        }
        removedCount++;
        continue;
      }
    }
    result.push(cur);
  }

  return { text: result.join(' '), removedCount };
}

function tokenizeMeaningfulWords(text: string, primaryKeyword = ''): string[] {
  const pkNorm = normalizePersianCompare(primaryKeyword);
  const cleaned = pkNorm
    ? normalizePersianCompare(text).split(pkNorm).join(' ')
    : normalizePersianCompare(text);
  const pkTokens = new Set(pkNorm.split(/\s+/).filter((t) => t.length > 1));

  return cleaned
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 1 && !PERSIAN_STOPWORDS.has(w) && !pkTokens.has(w));
}

function splitPersianSentences(text: string): string[] {
  return String(text || '')
    .split(/(?<=[.!؟?\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface SentenceFingerprint {
  norm: string;
  tokens: Set<string>;
}

function buildFingerprint(text: string, primaryKeyword = ''): SentenceFingerprint {
  return {
    norm: normalizePersianCompare(text),
    tokens: new Set(tokenizeMeaningfulWords(text, primaryKeyword)),
  };
}

function isNearDuplicateFingerprint(
  cand: SentenceFingerprint,
  seenList: SentenceFingerprint[],
  threshold = 0.65
): boolean {
  if (!cand.norm || cand.norm.length < 4) return false;

  for (const prev of seenList) {
    if (!prev.norm) continue;
    if (cand.norm === prev.norm) return true;
    if (
      cand.norm.length >= 18 &&
      prev.norm.length >= 18 &&
      (cand.norm.includes(prev.norm) || prev.norm.includes(cand.norm))
    ) {
      return true;
    }

    if (cand.tokens.size >= 3 && prev.tokens.size >= 3) {
      let overlap = 0;
      for (const tok of cand.tokens) {
        if (prev.tokens.has(tok)) overlap++;
      }
      const minSize = Math.min(cand.tokens.size, prev.tokens.size);
      const maxSize = Math.max(cand.tokens.size, prev.tokens.size);
      const overlapCoeff = overlap / minSize;
      const jaccard = overlap / (cand.tokens.size + prev.tokens.size - overlap);
      if ((overlap >= 3 && overlapCoeff >= threshold) || (overlap >= 4 && jaccard >= 0.55) || (maxSize <= 5 && overlapCoeff >= 0.8)) {
        return true;
      }
    }
  }
  return false;
}

export function deduplicateTextAgainstSeen(
  text: string,
  seenList: SentenceFingerprint[],
  primaryKeyword = '',
  options: { protectFirstSentence?: boolean } = {}
): { text: string; removedSentences: number; removedWords: number } {
  const wordClean = deduplicateConsecutiveWords(text);
  const sentences = splitPersianSentences(wordClean.text);
  if (sentences.length === 0) {
    return { text: '', removedSentences: 0, removedWords: wordClean.removedCount };
  }

  const kept: string[] = [];
  let removedSentences = 0;

  sentences.forEach((sent, idx) => {
    const fp = buildFingerprint(sent, primaryKeyword);
    const shouldProtect = Boolean(options.protectFirstSentence && idx === 0);
    if (!shouldProtect && isNearDuplicateFingerprint(fp, seenList, 0.65)) {
      removedSentences++;
      return;
    }
    if (fp.norm.length >= 12) {
      seenList.push(fp);
    }
    kept.push(sent);
  });

  // Never wipe out a single-sentence field completely if it was protected or if nothing remains
  const finalRaw = kept.length > 0 ? kept.join(' ') : options.protectFirstSentence ? sentences[0] : '';
  const finalWordClean = deduplicateConsecutiveWords(finalRaw);
  return {
    text: finalWordClean.text.trim(),
    removedSentences,
    removedWords: wordClean.removedCount + finalWordClean.removedCount,
  };
}

export function deduplicateParagraphsList(
  paragraphs: string[],
  options: { primaryKeyword?: string; existingContent?: string; avoidExistingOverlap?: boolean } = {}
): { paragraphs: string[]; removedSentences: number; removedWords: number } {
  const pk = options.primaryKeyword || '';
  const seen: SentenceFingerprint[] = [];
  if (options.avoidExistingOverlap && options.existingContent) {
    for (const s of splitPersianSentences(options.existingContent)) {
      const fp = buildFingerprint(s, pk);
      if (fp.norm.length >= 15) seen.push(fp);
    }
  }

  let removedSentences = 0;
  let removedWords = 0;
  const cleaned: string[] = [];

  paragraphs.forEach((para, idx) => {
    const res = deduplicateTextAgainstSeen(para, seen, pk, {
      protectFirstSentence: idx === 0,
    });
    removedSentences += res.removedSentences;
    removedWords += res.removedWords;
    if (stripTagsPlain(res.text).length > 0) {
      cleaned.push(res.text);
    }
  });

  return { paragraphs: cleaned, removedSentences, removedWords };
}

export function deduplicateStructuredPayload(
  raw: TiroojhStructuredPayload,
  options: {
    primaryKeyword?: string;
    existingContent?: string;
    avoidExistingOverlap?: boolean;
  } = {}
): {
  payload: TiroojhStructuredPayload;
  removedSentences: number;
  removedWords: number;
  removedItems: number;
} {
  const pk = options.primaryKeyword || '';
  const seenSentences: SentenceFingerprint[] = [];
  const seenBullets: SentenceFingerprint[] = [];

  if (options.avoidExistingOverlap && options.existingContent) {
    for (const s of splitPersianSentences(options.existingContent)) {
      const fp = buildFingerprint(s, pk);
      if (fp.norm.length >= 15) {
        seenSentences.push(fp);
      }
    }
  }

  // Reserve phrases from the fixed Tiroojh store trust footer so closingParagraph never repeats them
  const trustFooterFp = buildFingerprint(
    'ضمانت اصالت و سلامت کالا ارسال سریع به تمام نقاط کشور امکان بازگشت و تعویض خریدی مطمئن و اقتصادی را در تیروژ تجربه کنید',
    pk
  );

  let removedSentences = 0;
  let removedWords = 0;
  let removedItems = 0;

  const cleanScalar = (val?: string, protectFirst = false, trackSeen = true): string => {
    if (!val) return '';
    if (!trackSeen) {
      const w = deduplicateConsecutiveWords(val);
      removedWords += w.removedCount;
      return w.text;
    }
    const res = deduplicateTextAgainstSeen(val, seenSentences, pk, {
      protectFirstSentence: protectFirst,
    });
    removedSentences += res.removedSentences;
    removedWords += res.removedWords;
    return res.text;
  };

  const cleanBulletList = (items?: string[], minKeep = 1): string[] => {
    const arr = Array.isArray(items) ? items : [];
    const out: string[] = [];
    for (const rawItem of arr) {
      const w = deduplicateConsecutiveWords(rawItem);
      removedWords += w.removedCount;
      const item = w.text.trim();
      if (!stripTagsPlain(item)) continue;
      const fp = buildFingerprint(item, pk);
      if (out.length >= minKeep && isNearDuplicateFingerprint(fp, seenBullets, 0.65)) {
        removedItems++;
        continue;
      }
      if (fp.norm.length >= 10) {
        seenBullets.push(fp);
      }
      out.push(item);
    }
    return out;
  };

  const payload: TiroojhStructuredPayload = { ...raw };

  if (Array.isArray(raw.paragraphs)) {
    const pRes = deduplicateParagraphsList(raw.paragraphs, options);
    payload.paragraphs = pRes.paragraphs;
    removedSentences += pRes.removedSentences;
    removedWords += pRes.removedWords;
    for (const p of pRes.paragraphs) {
      for (const s of splitPersianSentences(p)) {
        const fp = buildFingerprint(s, pk);
        if (fp.norm.length >= 12) seenSentences.push(fp);
      }
    }
  }

  payload.seoAngleSummary = cleanScalar(raw.seoAngleSummary, true, false);
  payload.shortFeatures = cleanBulletList(raw.shortFeatures, 2);

  if (Array.isArray(raw.shortDetails)) {
    const seenLabels = new Set<string>();
    payload.shortDetails = raw.shortDetails.filter((d) => {
      if (!d?.label || !d?.value) return false;
      const normLabel = normalizePersianCompare(d.label);
      if (seenLabels.has(normLabel)) {
        removedItems++;
        return false;
      }
      seenLabels.add(normLabel);
      d.label = cleanScalar(d.label, true, false);
      d.value = cleanScalar(d.value, true, false);
      return true;
    });
  }

  if (Array.isArray(raw.quickSpecs)) {
    const seenSpecLabels = new Set<string>();
    payload.quickSpecs = raw.quickSpecs.filter((s) => {
      if (!s?.label || !s?.value) return false;
      const normLabel = normalizePersianCompare(s.label);
      if (seenSpecLabels.has(normLabel)) {
        removedItems++;
        return false;
      }
      seenSpecLabels.add(normLabel);
      s.label = cleanScalar(s.label, true, false);
      s.value = cleanScalar(s.value, true, false);
      return true;
    });
  }

  if (Array.isArray(raw.compatibilityList)) {
    const seenTargets = new Set<string>();
    payload.compatibilityList = raw.compatibilityList.filter((item) => {
      if (!item?.target || !item?.advice) return false;
      const normTarget = normalizePersianCompare(item.target);
      if (seenTargets.has(normTarget)) {
        removedItems++;
        return false;
      }
      seenTargets.add(normTarget);
      item.target = cleanScalar(item.target, true, false);
      item.advice = cleanScalar(item.advice, true, true) || deduplicateConsecutiveWords(item.advice).text;
      return true;
    });
  }

  if (Array.isArray(raw.visualMeters)) {
    const seenMeters = new Set<string>();
    payload.visualMeters = raw.visualMeters.filter((m) => {
      if (!m?.title || !m?.description) return false;
      const normTitle = normalizePersianCompare(m.title);
      if (seenMeters.has(normTitle)) {
        removedItems++;
        return false;
      }
      seenMeters.add(normTitle);
      m.title = cleanScalar(m.title, true, false);
      m.description = cleanScalar(m.description, true, true) || deduplicateConsecutiveWords(m.description).text;
      return true;
    });
  }

  payload.propertiesList = cleanBulletList(raw.propertiesList, 2);
  payload.resultsList = cleanBulletList(raw.resultsList, 1);
  payload.reviewsList = cleanBulletList(raw.reviewsList, 1);

  payload.ingredientsSummary = cleanScalar(raw.ingredientsSummary, true, true);
  if (Array.isArray(raw.ingredientsList)) {
    const seenIngs = new Set<string>();
    payload.ingredientsList = raw.ingredientsList.filter((ing) => {
      if (!ing?.name || !ing?.description) return false;
      const normName = normalizePersianCompare(ing.name);
      if (seenIngs.has(normName)) {
        removedItems++;
        return false;
      }
      seenIngs.add(normName);
      ing.name = cleanScalar(ing.name, true, false);
      ing.description = cleanScalar(ing.description, true, true) || deduplicateConsecutiveWords(ing.description).text;
      return true;
    });
  }
  payload.ingredientsCaution = cleanScalar(raw.ingredientsCaution, true, false);
  payload.ingredientsShelfLife = cleanScalar(raw.ingredientsShelfLife, true, false);

  payload.usageParagraph = cleanScalar(raw.usageParagraph, true, true);
  if (Array.isArray(raw.usageSteps)) {
    const seenUsage = new Set<string>();
    payload.usageSteps = raw.usageSteps.filter((st) => {
      if (!st?.title || !st?.description) return false;
      const normTitle = normalizePersianCompare(st.title);
      if (seenUsage.has(normTitle)) {
        removedItems++;
        return false;
      }
      seenUsage.add(normTitle);
      st.title = cleanScalar(st.title, true, false);
      st.description = cleanScalar(st.description, true, true) || deduplicateConsecutiveWords(st.description).text;
      return true;
    });
  }

  if (Array.isArray(raw.routineSteps)) {
    const seenRoutine = new Set<string>();
    payload.routineSteps = raw.routineSteps.filter((st) => {
      if (!st?.title || !st?.description) return false;
      const normTitle = normalizePersianCompare(st.title);
      if (seenRoutine.has(normTitle)) {
        removedItems++;
        return false;
      }
      seenRoutine.add(normTitle);
      st.title = cleanScalar(st.title, true, false);
      st.description = cleanScalar(st.description, true, true) || deduplicateConsecutiveWords(st.description).text;
      return true;
    });
  }

  if (Array.isArray(raw.faqs)) {
    const seenQuestions: SentenceFingerprint[] = [];
    payload.faqs = raw.faqs.filter((faq) => {
      if (!faq?.question || !faq?.answer) return false;
      const qClean = cleanScalar(faq.question, true, false);
      const qFp = buildFingerprint(qClean, pk);
      if (isNearDuplicateFingerprint(qFp, seenQuestions, 0.65)) {
        removedItems++;
        return false;
      }
      seenQuestions.push(qFp);
      faq.question = qClean;
      faq.answer = cleanScalar(faq.answer, true, true) || deduplicateConsecutiveWords(faq.answer).text;
      return true;
    });
  }

  if (raw.closingParagraph) {
    const closingClean = cleanScalar(raw.closingParagraph, true, false);
    const closingFp = buildFingerprint(closingClean, pk);
    if (isNearDuplicateFingerprint(closingFp, [trustFooterFp], 0.7)) {
      removedSentences++;
    }
    payload.closingParagraph = closingClean;
  }

  return {
    payload,
    removedSentences,
    removedWords,
    removedItems,
  };
}

export function detectRepetitionSignals(
  plainText: string,
  primaryKeyword = ''
): { overusedWords: string[]; consecutiveDuplicates: number } {
  const { removedCount } = deduplicateConsecutiveWords(plainText);
  const tokens = tokenizeMeaningfulWords(plainText, primaryKeyword);
  const freq = new Map<string, number>();

  for (const tok of tokens) {
    if (tok.length < 3) continue;
    freq.set(tok, (freq.get(tok) || 0) + 1);
  }

  // Flag any non-keyword content word repeated >= 5 times in a short ~650-900 word piece
  const overusedWords = Array.from(freq.entries())
    .filter(([, count]) => count >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => `${word} (${count}×)`);

  return {
    overusedWords,
    consecutiveDuplicates: removedCount,
  };
}

export function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripTagsPlain(text: string): string {
  return removeHalfSpaces(String(text || ''))
    .replace(/<[^>]*>/g, '')
    .replace(/<[^>]*$/g, '')
    .replace(/```[a-zA-Z]*\s*/g, '')
    .replace(/```/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/^#+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function cleanHeadingText(text: string): string {
  return escapeHtml(stripTagsPlain(text));
}

/**
 * Preserves strictly well-formed <strong>...</strong> tags for SEO keyword bolding,
 * stripping all other tags/attributes, Markdown markers, and zero-width characters.
 */
export function sanitizeInlineStrong(text: string): string {
  const raw = removeHalfSpaces(String(text || ''))
    .replace(/\*\*|__/g, '')
    .replace(/_{0,2}STRONG_TOKEN_\d+_{0,2}/gi, '');
  const placeholders: string[] = [];
  const withTokens = raw.replace(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, (_, inner) => {
    const cleanInner = escapeHtml(stripTagsPlain(inner));
    if (!cleanInner) return '';
    const idx = placeholders.length;
    placeholders.push(`<strong>${cleanInner}</strong>`);
    return `@@SCASTRONG${idx}@@`;
  });
  const stripped = withTokens
    .replace(/<[^>]*>/g, '')
    .replace(/<[^>]*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  let safe = escapeHtml(stripped);
  placeholders.forEach((html, idx) => {
    safe = safe.replace(`@@SCASTRONG${idx}@@`, html);
  });
  // Guarantee spaces around <strong>...</strong> so Persian words never stick together
  safe = safe
    .replace(/([^\s(\[«>])<strong>/g, '$1 <strong>')
    .replace(/<\/strong>([^\s.,،؛:!?؟)\]»<])/g, '</strong> $1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return deduplicateConsecutiveWords(safe).text;
}

/**
 * Collapses whitespace/newlines between HTML tags so WordPress wpautop()
 * never injects stray <p> or <br> tags inside CSS Grid/Flexbox cards.
 */
function compactHtmlBlock(html: string): string {
  return removeHalfSpaces(html)
    .replace(/>\s+</g, '><')
    .replace(/\r?\n+/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function cleanReviewText(text: string): string {
  const cleaned = removeHalfSpaces(String(text || ''))
    .replace(/^\s*(?:<strong>)?[^:«"]{2,35}\s+گفت\s*:?\s*(?:<\/strong>)?\s*/i, '')
    .trim();
  return sanitizeInlineStrong(cleaned);
}

export function renderSvgIcon(name: string, color = '#dc143c', size = 18): string {
  const paths: Record<string, string> = {
    layers:
      '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    palette:
      '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    sparkles:
      '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
    alert:
      '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    calendar:
      '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    brush:
      '<path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    target:
      '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    feather:
      '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  };
  const inner = paths[name] || paths.sparkles;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display: inline-block; vertical-align: middle; flex-shrink: 0;">${inner}</svg>`;
}

function cleanHeadingNoPrimary(text: string, primaryKw: string, fallback: string): string {
  let clean = stripTagsPlain(text);
  const pk = stripTagsPlain(primaryKw);
  if (pk && pk.length >= 4) {
    const escaped = pk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    clean = clean
      .replace(new RegExp(escaped, 'gi'), '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s:|،,-]+|[\s:|،,-]+$/g, '')
      .trim();
  }
  if (clean.length < 4) {
    clean = stripTagsPlain(fallback);
  }
  return escapeHtml(clean);
}

function renderSectionHeader(
  badge: string,
  headingText: string,
  iconName: string,
  isClosing = false,
  primaryKw = '',
  fallbackHeading = ''
): string {
  const safeHeading = primaryKw
    ? cleanHeadingNoPrimary(headingText, primaryKw, fallbackHeading || headingText)
    : cleanHeadingText(headingText);
  return `<div style="margin-bottom: 12px;">
    <span style="${BADGE_STYLE}">${cleanHeadingText(badge)}</span>
    <h2 style="${isClosing ? H2_CLOSING_STYLE : H2_STYLE} display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">${renderSvgIcon(iconName, '#dc143c', 20)}<span>${safeHeading}</span></h2>
  </div>`;
}

export function buildShortDescriptionHtml(d: TiroojhStructuredPayload): string {
  const features = (Array.isArray(d.shortFeatures) ? d.shortFeatures : [])
    .map((item) => sanitizeInlineStrong(item))
    .filter(Boolean);
  const details = (Array.isArray(d.shortDetails) ? d.shortDetails : [])
    .filter((item) => item && item.label && item.value)
    .map(
      (item) =>
        `<li><strong>${cleanHeadingText(String(item.label).replace(/:$/, ''))}:</strong> ${sanitizeInlineStrong(item.value)}</li>`
    );

  if (features.length === 0 && details.length === 0) return '';

  return compactHtmlBlock(`<div class="sca-tiroojh-short" dir="rtl" style="border: 1.5px solid #dc143c; border-radius: 14px; padding: 12px 12px; margin: 12px 0; background-color: #ffffff; box-sizing: border-box;">
  ${
    features.length > 0
      ? `<p style="${SUBTITLE_STYLE}">ویژگی ها و خصوصیات</p>
  <ol style="margin: 0 0 14px 0; padding-right: 20px; line-height: 1.9;">
    ${features.map((f) => `<li>${f}</li>`).join('')}
  </ol>`
      : ''
  }
  ${
    details.length > 0
      ? `<p style="${SUBTITLE_STYLE}">جزئیات</p>
  <ul style="margin: 0; padding-right: 20px; line-height: 1.9;">
    ${details.join('')}
  </ul>`
      : ''
  }
</div>`);
}

/**
 * Deterministic SEO meta description enforcer:
 * Guarantees <= 155 chars (packed cleanly to 142..155 chars for maximum keyword coverage),
 * pure pipe-separated (" | ") keyword-combo format (zero prose),
 * exact mainKeyword (H1) repeated 2x (1st at start + 2nd with "خرید ... با بهترین قیمت"),
 * remainder filled with closest secondary keywords mixed with قیمت / خرید / اصل, zero half-spaces.
 */
export function enforceMetaDescription(
  rawMeta: string,
  mainKw: string,
  secondaryKeywords: string[],
  _storeName: string,
  contentType: 'product' | 'article'
): string {
  const MAX_LEN = 155;
  const normalizePipe = (str: string) =>
    stripTagsPlain(str)
      .replace(/[،,.؛:!؟?]+/g, ' ')
      .replace(/\s*\|\s*/g, ' | ')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s|]+|[\s|]+$/g, '')
      .trim();

  const countOcc = (haystack: string, needle: string): number => {
    if (!haystack || !needle) return 0;
    const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (haystack.match(new RegExp(esc, 'gi')) || []).length;
  };

  const pk = stripTagsPlain(mainKw);
  const cleanedRaw = normalizePipe(rawMeta);

  if (!pk) {
    return cleanedRaw.slice(0, MAX_LEN).trim();
  }

  // Reject prose sentences (verbs like "می باشد", "است", "کنید", "دارد") — keep strictly pipe-separated keyword format
  const looksLikeProse = /(?:می\s*باشد|می\s*کند|می\s*شود|تهیه\s*کنید|تجربه\s*کنید|بهره\s*مند|مناسب\s*برای\s*انواع)/.test(
    cleanedRaw
  );
  const rawSegments = cleanedRaw ? cleanedRaw.split(' | ').filter(Boolean) : [];
  const hasBuyOrPrice =
    contentType !== 'product' || (cleanedRaw.includes('خرید') && cleanedRaw.includes('قیمت'));

  // Accept AI output directly ONLY if it obeys the exact pipe-separated keyword pattern
  // AND already packs near the 155-char target (142..155 chars)
  if (
    cleanedRaw &&
    !looksLikeProse &&
    rawSegments.length >= 3 &&
    (cleanedRaw.startsWith(pk) || cleanedRaw.startsWith(`خرید ${pk}`)) &&
    countOcc(cleanedRaw, pk) === 2 &&
    cleanedRaw.length >= 142 &&
    cleanedRaw.length <= MAX_LEN &&
    hasBuyOrPrice
  ) {
    return cleanedRaw;
  }

  // Rank secondary keywords by lexical closeness to main keyword (pk)
  const pkTokens = new Set(
    pk
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 1)
  );

  const uniqueSecondaries = Array.from(
    new Set(
      secondaryKeywords
        .map((sk) => stripTagsPlain(sk).replace(/^(?:خرید|قیمت)\s+/i, '').trim())
        .filter((sk) => sk && sk !== pk && !sk.includes(pk))
    )
  ).sort((a, b) => {
    const score = (phrase: string) =>
      phrase.split(/\s+/).reduce((acc, w) => acc + (pkTokens.has(w) ? 2 : 0), 0);
    return score(b) - score(a);
  });

  // Always reserve room for 2x mainKeyword (1st at start + 2nd with خرید ... با بهترین قیمت)
  const firstSegment = pk;
  const secondMainCandidates =
    contentType === 'product'
      ? [`خرید ${pk} با بهترین قیمت`, `خرید و قیمت ${pk} اصل`, `قیمت ${pk} اصل`, `خرید ${pk}`]
      : [`راهنمای کامل ${pk}`, `بررسی تخصصی ${pk}`, pk];

  const secondMainSegment =
    secondMainCandidates.find((seg) => `${firstSegment} | ${seg}`.length <= MAX_LEN) || '';

  const parts: string[] = [firstSegment];

  // Helper to check total length while keeping space reserved for secondMainSegment
  const canFitWithReserved = (extraSegment: string, reserveSecondMain: boolean): boolean => {
    const testParts = reserveSecondMain && secondMainSegment
      ? [...parts, extraSegment, secondMainSegment]
      : [...parts, extraSegment];
    return testParts.join(' | ').length <= MAX_LEN;
  };

  if (contentType === 'product') {
    const sk0 = uniqueSecondaries[0];
    // Put 1st close secondary keyword between the 2 occurrences of main keyword if it fits
    if (sk0) {
      const midCandidates = [`قیمت ${sk0} اصل`, `قیمت ${sk0}`, sk0];
      const chosenMid = midCandidates.find((c) => canFitWithReserved(c, true));
      if (chosenMid) {
        parts.push(chosenMid);
      }
    }

    // Add 2nd occurrence of mainKeyword with "خرید ... با بهترین قیمت"
    if (secondMainSegment && [...parts, secondMainSegment].join(' | ').length <= MAX_LEN) {
      parts.push(secondMainSegment);
    }

    // Fill remaining space up to 155 chars with pipe-separated secondary keyword combos
    const remainingSecs = uniqueSecondaries.slice(sk0 ? 1 : 0);
    const templates = [
      (s: string) => `خرید ${s} اصل`,
      (s: string) => `قیمت ${s}`,
      (s: string) => `${s} اورجینال`,
      (s: string) => s,
    ];

    remainingSecs.forEach((sk, idx) => {
      const ordered = [templates[idx % templates.length](sk), sk];
      for (const cand of ordered) {
        const cleanCand = normalizePipe(cand);
        if (!cleanCand || countOcc(cleanCand, pk) > 0) continue;
        if ([...parts, cleanCand].join(' | ').length <= MAX_LEN) {
          parts.push(cleanCand);
          break;
        }
      }
    });

    // Pack remaining space cleanly toward 155 chars with concise keyword-style fillers (no prose)
    const keywordFillers = [
      'خرید با بهترین قیمت',
      'قیمت و خرید اصل',
      'اورجینال با ضمانت اصالت',
      'خرید آنلاین اصل',
      'قیمت اصل',
      'خرید اصل',
      'اورجینال',
    ];
    for (const filler of keywordFillers) {
      if (parts.join(' | ').length >= 150) break;
      const joined = parts.join(' | ');
      if (joined.includes(filler)) continue;
      if ([...parts, filler].join(' | ').length <= MAX_LEN) {
        parts.push(filler);
      }
    }
  } else {
    if (uniqueSecondaries[0] && canFitWithReserved(uniqueSecondaries[0], true)) {
      parts.push(uniqueSecondaries[0]);
    }
    if (secondMainSegment && [...parts, secondMainSegment].join(' | ').length <= MAX_LEN) {
      parts.push(secondMainSegment);
    }
    for (const sk of uniqueSecondaries.slice(1)) {
      if ([...parts, sk].join(' | ').length <= MAX_LEN) {
        parts.push(sk);
      }
    }
  }

  let finalMeta = normalizePipe(parts.join(' | '));
  if (finalMeta.length > MAX_LEN) {
    const cut = finalMeta.slice(0, MAX_LEN);
    const lastSep = Math.max(cut.lastIndexOf(' | '), cut.lastIndexOf(' '));
    finalMeta = (lastSep > pk.length ? cut.slice(0, lastSep) : cut).replace(/[\s|]+$/g, '').trim();
  }
  return finalMeta;
}

export interface MergedBuildOptions {
  contentType: 'product' | 'article';
  paragraphCount: 2 | 3;
  storeName: string;
  sections: TiroojhSectionToggles;
  primaryKeyword: string;
}

/**
 * Builds the complete merged Tiroojh visual + 2/3 complementary SEO paragraphs HTML ready to append
 * to the end of existing WordPress/WooCommerce post_content without touching existing content.
 */
export function buildMergedAppendHtml(
  d: TiroojhStructuredPayload,
  opts: MergedBuildOptions
): { html: string; cleanParagraphs: string[]; sectionCount: number } {
  const isProduct = opts.contentType === 'product';
  const toggles = opts.sections;

  // 1. Clean & prepare the 2 or 3 complementary opening SEO paragraphs
  const rawParas = Array.isArray(d.paragraphs) ? d.paragraphs : [];
  const formattedParas = rawParas
    .map((p) => sanitizeInlineStrong(p))
    .filter((p) => stripTagsPlain(p).length > 0)
    .slice(0, opts.paragraphCount);

  // Guarantee Paragraph 1 begins directly with <strong>primaryKeyword</strong> (exact H1)
  const pk = stripTagsPlain(opts.primaryKeyword);
  if (pk && formattedParas.length > 0) {
    const p1Plain = stripTagsPlain(formattedParas[0]);
    const escapedPk = pk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (p1Plain.startsWith(pk)) {
      // Ensure the opening primary keyword is wrapped cleanly in <strong>
      if (!formattedParas[0].trim().startsWith('<strong>')) {
        formattedParas[0] = formattedParas[0].replace(
          new RegExp(`^\\s*${escapedPk}`),
          `<strong>${escapeHtml(pk)}</strong>`
        );
      }
    } else if (new RegExp(escapedPk, 'i').test(p1Plain)) {
      // Move/ensure primary keyword starts Paragraph 1 cleanly without duplicating it
      const strippedFirst = formattedParas[0]
        .replace(new RegExp(`(?:<strong>)?${escapedPk}(?:<\\/strong>)?`, 'i'), 'این محصول')
        .trim();
      formattedParas[0] = `<strong>${escapeHtml(pk)}</strong> ${strippedFirst}`;
    } else {
      formattedParas[0] = `<strong>${escapeHtml(pk)}</strong> ${formattedParas[0]}`;
    }
    formattedParas[0] = sanitizeInlineStrong(formattedParas[0]);
  }

  const cleanPlainParagraphs = formattedParas.map((p) => stripTagsPlain(p));

  const blocks: string[] = [];

  // Opening Box: 2 or 3 new non-repetitive SEO paragraphs appended seamlessly
  if (formattedParas.length > 0) {
    const paraHtml = formattedParas
      .map((p, idx) => {
        const mb = idx === formattedParas.length - 1 ? '0' : '12px';
        return `  <p style="line-height: 1.9; margin: 0 0 ${mb} 0; color: #262626;">${p}</p>`;
      })
      .join('\n');
    blocks.push(`<div style="${BOX_STYLE}">\n${paraHtml}\n</div>`);
  }

  let badgeCounter = 1;
  const nextBadge = (label: string) => `${toPersianDigits(badgeCounter++).padStart(2, '۰')} . ${label}`;

  // Section: Quick Specs
  if (toggles.specs) {
    const specs = (Array.isArray(d.quickSpecs) ? d.quickSpecs : []).filter(
      (item) => item && item.label && item.value
    );
    if (specs.length > 0) {
      const defaultIcons = ['layers', 'palette', 'sparkles', 'users'];
      const cards = specs
        .slice(0, 4)
        .map((s, idx) => {
          const icon = String(s.icon || defaultIcons[idx] || 'sparkles');
          return `<div style="${SUBTLE_BOX_STYLE} display: flex; flex-direction: column; gap: 6px; min-width: 0; background-color: #fffbfc; border-color: #f2dfe4;">
      <div style="display: flex; align-items: center; gap: 6px; color: #737373; font-size: 12px; font-weight: bold;">
        ${renderSvgIcon(icon, '#dc143c', 16)}
        <span>${cleanHeadingText(s.label)}</span>
      </div>
      <div style="color: #171717; font-size: 14px; font-weight: bold; line-height: 1.65;">${sanitizeInlineStrong(s.value)}</div>
    </div>`;
        })
        .join('\n    ');

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge(isProduct ? 'شناسنامه سریع' : 'خلاصه فنی سریع'),
    d.quickSpecsHeading || (isProduct ? 'مشخصات کلیدی در یک نگاه' : 'نکات کلیدی در یک نگاه'),
    'layers',
    false,
    pk,
    isProduct ? 'مشخصات کلیدی در یک نگاه' : 'نکات کلیدی در یک نگاه'
  )}
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 155px), 1fr)); gap: 10px;">
    ${cards}
  </div>
</div>`);
    }
  }

  // Section: Compatibility
  if (toggles.compatibility) {
    const items = (Array.isArray(d.compatibilityList) ? d.compatibilityList : []).filter(
      (item) => item && item.target && item.advice
    );
    if (items.length > 0) {
      const getStatusMeta = (rawStatus: string) => {
        const s = String(rawStatus || '').toLowerCase();
        if (s.includes('not') || s.includes('نامناسب') || s.includes('توصیه نمی')) {
          return {
            label: 'مناسب نیست',
            color: '#b91c1c',
            bg: '#fef2f2',
            border: '#fecaca',
            accent: '#dc2626',
            icon: 'alert',
          };
        }
        if (s.includes('caution') || s.includes('احتیاط') || s.includes('محدود')) {
          return {
            label: 'با احتیاط',
            color: '#a16207',
            bg: '#fefce8',
            border: '#fde68a',
            accent: '#d97706',
            icon: 'alert',
          };
        }
        return {
          label: 'مناسب',
          color: '#15803d',
          bg: '#f0fdf4',
          border: '#bbf7d0',
          accent: '#16a34a',
          icon: 'check',
        };
      };

      const cards = items
        .slice(0, 4)
        .map((item) => {
          const meta = getStatusMeta(item.status);
          return `<div style="background-color: #ffffff; border: 1px solid #ececec; border-right: 4px solid ${meta.accent}; border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; box-sizing: border-box;">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 6px;">
        <span style="display: inline-block; background-color: #171717; color: #ffffff; border-radius: 999px; padding: 4px 12px; font-size: 12px; font-weight: bold;">${cleanHeadingText(item.target)}</span>
        <span style="display: inline-flex; align-items: center; gap: 4px; background-color: ${meta.bg}; color: ${meta.color}; border: 1px solid ${meta.border}; border-radius: 999px; padding: 3px 10px; font-size: 11px; font-weight: bold;">${renderSvgIcon(meta.icon, meta.color, 13)}<span>${meta.label}</span></span>
      </div>
      <p style="margin: 0; color: #333333; font-size: 13px; line-height: 1.85;">${sanitizeInlineStrong(item.advice)}</p>
    </div>`;
        })
        .join('\n    ');

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge('مناسب شما؟'),
    d.compatibilityHeading || (isProduct ? 'مناسب چه کسانی است؟' : 'مناسب چه کاربرانی است؟'),
    'users',
    false,
    pk,
    isProduct ? 'مناسب چه کسانی است؟' : 'مناسب چه کاربرانی است؟'
  )}
  <div style="background-color: #fafafa; border: 1px solid #efefef; border-radius: 12px; padding: 10px 10px 2px 10px; box-sizing: border-box;">
    ${cards}
  </div>
</div>`);
    }
  }

  // Section: Visual Performance Meters
  if (toggles.meters) {
    const meters = (Array.isArray(d.visualMeters) ? d.visualMeters : []).filter(
      (m) => m && m.title && Array.isArray(m.options) && m.options.length >= 2 && m.description
    );
    if (meters.length > 0) {
      const defaultIcons = ['palette', 'sparkles', 'clock', 'feather'];
      const cards = meters
        .slice(0, 3)
        .map((m, idx) => {
          const optsList = m.options.slice(0, 3).map((o) => String(o || '').trim());
          const rawIdx = Number(m.activeIndex);
          const activeIndex = Number.isFinite(rawIdx)
            ? Math.min(Math.max(Math.round(rawIdx), 0), optsList.length - 1)
            : 0;
          const activeLabel = optsList[activeIndex] || optsList[0];
          const icon = String(m.icon || defaultIcons[idx] || 'sparkles');

          const segments = optsList
            .map((optLabel, sIdx) => {
              const isActive = sIdx === activeIndex;
              return `<div style="flex: 1 1 0; min-width: 0; text-align: center; padding: 7px 4px; border-radius: 8px; font-size: 12px; font-weight: bold; background-color: ${
                isActive ? '#171717' : '#f3f4f6'
              }; color: ${isActive ? '#ffffff' : '#525252'}; line-height: 1.4; word-break: break-word;">${cleanHeadingText(
                optLabel
              )}</div>`;
            })
            .join('\n        ');

          return `<div style="${SUBTLE_BOX_STYLE} display: flex; flex-direction: column; gap: 10px; min-width: 0;">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
        <h3 style="${H3_STYLE} margin: 0; display: inline-flex; align-items: center; gap: 6px; color: #171717; font-size: 14px;">
          ${renderSvgIcon(icon, '#dc143c', 16)}
          <span>${cleanHeadingNoPrimary(m.title, pk, 'شاخص عملکرد')}</span>
        </h3>
        <span style="color: #8c6d53; font-size: 12px; font-weight: normal; background-color: #faf5f0; border: 1px solid #ece3da; border-radius: 999px; padding: 2px 10px;">${cleanHeadingText(activeLabel)}</span>
      </div>
      <div style="display: flex; gap: 5px; background-color: #f9fafb; border: 1px solid #ececec; border-radius: 10px; padding: 4px; box-sizing: border-box;">
        ${segments}
      </div>
      <p style="margin: 0; color: #404040; font-size: 13px; line-height: 1.8;">${sanitizeInlineStrong(m.description)}</p>
    </div>`;
        })
        .join('\n    ');

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge(isProduct ? 'جلوه و عملکرد' : 'شاخص های ارزیابی'),
    d.visualMetersHeading || (isProduct ? 'ارزیابی عملکرد و کارایی' : 'شاخص های کلیدی عملکرد'),
    'sparkles',
    false,
    pk,
    isProduct ? 'ارزیابی عملکرد و کارایی' : 'شاخص های کلیدی عملکرد'
  )}
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 10px;">
    ${cards}
  </div>
</div>`);
    }
  }

  // Section: Properties & Results
  if (toggles.properties) {
    const properties = (Array.isArray(d.propertiesList) ? d.propertiesList : [])
      .map((item) => sanitizeInlineStrong(item))
      .filter(Boolean)
      .slice(0, 4);
    const results = (Array.isArray(d.resultsList) ? d.resultsList : [])
      .map((item) => sanitizeInlineStrong(item))
      .filter(Boolean)
      .slice(0, 3);

    if (properties.length > 0 || results.length > 0) {
      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge('ویژگی ها و نتایج'),
    d.propertiesHeading || 'خواص و مزایای کلیدی',
    'sparkles',
    false,
    pk,
    'خواص و مزایای کلیدی'
  )}
  ${
    properties.length > 0
      ? `<ul style="margin: 0 0 16px 0; padding-right: 20px; line-height: 1.9;">
    ${properties.map((p) => `<li>${p}</li>`).join('\n    ')}
  </ul>`
      : ''
  }
  ${
    results.length > 0
      ? `<h3 style="${H3_STYLE} color: #dc143c; margin: 12px 0 8px 0; font-size: 16px; border-top: 1px dashed #f5c2cc; padding-top: 10px;">${cleanHeadingNoPrimary(
          d.resultsHeading || 'نتایج مورد انتظار',
          pk,
          'نتایج مورد انتظار'
        )}</h3>
  <ul style="margin: 0; padding-right: 20px; line-height: 1.9;">
    ${results.map((r) => `<li>${r}</li>`).join('\n    ')}
  </ul>`
      : ''
  }
</div>`);
    }
  }

  // Section: Realistic User Reviews
  if (toggles.reviews) {
    const reviews = (Array.isArray(d.reviewsList) ? d.reviewsList : [])
      .map((item) => cleanReviewText(item))
      .filter(Boolean)
      .slice(0, 3);
    if (reviews.length > 0) {
      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    isProduct ? 'تجربه خریداران' : 'دیدگاه کاربران',
    d.reviewsHeading || (isProduct ? 'نظرات کاربران و خریداران' : 'تجربه واقعی مخاطبان'),
    'users',
    false,
    pk,
    isProduct ? 'نظرات کاربران و خریداران' : 'تجربه واقعی مخاطبان'
  )}
  <ul style="margin: 0; padding-right: 20px; line-height: 1.9;">
    ${reviews.map((rev) => `<li>${rev}</li>`).join('\n    ')}
  </ul>
</div>`);
    }
  }

  // Section: Ingredients / Technical Details & Caution
  if (toggles.ingredients) {
    const ingredients = (Array.isArray(d.ingredientsList) ? d.ingredientsList : [])
      .filter((item) => item && item.name && item.description)
      .slice(0, 4);
    if (ingredients.length > 0) {
      const cards = ingredients
        .map(
          (item) => `<div style="${SUBTLE_BOX_STYLE} min-width: 0; background-color: #ffffff; border-color: #e9ecea;">
      <div style="display: flex; align-items: flex-start; gap: 8px;">
        <span style="margin-top: 2px; flex-shrink: 0;">${renderSvgIcon('checkCircle', '#15803d', 17)}</span>
        <div style="min-width: 0;">
          <h3 style="${H3_STYLE} color: #171717; font-size: 14px; margin: 0 0 4px 0;">${cleanHeadingText(
            String(item.name).replace(/:$/, '')
          )}</h3>
          <p style="margin: 0; color: #404040; font-size: 13px; line-height: 1.8;">${sanitizeInlineStrong(
            item.description
          )}</p>
        </div>
      </div>
    </div>`
        )
        .join('\n    ');

      const summaryHtml = d.ingredientsSummary
        ? `<p style="margin: 0 0 12px 0; color: #404040; font-size: 13px; line-height: 1.85;">${sanitizeInlineStrong(
            d.ingredientsSummary
          )}</p>`
        : '';

      const cautionHtml = d.ingredientsCaution
        ? `<div style="display: flex; align-items: flex-start; gap: 8px; background-color: #f9fafb; border: 1px solid #e5e7eb; border-right: 4px solid #d97706; border-radius: 10px; padding: 10px 12px; margin-top: 10px; box-sizing: border-box;">
    <span style="margin-top: 2px; flex-shrink: 0;">${renderSvgIcon('alert', '#d97706', 17)}</span>
    <p style="margin: 0; color: #374151; font-size: 13px; line-height: 1.8;">${sanitizeInlineStrong(
      d.ingredientsCaution
    )}</p>
  </div>`
        : '';

      const shelfLifeHtml = d.ingredientsShelfLife
        ? `<div style="display: flex; align-items: center; gap: 8px; background-color: #ffffff; border: 1px solid #ececec; border-radius: 10px; padding: 9px 12px; margin-top: 8px; box-sizing: border-box;">
    <span style="flex-shrink: 0;">${renderSvgIcon('calendar', '#737373', 16)}</span>
    <p style="margin: 0; color: #374151; font-size: 13px; line-height: 1.7;">${sanitizeInlineStrong(
      d.ingredientsShelfLife
    )}</p>
  </div>`
        : '';

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge(isProduct ? 'ترکیبات و حساسیت' : 'اجزای کلیدی و هشدارها'),
    d.ingredientsHeading || (isProduct ? 'ترکیبات موثر و نکات حساسیت' : 'عوامل کلیدی و نکات احتیاطی'),
    'leaf',
    false,
    pk,
    isProduct ? 'ترکیبات موثر و نکات حساسیت' : 'عوامل کلیدی و نکات احتیاطی'
  )}
  ${summaryHtml}
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 10px;">
    ${cards}
  </div>
  ${cautionHtml}
  ${shelfLifeHtml}
</div>`);
    }
  }

  // Section: Usage Steps
  if (toggles.usage) {
    const steps = (Array.isArray(d.usageSteps) ? d.usageSteps : []).filter(
      (s) => s && s.title && s.description
    );
    if (steps.length > 0 || d.usageParagraph) {
      const defaultIcons = ['layers', 'droplet', 'brush', 'hand', 'sun'];
      const stepsGridHtml =
        steps.length > 0
          ? `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr)); gap: 10px; margin-top: 12px;">
    ${steps
      .slice(0, 4)
      .map((step, idx) => {
        const icon = String(step.icon || defaultIcons[idx] || 'sparkles');
        return `<div style="${SUBTLE_BOX_STYLE} display: flex; flex-direction: column; gap: 8px; min-width: 0; background-color: #fffbfc; border-color: #f0e3e6;">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
        <span style="display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 999px; background-color: #f3f4f6; color: #525252; font-size: 12px; font-weight: bold;">${toPersianDigits(
          idx + 1
        )}</span>
        ${renderSvgIcon(icon, '#8c5a3c', 20)}
      </div>
      <h3 style="${H3_STYLE} color: #171717; font-size: 14px; margin: 0;">${cleanHeadingNoPrimary(step.title, pk, 'مرحله مصرف')}</h3>
      <p style="margin: 0; color: #404040; font-size: 12.5px; line-height: 1.8;">${sanitizeInlineStrong(
        step.description
      )}</p>
    </div>`;
      })
      .join('\n    ')}
  </div>`
          : '';

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge(isProduct ? 'روش استفاده' : 'مراحل اجرایی'),
    d.usageHeading || (isProduct ? 'نحوه استفاده صحیح' : 'مراحل پیاده سازی'),
    'hand',
    false,
    pk,
    isProduct ? 'نحوه استفاده صحیح' : 'مراحل پیاده سازی'
  )}
  ${
    d.usageParagraph
      ? `<p style="margin: 0; line-height: 1.9; font-size: 14px; color: #333333;">${sanitizeInlineStrong(d.usageParagraph)}</p>`
      : ''
  }
  ${stepsGridHtml}
</div>`);
    }
  }

  // Section: Routine + Time/Area
  if (toggles.routine) {
    const steps = (Array.isArray(d.routineSteps) ? d.routineSteps : []).filter(
      (s) => s && s.title && s.description
    );
    if (steps.length > 0) {
      const hasCurrent = steps.some((s) => Boolean(s.isCurrent));
      const cards = steps
        .slice(0, 4)
        .map((step, idx) => {
          const isCurrent = hasCurrent
            ? Boolean(step.isCurrent)
            : idx === Math.min(2, steps.length - 1);
          const tagText = stripTagsPlain(step.tag || step.title || '');
          return `<div style="border: ${
            isCurrent ? '2px solid #dc143c' : '1px solid #ececec'
          }; border-radius: 12px; padding: 12px; background-color: ${
            isCurrent ? '#fff8f9' : '#ffffff'
          }; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; min-width: 0; box-sizing: border-box;">
      <div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 8px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 999px; background-color: ${
            isCurrent ? '#171717' : '#a3a3a3'
          }; color: #ffffff; font-size: 12px; font-weight: normal;">${toPersianDigits(idx + 1)}</span>
          ${isCurrent ? renderSvgIcon('star', '#dc143c', 16) : renderSvgIcon('check', '#a3a3a3', 14)}
        </div>
        ${step.stage ? `<div style="color: #737373; font-size: 11px; margin-bottom: 2px;">${cleanHeadingText(step.stage)}</div>` : ''}
        <h3 style="${H3_STYLE} color: #171717; font-size: 14px; margin: 0 0 6px 0;">${cleanHeadingNoPrimary(step.title, pk, 'مرحله روتین')}</h3>
        <p style="margin: 0; color: #404040; font-size: 12.5px; line-height: 1.75;">${sanitizeInlineStrong(
          step.description
        )}</p>
      </div>
      <div style="margin-top: 4px;">
        <span style="display: inline-block; background-color: ${
          isCurrent ? '#171717' : '#f3f4f6'
        }; color: ${
          isCurrent ? '#ffffff' : '#525252'
        }; border-radius: 999px; padding: 4px 12px; font-size: 11px; font-weight: normal;">${escapeHtml(
          isCurrent ? (isProduct ? 'همین محصول' : 'همین مرحله') : tagText
        )}</span>
      </div>
    </div>`;
        })
        .join('\n    ');

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge(isProduct ? 'جای آن در روتین' : 'جایگاه در فرآیند'),
    d.routineHeading || (isProduct ? 'جای این محصول در روتین روزانه' : 'جایگاه این موضوع در استراتژی شما'),
    'target',
    false,
    pk,
    isProduct ? 'جای این محصول در روتین روزانه' : 'جایگاه این موضوع در استراتژی شما'
  )}
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr)); gap: 10px;">
    ${cards}
  </div>
</div>`);
    }

    if (d.usageTime || d.usageArea) {
      blocks.push(`<div style="${BOX_STYLE}">
  <h2 style="${H2_STYLE} display: flex; align-items: center; gap: 8px;">${renderSvgIcon('clock', '#dc143c', 19)}<span>${
        isProduct ? 'زمان استفاده و ناحیه قابل استفاده' : 'زمان مناسب و دامنه کاربرد'
      }</span></h2>
  <ul style="margin: 0; padding-right: 20px; line-height: 1.9;">
    ${d.usageTime ? `<li><strong>زمان مناسب:</strong> ${sanitizeInlineStrong(d.usageTime)}</li>` : ''}
    ${d.usageArea ? `<li><strong>ناحیه و دامنه کاربرد:</strong> ${sanitizeInlineStrong(d.usageArea)}</li>` : ''}
  </ul>
</div>`);
    }
  }

  // Section: FAQs (concise 5 Q&As to stay strictly within 500-900 words)
  if (toggles.faqs) {
    const faqs = (Array.isArray(d.faqs) ? d.faqs : [])
      .filter((item) => item && stripTagsPlain(item.question) && String(item.answer || '').trim())
      .slice(0, 5);
    if (faqs.length > 0) {
      const faqCardsHtml = faqs
        .map((faq, i) => {
          const mb = i === faqs.length - 1 ? '0' : '10px';
          return `<div style="background-color: #fff8f9; border: 1px solid #f5c2cc; border-right: 4px solid #dc143c; border-radius: 10px; padding: 12px 14px; margin-bottom: ${mb}; box-sizing: border-box;">
    <h3 style="${H3_STYLE} font-size: 14.5px; display: flex; align-items: flex-start; gap: 6px; line-height: 1.6;">
      <span style="display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; border-radius: 999px; background-color: #dc143c; color: #ffffff; font-size: 11px; font-weight: normal; margin-top: 1px;">${toPersianDigits(
        i + 1
      )}</span>
      <span>${cleanHeadingNoPrimary(faq.question, pk, 'سوال متداول درباره این محصول')}</span>
    </h3>
    <p style="margin: 0; color: #333333; font-size: 13.5px; line-height: 1.85; padding-right: 28px;">${sanitizeInlineStrong(
      faq.answer
    )}</p>
  </div>`;
        })
        .join('\n  ');

      blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    nextBadge('پرسش های پرتکرار'),
    d.faqHeading || (isProduct ? 'برخی از سوالات شما قبل از خرید' : 'سوالات پرتکرار کاربران'),
    'help',
    false,
    pk,
    isProduct ? 'برخی از سوالات شما قبل از خرید' : 'سوالات پرتکرار کاربران'
  )}
  ${faqCardsHtml}
</div>`);
    }
  }

  // Section: Closing Brand / Trust Box
  if (toggles.closing && d.closingParagraph) {
    const cleanStore = stripTagsPlain(opts.storeName);
    const closingTitle = isProduct
      ? `خرید ${pk || 'این محصول'} با بهترین قیمت از فروشگاه اینترنتی لوازم آرایشی اصل تیروژ`
      : d.closingHeading ||
        (cleanStore
          ? `جمع بندی نهایی از تیم تحریریه ${cleanStore}`
          : 'جمع بندی نهایی و نکات کلیدی');

    const tiroojhTrustResumeHtml =
      '<p style="margin: 0; padding-top: 10px; border-top: 1px dashed #f5c2cc; line-height: 1.9; color: #404040; font-size: 13px;">فروشگاه اینترنتی تیروژ مرجع معتبر خرید لوازم آرایشی اصل، محصولات تخصصی پوست و مو، مراقبت بدن و کودک، بهداشتی و عطر و ادکلن اورجینال است که تنوع کاملی از برندهای معتبر را با بهترین قیمت بازار عرضه می کند. با ضمانت اصالت و سلامت کالا، مشاوره تخصصی، ارسال سریع به تمام نقاط کشور و امکان بازگشت و تعویض، خریدی مطمئن و اقتصادی را با شعار کیفیت و زیبایی در کنار هم در تیروژ تجربه کنید.</p>';

    blocks.push(`<div style="${BOX_STYLE}">
  ${renderSectionHeader(
    isProduct ? 'خرید اورجینال' : 'جمع بندی تخصصی',
    closingTitle,
    'shield',
    true
  )}
  <p style="margin: 0 0 10px 0; line-height: 1.9; color: #262626; font-size: 14px;">${sanitizeInlineStrong(d.closingParagraph)}</p>
  ${tiroojhTrustResumeHtml}
</div>`);
  }

  const compactedBlocks = blocks.map((block) => compactHtmlBlock(block));
  const wrappedHtml =
    compactedBlocks.length > 0
      ? `<div class="sca-tiroojh-wrap" dir="rtl">${compactedBlocks.join('')}</div>`
      : '';

  return {
    html: removeHalfSpaces(wrappedHtml),
    cleanParagraphs: cleanPlainParagraphs,
    sectionCount: blocks.length,
  };
}
