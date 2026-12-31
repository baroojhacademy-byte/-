import express from 'express';
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import JSZip from 'jszip';
import * as cheerio from 'cheerio';
import { GoogleGenAI, Type } from '@google/genai';
import { buildWpPluginFiles } from './shared/wpPluginFiles.js';
import {
  buildMergedAppendHtml,
  buildShortDescriptionHtml,
  DEFAULT_TIROOJH_SECTIONS,
  enforceMetaDescription,
  OutputMode,
  sanitizeHalfSpacesDeep,
  stripBannedPhrasesDeep,
  stripTagsPlain,
  TiroojhSectionToggles,
  TiroojhStructuredPayload,
} from './shared/tiroojhTemplate.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const CURRENT_PLUGIN_VERSION = '2.1.0';
const SYNC_CONFIG_PATH = path.resolve(__dirname, '.sca-sync-config.json');
const SAFE_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isVersionBelow(installed: string, required: string): boolean {
  const parse = (v: string) =>
    String(v || '0.0.0')
      .replace(/[^0-9.]/g, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(installed);
  const b = parse(required);
  for (let i = 0; i < 3; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av < bv) return true;
    if (av > bv) return false;
  }
  return false;
}

interface GenerationLogEntry {
  id: string;
  timestamp: string;
  source: 'wordpress_plugin' | 'web_studio';
  siteUrl: string;
  targetUrl: string;
  title: string;
  contentType: 'product' | 'article';
  paragraphCount: number;
  wordCount: number;
  noveltyScore: number;
  zwnjCount: number;
  pushedStatus?: 'publish' | 'draft' | 'keep';
}

interface UnifiedSyncConfig {
  unifiedKey: string;
  siteUrl: string;
  connected: boolean;
  siteName: string;
  pluginVersion: string;
  lastHeartbeat: string | null;
  lastError: string | null;
  processedJobsCount: number;
}

const generationLogs: GenerationLogEntry[] = [];

function generateUnifiedKey(): string {
  return 'sca_' + crypto.randomBytes(16).toString('hex');
}

function normalizeSiteUrl(raw: string): string {
  let clean = String(raw || '').trim();
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) {
    clean = 'https://' + clean;
  }
  const parsed = new URL(clean);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('آدرس سایت باید با http یا https شروع شود.');
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

function loadSyncConfig(): UnifiedSyncConfig {
  const defaults: UnifiedSyncConfig = {
    unifiedKey: generateUnifiedKey(),
    siteUrl: '',
    connected: false,
    siteName: '',
    pluginVersion: '',
    lastHeartbeat: null,
    lastError: null,
    processedJobsCount: 0,
  };

  try {
    if (fs.existsSync(SYNC_CONFIG_PATH)) {
      const raw = fs.readFileSync(SYNC_CONFIG_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<UnifiedSyncConfig>;
      const merged: UnifiedSyncConfig = {
        unifiedKey:
          typeof parsed.unifiedKey === 'string' && parsed.unifiedKey.trim().length >= 8
            ? parsed.unifiedKey.trim()
            : defaults.unifiedKey,
        siteUrl: typeof parsed.siteUrl === 'string' ? parsed.siteUrl.trim() : '',
        connected: Boolean(parsed.connected && parsed.siteUrl),
        siteName: typeof parsed.siteName === 'string' ? parsed.siteName : '',
        pluginVersion: typeof parsed.pluginVersion === 'string' ? parsed.pluginVersion : '',
        lastHeartbeat: typeof parsed.lastHeartbeat === 'string' ? parsed.lastHeartbeat : null,
        lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
        processedJobsCount:
          typeof parsed.processedJobsCount === 'number' ? parsed.processedJobsCount : 0,
      };
      return merged;
    }
  } catch {
    // Fall back to fresh config
  }

  saveSyncConfig(defaults);
  return defaults;
}

function saveSyncConfig(cfg: UnifiedSyncConfig): void {
  try {
    fs.writeFileSync(SYNC_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch {
    // Non-fatal in read-only environments
  }
}

const syncConfig: UnifiedSyncConfig = loadSyncConfig();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('کلید GEMINI_API_KEY در تنظیمات سرور تعریف نشده است.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getBaseUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto =
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

/**
 * Deterministic sanitizer enforcing Requirement #8:
 * Zero ZWNJ (half-space), zero zero-width chars, zero HTML attributes/wrappers.
 */
function stripHalfSpacesAndExtraCode(input: string): string {
  return String(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/```[a-zA-Z]*\s*/g, '')
    .replace(/```/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/&zwnj;|&#8204;|&#x200c;|&#x200C;|&zwj;|&#8205;|&#x200d;|&#x200D;|&shy;/gi, '')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/&nbsp;|&#160;|\u00A0/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countZwnj(text: string): number {
  const matches = text.match(/[\u200B-\u200D\uFEFF]/g);
  return matches ? matches.length : 0;
}

function countWords(text: string): number {
  const clean = text.replace(/<[^>]+>/g, ' ').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

/**
 * Computes lexical novelty percentage (0-100) via 3-gram overlap against existing content.
 */
function computeNoveltyScore(existingText: string, newText: string): number {
  const normalize = (str: string) =>
    stripHalfSpacesAndExtraCode(str)
      .toLowerCase()
      .replace(/[.,،؛:!?؟«»()"'[\]{}]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1);

  const oldTokens = normalize(existingText);
  const newTokens = normalize(newText);

  if (oldTokens.length < 5 || newTokens.length < 5) {
    return 100;
  }

  const oldTrigrams = new Set<string>();
  for (let i = 0; i <= oldTokens.length - 3; i++) {
    oldTrigrams.add(`${oldTokens[i]} ${oldTokens[i + 1]} ${oldTokens[i + 2]}`);
  }

  let totalNewTrigrams = 0;
  let repeatedTrigrams = 0;
  for (let i = 0; i <= newTokens.length - 3; i++) {
    totalNewTrigrams++;
    const tri = `${newTokens[i]} ${newTokens[i + 1]} ${newTokens[i + 2]}`;
    if (oldTrigrams.has(tri)) {
      repeatedTrigrams++;
    }
  }

  if (totalNewTrigrams === 0) return 100;
  const overlapRatio = repeatedTrigrams / totalNewTrigrams;
  return Math.max(0, Math.min(100, Math.round((1 - overlapRatio) * 100)));
}

interface ExtractedPageData {
  url: string;
  title: string;
  keywords: string[];
  contentType: 'product' | 'article';
  existingContent: string;
  wordCount: number;
  metaDescription: string;
  sourceMethod: string;
}

async function extractPageFromUrl(targetUrl: string): Promise<ExtractedPageData> {
  const parsedUrl = new URL(targetUrl);
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('فقط لینک‌های HTTP و HTTPS پشتیبانی می‌شوند.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  let html = '';
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': SAFE_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`سرور مقصد پاسخ خطای ${res.status} برگرداند.`);
    }
    html = await res.text();
  } finally {
    clearTimeout(timeout);
  }

  const $ = cheerio.load(html);

  const hasWoo =
    $('body').hasClass('single-product') ||
    $('.woocommerce-product-details__short-description').length > 0 ||
    $('meta[property="og:type"]').attr('content')?.includes('product') ||
    /\/product\//i.test(targetUrl);

  const contentType: 'product' | 'article' = hasWoo ? 'product' : 'article';

  const h1Title = $('h1').first().text().trim();
  const ogTitle = $('meta[property="og:title"]').attr('content')?.trim() || '';
  const docTitle = $('title').text().trim();
  const title = h1Title || ogTitle || docTitle || 'بدون عنوان';

  const metaDescription =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    '';

  const keywordSet = new Set<string>();
  const metaKeywords = $('meta[name="keywords"]').attr('content');
  if (metaKeywords) {
    metaKeywords.split(/[,،]/).forEach((k) => {
      const clean = k.trim();
      if (clean) keywordSet.add(clean);
    });
  }

  $('meta[property="article:tag"]').each((_, el) => {
    const tag = $(el).attr('content')?.trim();
    if (tag) keywordSet.add(tag);
  });

  $('.tagged_as a, .posted_in a, .tags-links a, .tagcloud a, a[rel="tag"]').each((_, el) => {
    const t = $(el).text().trim();
    if (t && t.length < 50) keywordSet.add(t);
  });

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const json = JSON.parse($(el).html() || '{}');
      const items = Array.isArray(json['@graph']) ? json['@graph'] : [json];
      for (const item of items) {
        if (typeof item?.keywords === 'string') {
          item.keywords.split(/[,،]/).forEach((k: string) => {
            const c = k.trim();
            if (c) keywordSet.add(c);
          });
        } else if (Array.isArray(item?.keywords)) {
          item.keywords.forEach((k: unknown) => {
            if (typeof k === 'string' && k.trim()) keywordSet.add(k.trim());
          });
        }
      }
    } catch {
      // Ignore malformed JSON-LD
    }
  });

  $(
    'script, style, noscript, iframe, svg, nav, header, footer, aside, .comments-area, #comments, .sidebar, .widget'
  ).remove();

  const contentSelectors = [
    '.woocommerce-Tabs-panel--description',
    '#tab-description',
    '.woocommerce-product-details__short-description',
    '.entry-content',
    '.post-content',
    'article .content',
    'article',
    'main',
  ];

  const collectedParagraphs: string[] = [];
  for (const selector of contentSelectors) {
    const container = $(selector).first();
    if (container.length > 0) {
      container.find('p, h2, h3, h4, li').each((_, el) => {
        const t = $(el).text().replace(/\s+/g, ' ').trim();
        if (t.length > 15) {
          collectedParagraphs.push(t);
        }
      });
      if (collectedParagraphs.join(' ').length > 120) {
        break;
      }
    }
  }

  if (collectedParagraphs.length === 0) {
    $('p').each((_, el) => {
      const t = $(el).text().replace(/\s+/g, ' ').trim();
      if (t.length > 25) {
        collectedParagraphs.push(t);
      }
    });
  }

  const existingContent = Array.from(new Set(collectedParagraphs)).join('\n\n').slice(0, 7500);
  const wordCount = countWords(existingContent);

  return {
    url: targetUrl,
    title,
    keywords: Array.from(keywordSet).slice(0, 12),
    contentType,
    existingContent,
    wordCount,
    metaDescription,
    sourceMethod: 'html_extractor',
  };
}

interface SeoGenerationInput {
  url?: string;
  siteUrl?: string;
  title?: string;
  existingContent?: string;
  keywords?: string[] | string;
  instruction?: string;
  paragraphCount?: number;
  contentType?: string;
  outputMode?: string;
  storeName?: string;
  includeSections?: Partial<TiroojhSectionToggles>;
  source?: 'wordpress_plugin' | 'web_studio';
}

interface SeoAuditSummary {
  mainKeyword: string;
  mainKeywordCount: number;
  secondaryKeywordCount: number;
  metaLength: number;
  sectionCount: number;
  headingsClean: boolean;
  bannedClicheCount: number;
}

interface SeoGenerationOutput {
  html: string;
  paragraphs: string[];
  paragraphCount: number;
  wordCount: number;
  zwnjCount: number;
  extraCodeCount: number;
  noveltyScore: number;
  keywordsUsed: string[];
  seoAngleSummary: string;
  outputMode: OutputMode;
  metaDescription: string;
  englishName: string;
  shortDescriptionHtml: string;
  mainKeywords: string[];
  secondaryKeywords: string[];
  seoAudit: SeoAuditSummary;
}

class AppApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

function formatGeminiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) {
    return error;
  }
  const raw = error instanceof Error ? error.message : String(error || '');

  if (
    raw.includes('429') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.toLowerCase().includes('quota')
  ) {
    return new AppApiError(
      'سهمیه رایگان روزانه سرویس هوش مصنوعی به پایان رسیده است (خطای ۴۲۹). برای افزایش سهمیه و ادامه کار بدون محدودیت، از منوی Settings > Secrets در AI Studio یک کلید API دارای حساب پرداختی (Billing) انتخاب کنید، یا پس از ریست شدن سهمیه روزانه دوباره تلاش کنید.',
      429
    );
  }

  if (
    raw.includes('403') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID')
  ) {
    return new AppApiError(
      'کلید سرویس هوش مصنوعی معتبر نیست یا دسترسی لازم را ندارد. لطفاً کلید خود را در بخش Settings > Secrets بررسی کنید.',
      403
    );
  }

  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return new AppApiError(
      'سرور هوش مصنوعی موقتاً شلوغ است. لطفاً چند ثانیه دیگر دوباره تلاش کنید.',
      503
    );
  }

  return new AppApiError(
    raw && !raw.trim().startsWith('{') ? raw : 'خطا در ارتباط با سرویس تولید محتوا. لطفاً دوباره تلاش کنید.',
    500
  );
}

async function generateWithFallbackModels(
  ai: GoogleGenAI,
  userPrompt: string,
  config: Record<string, unknown>
): Promise<string> {
  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown = null;

  for (let idx = 0; idx < candidateModels.length; idx++) {
    const modelName = candidateModels[idx];
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: userPrompt,
        config,
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('پاسخ خالی از مدل دریافت شد.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const errText = err instanceof Error ? err.message : String(err);
      const isRetryable =
        errText.includes('429') ||
        errText.includes('RESOURCE_EXHAUSTED') ||
        errText.includes('503') ||
        errText.includes('UNAVAILABLE') ||
        errText.includes('quota') ||
        errText.includes('پاسخ خالی');
      if (isRetryable && idx < candidateModels.length - 1) {
        continue;
      }
      throw formatGeminiError(err);
    }
  }

  throw formatGeminiError(lastError);
}

function countPhraseOccurrences(haystack: string, needle: string): number {
  const cleanHay = stripTagsPlain(haystack);
  const cleanNeedle = stripTagsPlain(needle);
  if (!cleanHay || !cleanNeedle) return 0;
  const escaped = cleanNeedle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (cleanHay.match(new RegExp(escaped, 'gi')) || []).length;
}

async function runSeoGeneration(input: SeoGenerationInput): Promise<SeoGenerationOutput> {
  const url = String(input.url || '').trim();
  const siteUrl = String(input.siteUrl || '').trim();
  const paragraphCount: 2 | 3 = Number(input.paragraphCount) === 2 ? 2 : 3;
  const contentType: 'product' | 'article' =
    input.contentType === 'article' ? 'article' : 'product';
  const outputMode: OutputMode =
    input.outputMode === 'pure_paragraphs' ? 'pure_paragraphs' : 'tiroojh_merged';
  const storeName = String(input.storeName || syncConfig.siteName || 'فروشگاه لوازم آرایشی تیروژ').trim();
  const instruction = String(input.instruction || '').trim();

  const sections: TiroojhSectionToggles = {
    ...DEFAULT_TIROOJH_SECTIONS,
    ...(input.includeSections || {}),
  };

  let title = String(input.title || '').trim();
  let existingContent = String(input.existingContent || '').trim();
  let keywords: string[] = Array.isArray(input.keywords)
    ? input.keywords.map((k) => String(k).trim()).filter(Boolean)
    : typeof input.keywords === 'string'
    ? input.keywords
        .split(/[,،]/)
        .map((k) => k.trim())
        .filter(Boolean)
    : [];

  if (!existingContent && url) {
    const extracted = await extractPageFromUrl(url);
    title = title || extracted.title;
    existingContent = extracted.existingContent;
    if (keywords.length === 0) {
      keywords = extracted.keywords;
    }
  }

  if (!title && !existingContent) {
    throw new Error('عنوان، متن موجود یا یک لینک معتبر برای بررسی لازم است.');
  }

  const ai = getGeminiClient();

  // =========================================================================
  // MODE A: Pure Paragraphs Only (<p>...</p>, zero extra HTML/CSS, zero ZWNJ)
  // =========================================================================
  if (outputMode === 'pure_paragraphs') {
    const systemInstruction = `شما یک متخصص ارشد سئو و تولید محتوای انسانی فارسی برای وردپرس و ووکامرس هستید.
وظیفه شما خواندن عنوان، کلمات کلیدی و متن فعلی یک ${contentType === 'product' ? 'محصول فروشگاه اینترنتی' : 'مقاله وبلاگ'} و نوشتن دقیقاً ${paragraphCount} پاراگراف جدید در ادامه آن است.

قوانین اجباری و غیرقابل نقض:
1. دقیقاً ${paragraphCount} پاراگراف بنویسید (هر پاراگراف ۵۵ تا ۷۵ کلمه، کامل و عمیق).
2. محتوای قبلی را به هیچ وجه بازنویسی، خلاصه یا تکرار نکنید. صرفاً نکات جدید و تکمیلی اضافه کنید.
3. از کلیشه‌های ماشینی و تکراری هوش مصنوعی مطلقاً پرهیز کنید: هرگز از «اگر به دنبال»، «در دنیای امروز»، «امروزه»، «بدون شک»، «تحولی شگرف»، «به ارمغان می آورد» استفاده نکنید.
4. سئو شده باشد: عنوان صفحه و کلمات کلیدی هدف را به‌صورت کاملاً طبیعی در متن بگنجانید و از کلمات کلیدی فرعی و LSI استفاده کنید.
5. قانون بسیار مهم نگارشی: به هیچ عنوان از نیم‌فاصله (U+200C) استفاده نکنید! تمام کلمات را با فاصله معمولی بنویسید (مثلا «می شود»، «ویژگی ها»، «پوست های»).
6. داخل متن پاراگراف‌ها هیچ تگ HTML، مارک‌داون، ایموجی، لینک یا کد اضافه قرار ندهید؛ فقط متن خالص فارسی.`;

    const userPrompt = `اطلاعات صفحه هدف:
- نوع صفحه: ${contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'}
- عنوان صفحه: ${title || 'نامشخص'}
- کلمات کلیدی هدف: ${keywords.length > 0 ? keywords.join('، ') : 'استخراج هوشمند از عنوان و متن'}
- دستور کاربر برای بخش جدید: ${instruction || 'محتوا را از نظر سئو و ارزش اطلاعاتی برای مخاطب تکمیل کن بدون اینکه نکات قبلی تکرار شوند.'}

متن فعلی موجود در صفحه (فقط برای مطالعه و پرهیز از تکرار):
"""
${existingContent.slice(0, 6500)}
"""

اکنون دقیقاً ${paragraphCount} پاراگراف خالص فارسی، سئو شده، غیرتکراری و بدون نیم‌فاصله بنویس تا به انتهای همین متن اضافه شود.`;

    const rawJson = await generateWithFallbackModels(ai, userPrompt, {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          paragraphs: {
            type: Type.ARRAY,
            description: `دقیقاً ${paragraphCount} پاراگراف خالص فارسی بدون نیم‌فاصله و بدون HTML`,
            items: { type: Type.STRING },
          },
          mainKeywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          secondaryKeywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          metaDescription: { type: Type.STRING },
          englishName: { type: Type.STRING },
          seoAngleSummary: { type: Type.STRING },
        },
        required: ['paragraphs', 'mainKeywords', 'secondaryKeywords', 'metaDescription', 'seoAngleSummary'],
      },
    });

    const parsed = stripBannedPhrasesDeep(
      sanitizeHalfSpacesDeep(JSON.parse(rawJson) as TiroojhStructuredPayload)
    );
    const cleanParagraphs = (Array.isArray(parsed.paragraphs) ? parsed.paragraphs : [])
      .map((p) => stripHalfSpacesAndExtraCode(p))
      .filter((p) => p.length > 0)
      .slice(0, paragraphCount);

    if (cleanParagraphs.length === 0) {
      throw new Error('مدل خروجی معتبری تولید نکرد.');
    }

    const pureHtml = cleanParagraphs.map((p) => `<p>${p}</p>`).join('\n\n');
    const zwnjCount = countZwnj(pureHtml);
    const plainNewText = cleanParagraphs.join(' ');
    const wordCount = countWords(plainNewText);
    const noveltyScore = computeNoveltyScore(existingContent, plainNewText);

    const mainKws = (parsed.mainKeywords || keywords.slice(0, 2)).map(stripTagsPlain).filter(Boolean);
    const primaryKw = mainKws[0] || keywords[0] || stripTagsPlain(title);
    const secKws = (parsed.secondaryKeywords || []).map(stripTagsPlain).filter(Boolean);
    const metaDesc = enforceMetaDescription(
      parsed.metaDescription || '',
      primaryKw,
      secKws,
      storeName,
      contentType
    );

    const logSource: 'wordpress_plugin' | 'web_studio' =
      input.source || (siteUrl ? 'wordpress_plugin' : 'web_studio');

    generationLogs.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      source: logSource,
      siteUrl: siteUrl || (logSource === 'wordpress_plugin' ? syncConfig.siteUrl : 'تست زنده پنل وب'),
      targetUrl: url || 'ورودی دستی',
      title: title || 'بدون عنوان',
      contentType,
      paragraphCount: cleanParagraphs.length,
      wordCount,
      noveltyScore,
      zwnjCount,
    });
    if (generationLogs.length > 50) generationLogs.length = 50;

    return {
      html: pureHtml,
      paragraphs: cleanParagraphs,
      paragraphCount: cleanParagraphs.length,
      wordCount,
      zwnjCount,
      extraCodeCount: 0,
      noveltyScore,
      keywordsUsed: [...mainKws, ...secKws].slice(0, 8),
      seoAngleSummary: stripHalfSpacesAndExtraCode(parsed.seoAngleSummary || ''),
      outputMode: 'pure_paragraphs',
      metaDescription: metaDesc,
      englishName: stripTagsPlain(parsed.englishName || ''),
      shortDescriptionHtml: '',
      mainKeywords: mainKws,
      secondaryKeywords: secKws,
      seoAudit: {
        mainKeyword: primaryKw,
        mainKeywordCount: countPhraseOccurrences(plainNewText, primaryKw),
        secondaryKeywordCount: secKws.length,
        metaLength: metaDesc.length,
        sectionCount: 1,
        headingsClean: true,
        bannedClicheCount: 0,
      },
    };
  }

  // =========================================================================
  // MODE B (DEFAULT): Merged Tiroojh SEO Visual Pattern + 2/3 Complementary SEO Paragraphs
  // =========================================================================
  const systemInstruction = `شما یک متخصص ارشد سئو تکنیکال، محتوای فارسی و توسعه‌دهنده وردپرس/ووکامرس هستید.
وظیفه شما تولید یک «بسته محتوای تکمیلی یکپارچه» در ادامه متن فعلی یک ${contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'} است که همزمان ۲ هدف را دقیقاً اجرا می‌کند:
الف) حفظ و تکمیل محتوای موجود بدون هیچ‌گونه تکرار یا بازنویسی مطالب قبلی صفحه؛
ب) پیاده‌سازی دقیق پترن و ساختار سئویی قالب تیروژ (باکس پاراگراف‌های تکمیلی، کارت‌های شناسنامه سریع، سازگاری، شاخص عملکرد، ویژگی‌ها و نتایج، دیدگاه واقعی کاربران، ترکیبات/نکات فنی، مراحل استفاده، جایگاه در روتین، سوالات پرتکرار FAQ و جمع‌بندی نهایی).

قوانین قطعی و غیرقابل نقض سئو و نگارش انسانی:
1. فرمت JSON خالص: داخل فیلدها هیچ تگ <div>، <h2>، <h3>، <p>، <ul>، <li>، <svg> یا style ننویسید؛ سرور به‌صورت خودکار تمام باکس‌های واکنش‌گرا و آیکون‌های SVG قالب تیروژ را می‌سازد.
2. بولد کردن کلمات کلیدی: ONLY از تگ <strong>...</strong> داخل متن پاراگراف‌ها و بولت‌ها فقط روی کلمه کلیدی اصلی و فرعی استفاده کنید.
3. تیترهای H2 و H3 کاملاً خالص باشند: داخل هیچ تیتر یا عنوان کارت یا سوال FAQ هرگز از <strong>، <b>، ** یا HTML استفاده نکنید!
4. ممنوعیت مطلق کلیشه‌های هوش مصنوعی: هرگز از «اگر به دنبال»، «کسانی که به دنبال»، «در دنیای امروز»، «امروزه»، «بدون شک»، «تحولی شگرف»، «به ارمغان می آورد»، «در جمع بندی» استفاده نکنید.
5. قانون مطلق نیم‌فاصله: هرگز از کاراکتر نیم‌فاصله (\\u200c) استفاده نکنید! همیشه با فاصله معمولی بنویسید («می شود»، «ویژگی ها»، «پوست های»، «نرم کننده»). هیچ ایموجی یا لینک هم قرار ندهید.
6. دقیقاً ${paragraphCount} پاراگراف تکمیلی جدید و غیرتکراری در آرایه paragraphs بنویسید (هر پاراگراف ۵۵ تا ۶۸ کلمه):
   - پاراگراف اول با <strong>[mainKeywords[0]]</strong> شروع شود و اطلاعات جدیدی اضافه کند که در متن فعلی صفحه نیامده است.
   - پاراگراف دوم <strong>[mainKeywords[0]]</strong> را یک‌بار به‌صورت طبیعی در میانه جمله بیاورد و با کلمه کلیدی فرعی تکمیل شود.
   ${paragraphCount === 3 ? '- پاراگراف سوم یک زاویه کاملاً کاربردی جدید (راهنمای انتخاب، تفاوت فنی، نکته نگهداری یا پاسخ به دغدغه اصلی کاربر) را طبق دستور کاربر اضافه کند بدون تکرار متن قبلی.' : ''}
7. کلمات کلیدی هدف:
   - mainKeywords[0]: کلمه کلیدی اصلی صفحه (برگرفته از کلمات کلیدی و عنوان صفحه). این عبارت دقیقاً در پاراگراف ۱، پاراگراف ۲، ingredientsSummary، usageParagraph و closingParagraph به کار برود و هرگز در تیترهای H2/H3 تکرار نشود تا از کیورد استافینگ جلوگیری شود!
   - secondaryKeywords: دقیقاً ۶ عبارت کلیدی فرعی ۲ تا ۴ کلمه‌ای متمایز (بدون پیشوند «خرید» یا «قیمت»، بدون صفت تکی مثل «ضد چروک»، بدون تکرار دقیق mainKeywords[0]) که به‌صورت متعادل در تیترهای H2/H3 بخش‌ها توزیع شوند.
8. نظرات کاربران (reviewsList): ۴ نظر کوتاه (۷ تا ۱۲ کلمه) با لحن محاوره‌ای طبیعی کاربران ایرانی — بدون ذکر نام فرد، شهر یا عبارت «گفت:». اگر در متن فعلی صفحه از قبل بخش «نظرات کاربران» وجود دارد، زوایا و تجربه‌های کاملاً جدید و غیرتکراری بنویس.
9. عدم تکرار بخش‌های موجود: اگر در متن فعلی صفحه از قبل «نحوه استفاده» یا «ویژگی ها» وجود دارد، در بخش‌های جدید صرفاً نکات تکمیلی حرفه‌ای، اشتباهات رایج، نکات ترکیبی در روتین و جزئیاتی را بنویس که در متن فعلی نیامده‌اند تا پس از ادغام هیچ تکراری حس نشود.
10. سوالات پرتکرار (faqs): دقیقاً ۸ پرسش و پاسخ کوتاه و کاربردی که در متن قبلی پاسخ داده نشده‌اند.
11. متادیسکریپشن (metaDescription): حداکثر ۱۵۴ کاراکتر، شامل ۲ بار کلمه کلیدی اصلی و کلمات فرعی با جداکننده " | ".`;

  const userPrompt = `اطلاعات صفحه هدف برای تکمیل محتوا (محتوای فعلی دست‌نخورده می‌ماند و این بخش به انتهای آن اضافه می‌شود):
- نوع صفحه: ${contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'}
- نام فروشگاه / برند برای باکس جمع‌بندی: ${storeName}
- عنوان صفحه: ${title || 'نامشخص'}
- کلمات کلیدی هدف: ${keywords.length > 0 ? keywords.join('، ') : 'استخراج هوشمند از عنوان و متن'}
- دستور اختصاصی کاربر برای محتوای جدید: ${instruction || 'محتوای صفحه را با زوایای کاربردی جدید، نکات انتخاب و نگهداری، سوالات پرتکرار و ساختار سئویی کامل تکمیل کن بدون اینکه جملات قبلی تکرار شوند.'}
- تعداد پاراگراف تکمیلی در باکس ابتدایی: دقیقاً ${paragraphCount} پاراگراف

متن فعلی موجود در صفحه (فقط برای مطالعه و پرهیز کامل از تکرار):
"""
${existingContent.slice(0, 6000)}
"""

اکنون خروجی کامل JSON ساختاریافته (شامل دقیقاً ${paragraphCount} پاراگراف غیرتکراری + تمام کارت‌های بصری قالب تیروژ + متادیسکریپشن + توضیح کوتاه + نام انگلیسی) را بدون نیم‌فاصله تولید کن.`;

  const structuredSchema = {
    type: Type.OBJECT,
    properties: {
      englishName: { type: Type.STRING, description: 'نام دقیق انگلیسی محصول یا عبارت موضوعی مقاله' },
      metaDescription: { type: Type.STRING, description: 'متادیسکریپشن حداکثر ۱۵۴ کاراکتر با جداکننده |' },
      mainKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
      secondaryKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
      seoAngleSummary: { type: Type.STRING, description: 'توضیح یک خطی درباره زاویه جدید و تفاوت با متن قبلی' },
      paragraphs: {
        type: Type.ARRAY,
        description: `دقیقاً ${paragraphCount} پاراگراف تکمیلی جدید (هر کدام ۵۵ تا ۶۸ کلمه، فقط <strong> روی کلمات کلیدی)`,
        items: { type: Type.STRING },
      },
      shortFeatures: {
        type: Type.ARRAY,
        description: '۴ ویژگی کلیدی کوتاه برای توضیح کوتاه ووکامرس',
        items: { type: Type.STRING },
      },
      shortDetails: {
        type: Type.ARRAY,
        description: '۴ تا ۵ ردیف مشخصات کلیدی (label و value)',
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.STRING },
          },
          required: ['label', 'value'],
        },
      },
      quickSpecsHeading: { type: Type.STRING },
      quickSpecs: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.STRING },
            icon: { type: Type.STRING },
          },
          required: ['label', 'value'],
        },
      },
      compatibilityHeading: { type: Type.STRING },
      compatibilityList: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            target: { type: Type.STRING },
            status: { type: Type.STRING, description: 'suitable یا caution یا not_suitable' },
            advice: { type: Type.STRING },
          },
          required: ['target', 'status', 'advice'],
        },
      },
      visualMetersHeading: { type: Type.STRING },
      visualMeters: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            icon: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            activeIndex: { type: Type.INTEGER },
            description: { type: Type.STRING },
          },
          required: ['title', 'options', 'activeIndex', 'description'],
        },
      },
      propertiesHeading: { type: Type.STRING },
      propertiesList: { type: Type.ARRAY, items: { type: Type.STRING } },
      resultsHeading: { type: Type.STRING },
      resultsList: { type: Type.ARRAY, items: { type: Type.STRING } },
      reviewsHeading: { type: Type.STRING },
      reviewsList: { type: Type.ARRAY, items: { type: Type.STRING } },
      ingredientsHeading: { type: Type.STRING },
      ingredientsSummary: { type: Type.STRING },
      ingredientsList: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ['name', 'description'],
        },
      },
      ingredientsCaution: { type: Type.STRING },
      ingredientsShelfLife: { type: Type.STRING },
      usageHeading: { type: Type.STRING },
      usageParagraph: { type: Type.STRING },
      usageSteps: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            icon: { type: Type.STRING },
          },
          required: ['title', 'description'],
        },
      },
      routineHeading: { type: Type.STRING },
      routineSteps: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            stage: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            tag: { type: Type.STRING },
            isCurrent: { type: Type.BOOLEAN },
          },
          required: ['title', 'description', 'isCurrent'],
        },
      },
      usageTime: { type: Type.STRING },
      usageArea: { type: Type.STRING },
      faqHeading: { type: Type.STRING },
      faqs: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            answer: { type: Type.STRING },
          },
          required: ['question', 'answer'],
        },
      },
      closingHeading: { type: Type.STRING },
      closingParagraph: { type: Type.STRING },
    },
    required: [
      'englishName',
      'metaDescription',
      'mainKeywords',
      'secondaryKeywords',
      'seoAngleSummary',
      'paragraphs',
      'shortFeatures',
      'shortDetails',
      'quickSpecsHeading',
      'quickSpecs',
      'compatibilityHeading',
      'compatibilityList',
      'visualMetersHeading',
      'visualMeters',
      'propertiesHeading',
      'propertiesList',
      'resultsHeading',
      'resultsList',
      'reviewsHeading',
      'reviewsList',
      'ingredientsHeading',
      'ingredientsSummary',
      'ingredientsList',
      'ingredientsCaution',
      'ingredientsShelfLife',
      'usageHeading',
      'usageParagraph',
      'usageSteps',
      'routineHeading',
      'routineSteps',
      'usageTime',
      'usageArea',
      'faqHeading',
      'faqs',
      'closingHeading',
      'closingParagraph',
    ],
  };

  const rawJson = await generateWithFallbackModels(ai, userPrompt, {
    systemInstruction,
    maxOutputTokens: 16384,
    responseMimeType: 'application/json',
    responseSchema: structuredSchema,
  });

  const parsed = stripBannedPhrasesDeep(
    sanitizeHalfSpacesDeep(JSON.parse(rawJson) as TiroojhStructuredPayload)
  );

  const mainKws = (
    Array.isArray(parsed.mainKeywords) && parsed.mainKeywords.length > 0
      ? parsed.mainKeywords
      : keywords.slice(0, 2)
  )
    .map(stripTagsPlain)
    .filter(Boolean);
  const primaryKw = mainKws[0] || keywords[0] || stripTagsPlain(title);

  const rawSecKws = (Array.isArray(parsed.secondaryKeywords) ? parsed.secondaryKeywords : [])
    .map((k) => stripTagsPlain(k).replace(/^(?:خرید|قیمت)\s+/i, '').trim())
    .filter((k) => k && k !== primaryKw && !k.includes(primaryKw));
  const secondaryKws = Array.from(new Set(rawSecKws)).slice(0, 6);

  const { html: mergedHtml, cleanParagraphs, sectionCount } = buildMergedAppendHtml(parsed, {
    contentType,
    paragraphCount,
    storeName,
    sections,
    primaryKeyword: primaryKw,
  });

  if (!mergedHtml || cleanParagraphs.length === 0) {
    throw new Error('مدل خروجی معتبری تولید نکرد. لطفاً دوباره تلاش کنید.');
  }

  const shortDescriptionHtml = buildShortDescriptionHtml(parsed);
  const metaDescription = enforceMetaDescription(
    parsed.metaDescription || '',
    primaryKw,
    secondaryKws,
    storeName,
    contentType
  );
  const englishName = stripTagsPlain(parsed.englishName || '');

  const zwnjCount = countZwnj(mergedHtml);
  const plainAllNewText = stripTagsPlain(mergedHtml);
  const wordCount = countWords(plainAllNewText);
  const noveltyScore = computeNoveltyScore(existingContent, cleanParagraphs.join(' '));
  const seoAngleSummary = stripHalfSpacesAndExtraCode(parsed.seoAngleSummary || '');

  const logSource: 'wordpress_plugin' | 'web_studio' =
    input.source || (siteUrl ? 'wordpress_plugin' : 'web_studio');

  generationLogs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    source: logSource,
    siteUrl: siteUrl || (logSource === 'wordpress_plugin' ? syncConfig.siteUrl : 'تست زنده پنل وب'),
    targetUrl: url || 'ورودی دستی',
    title: title || 'بدون عنوان',
    contentType,
    paragraphCount: cleanParagraphs.length,
    wordCount,
    noveltyScore,
    zwnjCount,
  });
  if (generationLogs.length > 50) {
    generationLogs.length = 50;
  }

  return {
    html: mergedHtml,
    paragraphs: cleanParagraphs,
    paragraphCount: cleanParagraphs.length,
    wordCount,
    zwnjCount,
    extraCodeCount: 0,
    noveltyScore,
    keywordsUsed: [primaryKw, ...secondaryKws].filter(Boolean),
    seoAngleSummary,
    outputMode: 'tiroojh_merged',
    metaDescription,
    englishName,
    shortDescriptionHtml,
    mainKeywords: mainKws,
    secondaryKeywords: secondaryKws,
    seoAudit: {
      mainKeyword: primaryKw,
      mainKeywordCount: countPhraseOccurrences(plainAllNewText, primaryKw),
      secondaryKeywordCount: secondaryKws.length,
      metaLength: metaDescription.length,
      sectionCount,
      headingsClean: !/<h([23])\b[^>]*>(?:(?!<\/h\1>)[\s\S])*?<strong/i.test(mergedHtml),
      bannedClicheCount: countPhraseOccurrences(plainAllNewText, 'اگر به دنبال'),
    },
  };
}

interface WpRestResponse {
  ok: boolean;
  status: number;
  data: any;
  error?: string;
}

/**
 * Calls a WordPress plugin REST endpoint (/wp-json/sca/v1/... or ?rest_route=/sca/v1/...)
 * authenticated strictly with the single Unified Connection Key (X-SCA-Sync-Key).
 */
async function fetchWpRest(
  siteUrl: string,
  unifiedKey: string,
  routePath: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number } = {}
): Promise<WpRestResponse> {
  const cleanSite = normalizeSiteUrl(siteUrl);
  const cleanPath = routePath.startsWith('/') ? routePath : `/${routePath}`;
  const method = options.method || 'GET';
  const timeoutMs = options.timeoutMs || 18000;

  const endpoints = [
    `${cleanSite}/wp-json/sca/v1${cleanPath}`,
    `${cleanSite}/?rest_route=/sca/v1${cleanPath}`,
  ];

  let lastStatus = 0;
  let lastError = 'امکان برقراری ارتباط با افزونه روی سایت مقصد وجود ندارد.';

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': SAFE_USER_AGENT,
        'X-SCA-Sync-Key': unifiedKey,
      };
      if (method === 'POST') {
        headers['Content-Type'] = 'application/json; charset=utf-8';
      }

      const res = await fetch(endpoint, {
        method,
        signal: controller.signal,
        headers,
        body: method === 'POST' ? JSON.stringify(options.body ?? {}) : undefined,
      });

      const data = await res.json().catch(() => null);
      lastStatus = res.status;

      if (res.ok && data !== null) {
        return { ok: true, status: res.status, data };
      }

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          status: res.status,
          data,
          error:
            'کلید اتصال واحد مطابقت ندارد. مطمئن شوید دقیقاً همین کلید در تنظیمات افزونه وردپرس ذخیره شده است.',
        };
      }

      if (res.status === 404 && data?.code === 'rest_no_route') {
        lastError =
          'افزونه نسخه ۲.۱.۰ روی سایت مقصد فعال نیست یا پیوندهای یکتا نیاز به بازذخیره دارد.';
        continue;
      }

      if (data?.message) {
        lastError = String(data.message);
      } else {
        lastError = `پاسخ غیرمنتظره از سایت وردپرس (کد ${res.status}).`;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = 'پاسخ‌دهی سایت وردپرسی طولانی شد (Timeout).';
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, status: lastStatus, data: null, error: lastError };
}

/**
 * Reverse-Sync Background Poller:
 * While connected to a WordPress site via the single Unified Key, polls /jobs/pending
 * every 2.5s so generation requests triggered inside WordPress Admin complete seamlessly
 * with zero HTTP 403 errors (even in private preview or behind Iranian host WAFs).
 */
let isPollingWp = false;
const activeJobIds = new Set<string>();

async function pollWordPressJobsOnce() {
  if (!syncConfig.connected || !syncConfig.siteUrl || !syncConfig.unifiedKey) {
    return;
  }
  if (isPollingWp) {
    return;
  }
  isPollingWp = true;

  try {
    const res = await fetchWpRest(syncConfig.siteUrl, syncConfig.unifiedKey, '/jobs/pending', {
      method: 'GET',
      timeoutMs: 10000,
    });

    if (!res.ok) {
      syncConfig.lastError = res.error || 'خطا در همگام‌سازی پس‌زمینه با وردپرس';
      if (res.status === 401 || res.status === 403) {
        syncConfig.connected = false;
        saveSyncConfig(syncConfig);
      }
      return;
    }

    syncConfig.lastHeartbeat = new Date().toISOString();
    syncConfig.lastError = null;

    const jobs = Array.isArray(res.data?.jobs) ? res.data.jobs : [];
    for (const job of jobs) {
      const jobId = String(job?.job_id || '').trim();
      if (!jobId || activeJobIds.has(jobId)) {
        continue;
      }
      activeJobIds.add(jobId);

      // Process each job asynchronously so polling heartbeat stays responsive
      (async () => {
        try {
          const payload = job?.payload || {};
          const generated = await runSeoGeneration({
            url: payload.url,
            siteUrl: payload.site_url || syncConfig.siteUrl,
            title: payload.title,
            existingContent: payload.existing_content,
            keywords: payload.keywords,
            instruction: payload.instruction,
            paragraphCount: payload.paragraph_count,
            contentType: payload.content_type,
            outputMode: payload.output_mode,
            storeName: payload.store_name,
            includeSections: payload.include_sections,
            source: 'wordpress_plugin',
          });

          await fetchWpRest(syncConfig.siteUrl, syncConfig.unifiedKey, '/jobs/complete', {
            method: 'POST',
            timeoutMs: 18000,
            body: {
              job_id: jobId,
              result: {
                html: generated.html,
                outputMode: generated.outputMode,
                wordCount: generated.wordCount,
                noveltyScore: generated.noveltyScore,
                keywordsUsed: generated.keywordsUsed,
                metaDescription: generated.metaDescription,
                englishName: generated.englishName,
                shortDescriptionHtml: generated.shortDescriptionHtml,
                mainKeywords: generated.mainKeywords,
                secondaryKeywords: generated.secondaryKeywords,
              },
            },
          });

          syncConfig.processedJobsCount += 1;
          syncConfig.lastHeartbeat = new Date().toISOString();
          saveSyncConfig(syncConfig);
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err.message : 'خطای غیرمنتظره در تولید محتوا.';
          await fetchWpRest(syncConfig.siteUrl, syncConfig.unifiedKey, '/jobs/complete', {
            method: 'POST',
            timeoutMs: 12000,
            body: {
              job_id: jobId,
              error: errorMessage,
            },
          }).catch(() => null);
        } finally {
          activeJobIds.delete(jobId);
        }
      })();
    }
  } finally {
    isPollingWp = false;
  }
}

function verifyExternalUnifiedKey(req: express.Request): boolean {
  const headerKey = String(req.headers['x-sca-sync-key'] || '').trim();
  let bearerKey = '';
  const auth = String(req.headers['authorization'] || '').trim();
  if (/^Bearer\s+/i.test(auth)) {
    bearerKey = auth.replace(/^Bearer\s+/i, '').trim();
  }
  const provided = headerKey || bearerKey;
  if (!provided) {
    // Allow internal same-origin Web Studio calls without external header
    return !req.body?.site_url;
  }
  return provided === syncConfig.unifiedKey;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Enable CORS on /api/wp-plugin/* for WordPress plugin & browser requests
  app.use('/api/wp-plugin', (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-SCA-Sync-Key');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // --- Unified Single-Key Sync Config Endpoints ---

  app.get('/api/sync/config', (_req, res) => {
    res.json(syncConfig);
  });

  app.post('/api/sync/key', (req, res) => {
    try {
      const regenerate = Boolean(req.body?.regenerate);
      const customKey = String(req.body?.unifiedKey || '').trim();

      if (regenerate) {
        syncConfig.unifiedKey = generateUnifiedKey();
        syncConfig.connected = false;
        syncConfig.lastError = null;
      } else {
        if (customKey.length < 8) {
          return res.status(400).json({
            error: 'کلید اتصال واحد باید حداقل ۸ کاراکتر باشد.',
          });
        }
        syncConfig.unifiedKey = customKey;
      }

      saveSyncConfig(syncConfig);
      res.json(syncConfig);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در ذخیره کلید واحد.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/sync/connect', async (req, res) => {
    try {
      const rawSiteUrl = String(req.body?.siteUrl || syncConfig.siteUrl || '').trim();
      const rawKey = String(req.body?.unifiedKey || syncConfig.unifiedKey || '').trim();

      if (!rawSiteUrl) {
        return res.status(400).json({ error: 'لطفاً آدرس سایت وردپرسی خود را وارد کنید.' });
      }
      if (rawKey.length < 8) {
        return res.status(400).json({ error: 'کلید اتصال واحد باید حداقل ۸ کاراکتر باشد.' });
      }

      const normalizedUrl = normalizeSiteUrl(rawSiteUrl);
      syncConfig.siteUrl = normalizedUrl;
      syncConfig.unifiedKey = rawKey;
      saveSyncConfig(syncConfig);

      const statusRes = await fetchWpRest(normalizedUrl, rawKey, '/status', {
        method: 'GET',
        timeoutMs: 18000,
      });

      if (!statusRes.ok || !statusRes.data?.ok) {
        syncConfig.connected = false;
        syncConfig.lastError =
          statusRes.error || 'اتصال به افزونه روی سایت وردپرسی برقرار نشد.';
        saveSyncConfig(syncConfig);
        return res.status(422).json({
          error: syncConfig.lastError,
          config: syncConfig,
        });
      }

      syncConfig.connected = true;
      syncConfig.siteName = String(statusRes.data.site_name || normalizedUrl);
      syncConfig.pluginVersion = String(statusRes.data.version || CURRENT_PLUGIN_VERSION);
      syncConfig.lastHeartbeat = new Date().toISOString();
      syncConfig.lastError = null;
      saveSyncConfig(syncConfig);

      // Immediately kick off a poll tick so WordPress receives heartbeat right away
      pollWordPressJobsOnce().catch(() => null);

      return res.json({
        ok: true,
        config: syncConfig,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'آدرس سایت معتبر نیست.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/sync/disconnect', (_req, res) => {
    syncConfig.connected = false;
    syncConfig.lastError = null;
    saveSyncConfig(syncConfig);
    res.json({ ok: true, config: syncConfig });
  });

  // --- Core WordPress Plugin API Endpoints ---

  app.get('/api/wp-plugin/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'WP SEO Content Appender API (Tiroojh Merged)',
      version: CURRENT_PLUGIN_VERSION,
      connected: syncConfig.connected,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/wp-plugin/extract', async (req, res) => {
    try {
      const url = String(req.body?.url || '').trim();
      if (!url) {
        return res.status(400).json({ error: 'لینک صفحه الزامی است.' });
      }
      const extracted = await extractPageFromUrl(url);
      res.json(extracted);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در خواندن لینک.';
      res.status(422).json({ error: message });
    }
  });

  app.post('/api/wp-plugin/generate', async (req, res) => {
    try {
      if (!verifyExternalUnifiedKey(req)) {
        return res.status(401).json({
          error:
            'کلید اتصال واحد (Unified Key) با کلید تنظیم‌شده در اپلیکیشن مطابقت ندارد. لطفاً هر دو طرف را یکسان تنظیم کنید.',
        });
      }

      const body = req.body || {};
      const result = await runSeoGeneration({
        url: body.url,
        siteUrl: body.site_url || body.siteUrl,
        title: body.title,
        existingContent: body.existing_content ?? body.existingContent,
        keywords: body.keywords,
        instruction: body.instruction,
        paragraphCount: body.paragraph_count ?? body.paragraphCount,
        contentType: body.content_type || body.contentType,
        outputMode: body.output_mode || body.outputMode,
        storeName: body.store_name || body.storeName,
        includeSections: body.include_sections || body.includeSections,
        source: body.site_url ? 'wordpress_plugin' : 'web_studio',
      });

      res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  // --- App -> WordPress Site Operations (automatically default to Unified Sync Config) ---

  app.post('/api/wp-site/test', async (req, res) => {
    try {
      const siteUrl = String(req.body?.siteUrl || syncConfig.siteUrl || '').trim();
      const syncKey = String(req.body?.syncKey || syncConfig.unifiedKey || '').trim();
      if (!siteUrl || !syncKey) {
        return res.status(400).json({ error: 'آدرس سایت و کلید اتصال واحد الزامی است.' });
      }

      const statusRes = await fetchWpRest(siteUrl, syncKey, '/status', { method: 'GET' });
      if (statusRes.ok && statusRes.data?.ok) {
        return res.json({
          ok: true,
          siteName: statusRes.data.site_name || siteUrl,
          homeUrl: statusRes.data.home_url || siteUrl,
          version: statusRes.data.version || CURRENT_PLUGIN_VERSION,
        });
      }

      return res.status(422).json({ error: statusRes.error || 'اتصال برقرار نشد.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'آدرس سایت معتبر نیست.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/wp-site/extract', async (req, res) => {
    try {
      const siteUrl = String(req.body?.siteUrl || syncConfig.siteUrl || '').trim();
      const syncKey = String(req.body?.syncKey || syncConfig.unifiedKey || '').trim();
      const targetUrl = String(req.body?.targetUrl || '').trim();

      if (!siteUrl || !syncKey || !targetUrl) {
        return res.status(400).json({
          error: 'آدرس سایت، کلید اتصال واحد و لینک صفحه الزامی هستند.',
        });
      }

      const extractRes = await fetchWpRest(siteUrl, syncKey, '/extract', {
        method: 'POST',
        body: { url: targetUrl },
      });

      if (extractRes.ok && extractRes.data && typeof extractRes.data.title === 'string') {
        const d = extractRes.data;
        return res.json({
          url: d.url || targetUrl,
          title: d.title,
          keywords: Array.isArray(d.keywords) ? d.keywords : [],
          contentType: d.content_type === 'product' ? 'product' : 'article',
          existingContent: d.existing_content || '',
          wordCount: Number(d.word_count || 0),
          postStatus: d.post_status || 'unknown',
          sourceMethod: 'wordpress_sync_api',
        });
      }

      return res
        .status(422)
        .json({ error: extractRes.error || 'امکان خواندن اطلاعات صفحه از وردپرس وجود ندارد.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در ارتباط با سایت وردپرس.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/wp-site/push', async (req, res) => {
    try {
      const siteUrl = String(req.body?.siteUrl || syncConfig.siteUrl || '').trim();
      const syncKey = String(req.body?.syncKey || syncConfig.unifiedKey || '').trim();
      const targetUrl = String(req.body?.targetUrl || '').trim();
      const html = String(req.body?.html || '').trim();
      const rawStatus = String(req.body?.postStatus || 'draft');
      const postStatus: 'publish' | 'draft' | 'keep' =
        rawStatus === 'publish' ? 'publish' : rawStatus === 'keep' ? 'keep' : 'draft';

      if (!siteUrl || !syncKey || !targetUrl || !html) {
        return res.status(400).json({
          error: 'ابتدا در نوار بالای صفحه سایت وردپرسی را با کلید واحد متصل کنید.',
        });
      }

      const requestedOutputMode =
        req.body?.outputMode === 'pure_paragraphs' ? 'pure_paragraphs' : 'tiroojh_merged';
      const requestedMergeMode =
        req.body?.mergeMode === 'append_only' ? 'append_only' : 'merge_styled';

      // Guard against outdated WP plugins (< 2.1.0) stripping Tiroojh visual cards, grids, and SVGs
      if (requestedOutputMode === 'tiroojh_merged') {
        let liveVersion = syncConfig.pluginVersion || '';
        if (!liveVersion || isVersionBelow(liveVersion, CURRENT_PLUGIN_VERSION)) {
          const checkRes = await fetchWpRest(siteUrl, syncKey, '/status', {
            method: 'GET',
            timeoutMs: 10000,
          });
          if (checkRes.ok && checkRes.data?.version) {
            liveVersion = String(checkRes.data.version);
            syncConfig.pluginVersion = liveVersion;
            saveSyncConfig(syncConfig);
          }
        }
        if (liveVersion && isVersionBelow(liveVersion, CURRENT_PLUGIN_VERSION)) {
          return res.status(422).json({
            error: `نسخه افزونه نصب‌شده روی سایت وردپرسی شما (${liveVersion}) قدیمی است و باعث حذف کارت‌ها، جداول و استایل‌های قالب تیروژ می‌شود! لطفاً ابتدا فایل ZIP نسخه ${CURRENT_PLUGIN_VERSION} را از دکمه «دانلود افزونه» در بالای همین صفحه دانلود کرده و در وردپرس جایگزین نسخه فعلی کنید، سپس مجدد آپلود نمایید.`,
          });
        }
      }

      const pushRes = await fetchWpRest(siteUrl, syncKey, '/sync-append', {
        method: 'POST',
        body: {
          url: targetUrl,
          html,
          post_status: postStatus,
          output_mode: requestedOutputMode,
          merge_mode: requestedMergeMode,
          meta_description: String(req.body?.metaDescription || ''),
          english_name: String(req.body?.englishName || ''),
          focus_keyword: String(req.body?.focusKeyword || ''),
          short_description: String(req.body?.shortDescriptionHtml || ''),
          update_seo_meta: Boolean(req.body?.updateSeoMeta),
          update_short_desc: Boolean(req.body?.updateShortDesc),
        },
      });

      if (pushRes.ok && pushRes.data?.post_id) {
        const d = pushRes.data;
        generationLogs.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          source: 'wordpress_plugin',
          siteUrl,
          targetUrl,
          title: String(req.body?.title || targetUrl),
          contentType: req.body?.contentType === 'product' ? 'product' : 'article',
          paragraphCount: (html.match(/<p>/g) || []).length,
          wordCount: countWords(html),
          noveltyScore: Number(req.body?.noveltyScore ?? 100),
          zwnjCount: countZwnj(html),
          pushedStatus: (d.post_status as 'publish' | 'draft' | 'keep') || postStatus,
        });
        if (generationLogs.length > 50) {
          generationLogs.length = 50;
        }

        return res.json({
          ok: true,
          postId: d.post_id,
          postStatus: d.post_status || postStatus,
          permalink: d.permalink || targetUrl,
          editLink: d.edit_link || '',
        });
      }

      return res
        .status(422)
        .json({ error: pushRes.error || 'آپلود محتوا به سایت وردپرسی ناموفق بود.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در ارسال محتوا به سایت مقصد.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/wp-plugin/logs', (_req, res) => {
    res.json({ logs: generationLogs });
  });

  // Return plugin files pre-paired with the single Unified Key
  app.get('/api/plugin/files', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const files = buildWpPluginFiles(baseUrl, syncConfig.unifiedKey);
    res.json({
      apiEndpoint: `${baseUrl}/api/wp-plugin/generate`,
      unifiedKey: syncConfig.unifiedKey,
      files,
    });
  });

  // Download installable WordPress plugin ZIP pre-paired with the single Unified Key
  app.get('/api/plugin/download', async (req, res) => {
    try {
      const baseUrl = getBaseUrl(req);
      const files = buildWpPluginFiles(baseUrl, syncConfig.unifiedKey);
      const zip = new JSZip();

      zip.file('seo-content-appender/', null, { dir: true, unixPermissions: '755' });
      zip.file('seo-content-appender/includes/', null, { dir: true, unixPermissions: '755' });

      for (const file of files) {
        zip.file(file.path, file.content, { unixPermissions: '644' });
      }

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        platform: 'UNIX',
        compression: 'DEFLATE',
        compressionOptions: { level: 9 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="seo-content-appender.zip"');
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در ساخت فایل ZIP افزونه.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Start lightweight Reverse-Sync job poller every 2.5 seconds
  setInterval(() => {
    pollWordPressJobsOnce().catch(() => null);
  }, 2500);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
