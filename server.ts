import express from 'express';
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import JSZip from 'jszip';
import * as cheerio from 'cheerio';
import { GoogleGenAI } from '@google/genai';
import { buildWpPluginFiles } from './shared/wpPluginFiles.js';
import {
  buildMergedAppendHtml,
  buildShortDescriptionHtml,
  deduplicateParagraphsList,
  deduplicateStructuredPayload,
  DEFAULT_TIROOJH_SECTIONS,
  detectRepetitionSignals,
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
const CURRENT_PLUGIN_VERSION = '2.4.1';
const MIN_TIROOJH_PUSH_VERSION = '2.1.0';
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
  imageUrl: string;
  imageUrls: string[];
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

  $('.tagged_as a, .tags-links a, .tagcloud a, a[rel="tag"]').each((_, el) => {
    const t = $(el).text().trim();
    if (t && t.length < 50) keywordSet.add(t);
  });

  const candidateImages: string[] = [];
  const pushImageCandidate = (raw?: string) => {
    const clean = String(raw || '').trim();
    if (!clean || clean.startsWith('data:') || clean.length < 5) return;
    if (/\.svg(\?|$)/i.test(clean) || /placeholder|woocommerce-placeholder|gravatar|avatar|emoji|spinner|loader|1x1/i.test(clean)) {
      return;
    }
    try {
      const abs = new URL(clean, targetUrl).toString();
      if (/^https?:\/\//i.test(abs) && !candidateImages.includes(abs)) {
        candidateImages.push(abs);
      }
    } catch {
      // Ignore invalid image URLs
    }
  };

  $(
    'meta[property="og:image:secure_url"], meta[property="og:image"], meta[name="twitter:image"], meta[name="twitter:image:src"]'
  ).each((_, el) => {
    pushImageCandidate($(el).attr('content'));
  });

  $(
    '.woocommerce-product-gallery__image a, .woocommerce-product-gallery__image img, .product-images img, .wp-post-image, article img, main img'
  ).each((_, el) => {
    const node = $(el);
    pushImageCandidate(
      node.attr('data-large_image') ||
        node.attr('data-src') ||
        node.attr('data-lazy-src') ||
        node.attr('href') ||
        node.attr('src')
    );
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
        if (typeof item?.image === 'string') {
          pushImageCandidate(item.image);
        } else if (Array.isArray(item?.image)) {
          item.image.forEach((img: unknown) => {
            if (typeof img === 'string') pushImageCandidate(img);
            else if (img && typeof (img as { url?: unknown }).url === 'string') {
              pushImageCandidate(String((img as { url?: unknown }).url));
            }
          });
        } else if (item?.image && typeof item.image.url === 'string') {
          pushImageCandidate(item.image.url);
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
  const imageUrls = candidateImages.slice(0, 3);

  return {
    url: targetUrl,
    title,
    keywords: Array.from(keywordSet).slice(0, 12),
    contentType,
    existingContent,
    wordCount,
    metaDescription,
    sourceMethod: 'html_extractor',
    imageUrl: imageUrls[0] || '',
    imageUrls,
  };
}

interface CategoryItemEntry {
  id: number;
  title: string;
  url: string;
  status: string;
  contentType: 'product' | 'article';
  wordCount: number;
  thumb: string;
  editUrl?: string;
}

/**
 * Fallback HTML scraper for any WordPress/WooCommerce category archive URL
 * (works even before connecting or updating the WP plugin to v2.2.0).
 */
async function extractCategoryItemsFromHtml(
  categoryUrl: string
): Promise<{
  categoryName: string;
  contentType: 'product' | 'article';
  items: CategoryItemEntry[];
  sourceMethod: string;
}> {
  const parsedUrl = new URL(categoryUrl);
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('فقط لینک‌های HTTP و HTTPS پشتیبانی می‌شوند.');
  }

  let categoryName = 'دسته‌بندی انتخاب‌شده';
  let contentType: 'product' | 'article' = /\/product-category\/|product_cat=/i.test(categoryUrl)
    ? 'product'
    : 'article';

  const seen = new Set<string>();
  const visitedPages = new Set<string>();
  const items: CategoryItemEntry[] = [];
  const normCategory = `${parsedUrl.origin}${parsedUrl.pathname}`.replace(/\/+$/, '');

  const pushCandidate = (rawHref: string, rawTitle: string, rawThumb = '') => {
    if (!rawHref) return;
    try {
      const u = new URL(rawHref, parsedUrl.origin);
      if (u.origin !== parsedUrl.origin) return;
      u.hash = '';
      if (
        /\/(product-category|category|tag|product-tag|cart|checkout|my-account|page)\//i.test(
          u.pathname
        ) ||
        /[?&](add-to-cart|orderby|min_price|max_price|filter_)=/i.test(u.search)
      ) {
        return;
      }
      u.search = '';
      const absUrl = u.toString();
      const normKey = absUrl.replace(/\/+$/, '');
      if (!normKey || normKey === normCategory || normKey === parsedUrl.origin || seen.has(normKey)) {
        return;
      }
      const cleanTitle = rawTitle.replace(/\s+/g, ' ').trim();
      if (!cleanTitle || cleanTitle.length < 3) return;

      seen.add(normKey);
      let thumb = '';
      if (rawThumb && !rawThumb.startsWith('data:')) {
        try {
          thumb = new URL(rawThumb, parsedUrl.origin).toString();
        } catch {
          thumb = '';
        }
      }
      items.push({
        id: items.length + 1,
        title: cleanTitle,
        url: absUrl,
        status: 'publish',
        contentType,
        wordCount: 0,
        thumb,
      });
    } catch {
      // Skip invalid URLs
    }
  };

  let nextPageUrl: string | null = categoryUrl;
  const maxPagesToScan = 25;

  for (let pageIndex = 0; pageIndex < maxPagesToScan && nextPageUrl; pageIndex++) {
    const normPage = nextPageUrl.replace(/\/+$/, '');
    if (visitedPages.has(normPage)) break;
    visitedPages.add(normPage);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    let html = '';
    try {
      const res = await fetch(nextPageUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': SAFE_USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
        },
      });
      if (!res.ok) {
        if (pageIndex === 0) {
          throw new Error(`سرور مقصد پاسخ خطای ${res.status} برگرداند.`);
        }
        break;
      }
      html = await res.text();
    } catch (err) {
      if (pageIndex === 0) throw err;
      break;
    } finally {
      clearTimeout(timeout);
    }

    const $ = cheerio.load(html);

    if (pageIndex === 0) {
      categoryName =
        $('h1.woocommerce-products-header__title, h1.page-title, h1.archive-title, h1')
          .first()
          .text()
          .trim() ||
        $('title').text().trim() ||
        'دسته‌بندی انتخاب‌شده';

      const isProductArchive =
        /\/product-category\/|product_cat=/i.test(categoryUrl) ||
        $('.products .product, .woocommerce-LoopProduct-link, .product-grid-item').length > 0;
      contentType = isProductArchive ? 'product' : 'article';
    }

    const beforeCount = items.length;

    if (contentType === 'product') {
      $(
        '.products .product, .product-grid-item, .product-small, .wd-product, li.product, .wc-block-grid__product'
      ).each((_, el) => {
        const card = $(el);
        const linkEl = card
          .find(
            'h2 a, h3 a, .wd-entities-title a, .woocommerce-loop-product__title a, a.woocommerce-LoopProduct-link'
          )
          .first();
        const href = linkEl.attr('href') || card.find('a[href*="/product/"]').first().attr('href') || '';
        const title =
          card
            .find('h2, h3, .wd-entities-title, .woocommerce-loop-product__title, .product-title')
            .first()
            .text() ||
          linkEl.attr('title') ||
          linkEl.text() ||
          '';
        const img = card.find('img').first();
        const thumb =
          img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src') || '';
        pushCandidate(href, title, thumb);
      });

      if (items.length === beforeCount && pageIndex === 0) {
        $('a[href*="/product/"]').each((_, el) => {
          const a = $(el);
          const title = a.attr('title') || a.text() || a.find('img').attr('alt') || '';
          const thumb = a.find('img').attr('data-src') || a.find('img').attr('src') || '';
          pushCandidate(a.attr('href') || '', title, thumb);
        });
      }
    } else {
      $('article, .post, .blog-post-loop, .wd-post, .entry').each((_, el) => {
        const card = $(el);
        const linkEl = card
          .find('h2 a, h3 a, .entry-title a, .post-title a, a[rel="bookmark"]')
          .first();
        const href = linkEl.attr('href') || '';
        const title = linkEl.text() || linkEl.attr('title') || '';
        const img = card.find('img').first();
        const thumb =
          img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src') || '';
        pushCandidate(href, title, thumb);
      });
    }

    if (items.length === beforeCount && pageIndex > 0) {
      break;
    }

    const rawNext =
      $('link[rel="next"]').attr('href') ||
      $('a.next.page-numbers, a.page-numbers.next, a[rel="next"], .woocommerce-pagination a.next')
        .first()
        .attr('href') ||
      '';

    if (rawNext) {
      try {
        const nextU = new URL(rawNext, parsedUrl.origin);
        nextPageUrl = nextU.origin === parsedUrl.origin ? nextU.toString() : null;
      } catch {
        nextPageUrl = null;
      }
    } else {
      nextPageUrl = null;
    }
  }

  return {
    categoryName,
    contentType,
    items,
    sourceMethod: 'html_category_scraper',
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
  mergeMode?: string;
  storeName?: string;
  includeSections?: Partial<TiroojhSectionToggles>;
  imageUrl?: string;
  imageUrls?: string[] | string;
  analyzeImages?: boolean | string | number;
  source?: 'wordpress_plugin' | 'web_studio';
}

interface VisionImageInput {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  data: string;
  sourceUrl: string;
}

interface SeoAuditSummary {
  mainKeyword: string;
  mainKeywordCount: number;
  secondaryKeywordCount: number;
  metaLength: number;
  sectionCount: number;
  headingsClean: boolean;
  bannedClicheCount: number;
  uniquenessScore?: number;
  duplicateCleanedCount?: number;
  overusedWordsCount?: number;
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
  visionUsed: boolean;
  analyzedImagesCount: number;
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

  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand') || raw.includes('TIMEOUT')) {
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

interface CandidateModelConfig {
  model: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
  timeoutMs: number;
  maxAttempts: number;
}

const CANDIDATE_MODELS: CandidateModelConfig[] = [
  { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal', timeoutMs: 90000, maxAttempts: 3 },
  { model: 'gemini-helium', thinkingLevel: 'minimal', timeoutMs: 65000, maxAttempts: 2 },
  { model: 'gemini-4-hydrogen', thinkingLevel: 'low', timeoutMs: 50000, maxAttempts: 1 },
];

// Tracks temporary cooldown timestamps only for quota-exhausted (429) or invalid models
const modelQuotaCooldownUntil = new Map<string, number>();

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fenced ? fenced[1] : trimmed).trim();
}

function detectSupportedImageMime(
  buf: Buffer,
  contentTypeHeader = ''
): VisionImageInput['mimeType'] | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.length >= 6 && (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a')) {
    return 'image/gif';
  }

  const normalized = contentTypeHeader.split(';')[0].trim().toLowerCase();
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'image/jpeg';
  if (normalized === 'image/png') return 'image/png';
  if (normalized === 'image/webp') return 'image/webp';
  if (normalized === 'image/gif') return 'image/gif';
  return null;
}

async function fetchProductImagesForVision(rawSources: string[]): Promise<VisionImageInput[]> {
  const uniqueSources = Array.from(
    new Set(rawSources.map((s) => String(s || '').trim()).filter(Boolean))
  ).slice(0, 3);

  const results: VisionImageInput[] = [];
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

  for (const src of uniqueSources) {
    if (src.startsWith('data:image/')) {
      const match = src.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
      if (match) {
        try {
          const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
          if (buf.length > 0 && buf.length <= MAX_IMAGE_BYTES) {
            const mimeType = detectSupportedImageMime(buf, match[1]);
            if (mimeType) {
              results.push({
                mimeType,
                data: buf.toString('base64'),
                sourceUrl: 'uploaded_image',
              });
            }
          }
        } catch {
          // Ignore malformed data URI
        }
      }
      continue;
    }

    if (!/^https?:\/\//i.test(src)) {
      continue;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(src, {
        signal: controller.signal,
        headers: {
          'User-Agent': SAFE_USER_AGENT,
          Accept: 'image/jpeg, image/png, image/webp, image/gif, image/*;q=0.8',
        },
      });
      if (!res.ok) continue;

      const contentLength = Number(res.headers.get('content-length') || 0);
      if (contentLength > MAX_IMAGE_BYTES) continue;

      const arrayBuf = await res.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) continue;

      const mimeType = detectSupportedImageMime(buf, res.headers.get('content-type') || '');
      if (!mimeType) continue;

      results.push({
        mimeType,
        data: buf.toString('base64'),
        sourceUrl: src,
      });
    } catch {
      // Gracefully skip unreachable images without blocking content generation
    } finally {
      clearTimeout(timer);
    }
  }

  return results;
}

async function generateWithFallbackModels(
  ai: GoogleGenAI,
  userPrompt: string,
  options: {
    systemInstruction: string;
    schema: Record<string, unknown>;
    maxOutputTokens?: number;
    images?: VisionImageInput[];
  }
): Promise<string> {
  const now = Date.now();
  const available = CANDIDATE_MODELS.filter((c) => (modelQuotaCooldownUntil.get(c.model) || 0) <= now);
  const orderedCandidates = available.length > 0 ? available : CANDIDATE_MODELS;

  let lastError: unknown = null;
  let lastTransientError: unknown = null;

  const interactionInput =
    options.images && options.images.length > 0
      ? [
          ...options.images.map((img) => ({
            type: 'image' as const,
            mime_type: img.mimeType,
            data: img.data,
          })),
          {
            type: 'text' as const,
            text: userPrompt,
          },
        ]
      : userPrompt;

  for (let idx = 0; idx < orderedCandidates.length; idx++) {
    const candidate = orderedCandidates[idx];

    for (let attempt = 1; attempt <= candidate.maxAttempts; attempt++) {
      let timer: ReturnType<typeof setTimeout> | null = null;
      try {
        const generationConfig: Record<string, unknown> = {};
        if (candidate.thinkingLevel) {
          generationConfig.thinking_level = candidate.thinkingLevel;
        }
        if (options.maxOutputTokens) {
          generationConfig.max_output_tokens = options.maxOutputTokens;
        }

        const interactionPromise = ai.interactions.create({
          model: candidate.model,
          input: interactionInput,
          system_instruction: options.systemInstruction,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: options.schema,
          },
          ...(Object.keys(generationConfig).length > 0 ? { generation_config: generationConfig } : {}),
          store: false,
        } as Parameters<typeof ai.interactions.create>[0]);

        const timeoutPromise = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`TIMEOUT: مدل ${candidate.model} بیش از حد مجاز طول کشید.`));
          }, candidate.timeoutMs);
        });

        const interaction = (await Promise.race([interactionPromise, timeoutPromise])) as {
          output_text?: string;
        };
        if (timer) clearTimeout(timer);

        const cleaned = stripJsonCodeFences(interaction.output_text ?? '');
        if (!cleaned) {
          throw new Error('پاسخ خالی از مدل دریافت شد.');
        }

        // Validate JSON syntax before accepting so truncated responses trigger retry/fallback
        JSON.parse(cleaned);
        modelQuotaCooldownUntil.delete(candidate.model);
        return cleaned;
      } catch (err) {
        if (timer) clearTimeout(timer);
        lastError = err;
        const errText = err instanceof Error ? err.message : String(err);

        const isAuthError =
          errText.includes('403') ||
          errText.includes('PERMISSION_DENIED') ||
          errText.includes('API_KEY_INVALID');
        if (isAuthError) {
          throw formatGeminiError(err);
        }

        const isQuota429 =
          errText.includes('429') ||
          errText.includes('RESOURCE_EXHAUSTED') ||
          errText.toLowerCase().includes('quota');
        if (isQuota429) {
          // Skip quota-exhausted model for 15 minutes so subsequent clicks stay fast
          modelQuotaCooldownUntil.set(candidate.model, Date.now() + 15 * 60 * 1000);
          break;
        }

        const isTransient =
          errText.includes('503') ||
          errText.includes('UNAVAILABLE') ||
          errText.toLowerCase().includes('high demand') ||
          errText.includes('TIMEOUT') ||
          errText.includes('پاسخ خالی') ||
          errText.includes('JSON') ||
          errText.includes('Unexpected end') ||
          errText.includes('fetch failed') ||
          errText.includes('ECONNRESET');

        if (isTransient) {
          lastTransientError = err;
          if (attempt < candidate.maxAttempts) {
            await sleepMs(1800 * attempt + Math.floor(Math.random() * 900));
            continue;
          }
          break;
        }

        // Non-transient model-specific error (e.g., 400/404): try next candidate if available
        if (idx < orderedCandidates.length - 1) {
          modelQuotaCooldownUntil.set(candidate.model, Date.now() + 5 * 60 * 1000);
          break;
        }
        throw formatGeminiError(err);
      }
    }
  }

  // Prefer reporting transient 503 over a secondary model's 429 quota error
  throw formatGeminiError(lastTransientError || lastError);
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
  const paragraphCount: 2 | 3 = Number(input.paragraphCount) === 3 ? 3 : 2;
  const contentType: 'product' | 'article' =
    input.contentType === 'article' ? 'article' : 'product';
  const outputMode: OutputMode =
    input.outputMode === 'pure_paragraphs' ? 'pure_paragraphs' : 'tiroojh_merged';
  const mergeMode: 'smart_merge' | 'merge_styled' | 'append_only' =
    input.mergeMode === 'append_only'
      ? 'append_only'
      : input.mergeMode === 'merge_styled'
      ? 'merge_styled'
      : 'smart_merge';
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

  const analyzeImages =
    input.analyzeImages === false ||
    input.analyzeImages === 'false' ||
    input.analyzeImages === '0' ||
    input.analyzeImages === 0
      ? false
      : true;

  let candidateImageUrls: string[] = [
    ...(Array.isArray(input.imageUrls)
      ? input.imageUrls.map((u) => String(u || '').trim())
      : typeof input.imageUrls === 'string'
      ? input.imageUrls.split(',').map((u) => u.trim())
      : []),
    String(input.imageUrl || '').trim(),
  ].filter(Boolean);

  if ((!existingContent || (analyzeImages && candidateImageUrls.length === 0)) && url) {
    try {
      const extracted = await extractPageFromUrl(url);
      title = title || extracted.title;
      if (!existingContent) {
        existingContent = extracted.existingContent;
      }
      if (keywords.length === 0) {
        keywords = extracted.keywords;
      }
      if (candidateImageUrls.length === 0 && extracted.imageUrls.length > 0) {
        candidateImageUrls = extracted.imageUrls;
      }
    } catch (err) {
      if (!title && !existingContent) {
        throw err;
      }
    }
  }

  if (!title && !existingContent) {
    throw new Error('عنوان، متن موجود یا یک لینک معتبر برای بررسی لازم است.');
  }

  const loadedImages: VisionImageInput[] =
    analyzeImages && candidateImageUrls.length > 0
      ? await fetchProductImagesForVision(candidateImageUrls)
      : [];

  const hasVisionImages = loadedImages.length > 0;
  const visionSystemNote = hasVisionImages
    ? `\nتحلیل بصری تصویر محصول (${loadedImages.length} تصویر پیوست شده): تصاویر واقعی محصول را با دقت بررسی کن و جزئیات واقعی قابل مشاهده در عکس (نوع بسته‌بندی مثل تیوپی/پمپی/قطره‌چکان/کاسه‌ای/شیشه‌ای/اسپری، رنگ بدنه یا بافت محصول، حجم/وزن یا درصد/SPF درج‌شده روی لیبل، نام و برند دقیق انگلیسی نوشته‌شده روی بسته‌بندی) را به‌طور دقیق در نگارش، نام انگلیسی، مشخصات سریع و توصیف محصول لحاظ کن. هرگز جزئیاتی که در تصویر یا متن وجود ندارد حدس نزن.`
    : '';
  const visionPromptNote = hasVisionImages
    ? `\n- تصاویر پیوست شده: ${loadedImages.length} تصویر واقعی از محصول پیوست شده است. حتماً عکس‌ها را ببین و ویژگی‌های ظاهری، نوع اپلیکاتور/بسته‌بندی، رنگ، حجم و متن روی لیبل را برای دقت بیشتر در متن و مشخصات (quickSpecs / englishName) استفاده کن.`
    : '';

  const exactH1Keyword = stripTagsPlain(title);
  const secondaryHintKeywords = keywords
    .map(stripTagsPlain)
    .filter((k) => k && k !== exactH1Keyword && k.length > 2)
    .slice(0, 8);

  const hasExisting = existingContent.trim().length > 25;
  const isSmartMerge = mergeMode === 'smart_merge' && hasExisting;

  const ai = getGeminiClient();

  // =========================================================================
  // MODE A: Pure Paragraphs Only (<p>...</p>, zero extra HTML/CSS, zero ZWNJ)
  // =========================================================================
  if (outputMode === 'pure_paragraphs') {
    const zeroRepetitionRule = `7. قانون بسیار مهم و مطلق عدم تکرار محتوا و کلمات (Zero Repetition):
   - ${
     isSmartMerge
       ? 'متن فعلی محصول/مقاله به‌طور کامل حذف می‌شود و خروجی جدید جایگزین آن خواهد شد؛ پس اطلاعات واقعی و فنی متن قبلی را با اطلاعات جدید و تحلیل تصویر میکس کن و به زبان کاملاً تازه و یکدست بنویس بدون آنکه جملات قبلی را کپی کنی یا دو بار یک نکته را بیایی.'
       : 'به هیچ وجه هیچ نکته، جمله یا ایده‌ای از «متن فعلی صفحه» را تکرار یا بازنویسی نکن؛ فقط زوایای کاملاً جدید و نکات ناگفته را بنویس.'
   }
   - پاراگراف‌های ۲ و ۳ نباید مفاهیم پاراگراف قبلی را تکرار کنند؛ هر پاراگراف باید موضوع و زاویه کاملاً متفاوتی داشته باشد.
   - هرگز از کلمات، صفات و عبارات توصیفی تکراری (مثل «بافت سبک»، «جذب سریع»، «فوق العاده»، «بسیار عالی»، «مؤثر»، «نرم و لطیف») پشت‌سرهم یا بیش از یک بار استفاده نکن؛ از واژگان متنوع و مترادف‌های تخصصی استفاده کن.
   - دو جمله پیاپی نباید با کلمات یا ساختار شروع یکسان (مثل «این محصول...») آغاز شوند و هیچ کلمه‌ای نباید دو بار کنار هم تکرار شود.`;

    const systemInstruction = `شما یک کارشناس باتجربه پوست، مو، آرایش و زیبایی و متخصص ارشد سئو فارسی هستید.
${
  isSmartMerge
    ? `محتوای قبلی این ${contentType === 'product' ? 'محصول فروشگاه اینترنتی' : 'مقاله وبلاگ'} قرار است به‌طور کامل حذف شود؛ وظیفه شما این است که اطلاعات ارزشمند قبلی را با نکات جدید ترکیب (میکس) کرده و دقیقاً ${paragraphCount} پاراگراف کاملاً تازه، یکپارچه و تخصصی به‌عنوان متن جدید جایگزین بنویسید.`
    : `وظیفه شما نوشتن دقیقاً ${paragraphCount} پاراگراف جدید و تخصصی در ادامه متن فعلی این ${contentType === 'product' ? 'محصول فروشگاه اینترنتی' : 'مقاله وبلاگ'} است.`
}

قوانین اجباری و غیرقابل نقض:
1. کلمه کلیدی اصلی دقیقاً عنوان H1 صفحه است: «${exactH1Keyword || 'عنوان صفحه'}».
2. دقیقاً ${paragraphCount} پاراگراف بنویس و هر پاراگراف حتماً حداقل ۳ خط کامل (۶۵ تا ۸۵ کلمه)، پرمغز و تخصصی باشد.
3. شروع اولین جمله پاراگراف اول حتماً با خود کلمه کلیدی اصلی («${exactH1Keyword || 'عنوان صفحه'}») آغاز شود و بار دوم دقیقاً در وسط‌های پاراگراف دوم بیاید.
4. لحن متن: نه خیلی رسمی و کتابی، نه خیلی محاوره‌ای؛ لحن یک کارشناس واقعی پوست و مو و زیبایی که راحت، شفاف و تخصصی ویژگی‌های خود محصول را توضیح می‌دهد.
5. از یاوه‌گویی، پرحرفی و کلیشه‌های ماشینی مطلقاً خودداری کن: هرگز از «اگر به دنبال»، «کسانی که به دنبال»، «در دنیای امروز»، «امروزه»، «بدون شک»، «تحولی شگرف»، «به ارمغان می آورد»، «انتخاب یک محصول استاندارد» استفاده نکن.
6. قانون مطلق نیم‌فاصله: هرگز از نیم‌فاصله (U+200C) استفاده نکن! همیشه با فاصله معمولی بنویس («می شود»، «ویژگی ها»، «پوست های»). فقط حروف فارسی و در صورت نیاز نام برند/ترکیب انگلیسی؛ هیچ تگ HTML، مارک‌داون، ایموجی یا لینک قرار نده.
${zeroRepetitionRule}${visionSystemNote}`;

    const userPrompt = `اطلاعات صفحه هدف:
- نوع صفحه: ${contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'}
- کلمه کلیدی اصلی (دقیقاً عنوان H1 صفحه): ${exactH1Keyword || 'نامشخص'}
- کلمات کلیدی فرعی پیشنهادی: ${secondaryHintKeywords.length > 0 ? secondaryHintKeywords.join('، ') : 'استخراج هوشمند از خود محصول'}
- دستور کاربر: ${
      instruction ||
      (isSmartMerge
        ? 'متن فعلی کاملاً حذف و جایگزین می‌شود؛ نکات واقعی قبلی را با ویژگی‌های جدید و تصویر محصول میکس کن و یک محتوای کاملاً تازه، یکپارچه و بدون تکرار بنویس.'
        : 'مستقیم و تخصصی نکات کلیدی، بافت، عملکرد واقعی و کاربرد همین محصول را بدون یاوه‌گویی و بدون هیچ محتوا یا کلمه تکراری بنویس.')
    }${visionPromptNote}

متن فعلی موجود در صفحه (${
      isSmartMerge
        ? 'محتوای قبلی پس از این تولید کامل حذف و با متن تازه جایگزین می‌شود — فقط حقایق کلیدی آن را با مطالب جدید میکس و کاملاً از نو بازنویسی کن'
        : 'فقط برای مطالعه و پرهیز کامل از تکرار جملات، ایده‌ها و واژگان آن'
    }):
"""
${existingContent.slice(0, 6500)}
"""

اکنون دقیقاً ${paragraphCount} پاراگراف خالص فارسی (هر کدام حداقل ۳ خط کامل / ۶۵ تا ۸۵ کلمه)، بدون نیم‌فاصله، بدون هیچ محتوای تکراری، بدون تکرار واژگان و بدون کلیشه تولید کن؛ پاراگراف اول دقیقاً با «${exactH1Keyword || 'عنوان صفحه'}» شروع شود.`;

    const pureSchema = {
      type: 'object',
      properties: {
        paragraphs: {
          type: 'array',
          description: `دقیقاً ${paragraphCount} پاراگراف خالص فارسی غیرتکراری بدون نیم‌فاصله و بدون HTML`,
          items: { type: 'string' },
        },
        mainKeywords: {
          type: 'array',
          items: { type: 'string' },
        },
        secondaryKeywords: {
          type: 'array',
          items: { type: 'string' },
        },
        metaDescription: { type: 'string' },
        englishName: { type: 'string' },
        seoAngleSummary: { type: 'string' },
      },
      required: ['paragraphs', 'mainKeywords', 'secondaryKeywords', 'metaDescription', 'seoAngleSummary'],
    };

    const rawJson = await generateWithFallbackModels(ai, userPrompt, {
      systemInstruction,
      images: loadedImages,
      schema: pureSchema,
    });

    let parsed = stripBannedPhrasesDeep(
      sanitizeHalfSpacesDeep(JSON.parse(rawJson) as TiroojhStructuredPayload)
    );
    const primaryKw = exactH1Keyword || stripTagsPlain(parsed.mainKeywords?.[0] || '') || keywords[0] || '';

    const rawCleanedParas = (Array.isArray(parsed.paragraphs) ? parsed.paragraphs : [])
      .map((p) => stripHalfSpacesAndExtraCode(p))
      .filter((p) => p.length > 0)
      .slice(0, paragraphCount);

    const dedupParas = deduplicateParagraphsList(rawCleanedParas, {
      primaryKeyword: primaryKw,
      existingContent,
      avoidExistingOverlap: !isSmartMerge && hasExisting,
    });

    let cleanParagraphs = dedupParas.paragraphs;
    if (cleanParagraphs.length === 0) {
      throw new Error('مدل خروجی معتبری تولید نکرد.');
    }

    const preSignals = detectRepetitionSignals(cleanParagraphs.join(' '), primaryKw);
    const preNovelty = computeNoveltyScore(existingContent, cleanParagraphs.join(' '));
    let totalCleanedCount = dedupParas.removedSentences + dedupParas.removedWords;

    // One-pass automatic anti-repetition rewrite if any word overuse or verbatim copying slipped through
    const overlapThreshold = isSmartMerge ? 65 : 80;
    if (preSignals.overusedWords.length >= 2 || (hasExisting && preNovelty < overlapThreshold)) {
      try {
        const refinePrompt = `متن زیر را بازبینی و بازنویسی کن تا هیچ محتوا، جمله یا کلمه تکراری باقی نماند:
- کلمات بیش‌ازحد تکرارشده که حتماً باید با مترادف و بیان تازه جایگزین شوند: ${preSignals.overusedWords.join('، ') || 'عبارات تکراری'}
- جملات را با ادبیات کاملاً تازه بنویس تا هیچ جمله‌ای تکراری یا کپی از متن قبلی نباشد و پاراگراف‌ها مکمل یکدیگر باشند.
- کلمه کلیدی اصلی («${primaryKw}») فقط در ابتدای پاراگراف ۱ و وسط پاراگراف ۲ بماند، نیم‌فاصله صفر باشد و ساختار JSON دقیقاً حفظ شود.

خروجی فعلی:
${JSON.stringify({ ...parsed, paragraphs: cleanParagraphs })}`;
        const refinedJson = await generateWithFallbackModels(ai, refinePrompt, {
          systemInstruction,
          schema: pureSchema,
        });
        const refinedParsed = stripBannedPhrasesDeep(
          sanitizeHalfSpacesDeep(JSON.parse(refinedJson) as TiroojhStructuredPayload)
        );
        const refinedParasRaw = (Array.isArray(refinedParsed.paragraphs) ? refinedParsed.paragraphs : [])
          .map((p) => stripHalfSpacesAndExtraCode(p))
          .filter((p) => p.length > 0)
          .slice(0, paragraphCount);
        const refinedDedup = deduplicateParagraphsList(refinedParasRaw, {
          primaryKeyword: primaryKw,
          existingContent,
          avoidExistingOverlap: !isSmartMerge && hasExisting,
        });
        if (refinedDedup.paragraphs.length > 0) {
          parsed = refinedParsed;
          cleanParagraphs = refinedDedup.paragraphs;
          totalCleanedCount += refinedDedup.removedSentences + refinedDedup.removedWords;
        }
      } catch {
        // Keep deterministically deduplicated output on fallback
      }
    }

    const pureHtml = cleanParagraphs.map((p) => `<p>${p}</p>`).join('\n\n');
    const zwnjCount = countZwnj(pureHtml);
    const plainNewText = cleanParagraphs.join(' ');
    const wordCount = countWords(plainNewText);
    const noveltyScore = computeNoveltyScore(existingContent, plainNewText);
    const postSignals = detectRepetitionSignals(plainNewText, primaryKw);
    const uniquenessScore = Math.max(
      0,
      Math.min(100, Math.round(noveltyScore - postSignals.overusedWords.length * 4 - postSignals.consecutiveDuplicates * 3))
    );

    const mainKws = [primaryKw].filter(Boolean);
    const secKws = (parsed.secondaryKeywords || [])
      .map(stripTagsPlain)
      .filter((k) => k && k !== primaryKw);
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
      noveltyScore: uniquenessScore,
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
      noveltyScore: uniquenessScore,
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
        uniquenessScore,
        duplicateCleanedCount: totalCleanedCount,
        overusedWordsCount: postSignals.overusedWords.length,
      },
      visionUsed: hasVisionImages,
      analyzedImagesCount: loadedImages.length,
    };
  }

  // =========================================================================
  // MODE B (DEFAULT): Merged Tiroojh SEO Visual Pattern + Full-Replace Mix / Append
  // =========================================================================
  const mergeStrategyBlock = isSmartMerge
    ? `استراتژی حذف کامل متن قبلی، میکس هوشمند و نگارش یکپارچه تازه (Full-Replace & Fresh Mix):
الف) محتوای متنی قبلی صفحه قرار است به‌طور کامل حذف و با خروجی جدید جایگزین شود؛ پس تمام اطلاعات واقعی، ترکیبات، کاربردها و جزئیات فنی ارزشمند آن را استخراج کن.
ب) داده‌های استخراج‌شده از متن قبلی را با تحلیل تصویر و اطلاعات جدید میکس کن و همه را یک‌جا در قالب یک محتوای کاملاً تازه، بازنویسی‌شده و روان در ساختار تیروژ بنویس تا هیچ بخش یا کلمه‌ای دو بار تکرار نشود.`
    : `وظیفه شما تولید یک «بسته محتوای تکمیلی یکپارچه» در ادامه متن فعلی این ${contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'} است که بدون تکرار نکات قبلی، دقیقاً در ساختار سئویی قالب تیروژ قرار می‌گیرد.`;

  const systemInstruction = `شما یک کارشناس باتجربه پوست، مو، آرایش و زیبایی و متخصص ارشد سئو تکنیکال فارسی هستید.
${mergeStrategyBlock}

قوانین قطعی، سفت‌وسخت و غیرقابل نقض سئو (حتماً تک‌تک موارد دقیق اجرا شوند):
1. کلمه کلیدی اصلی (ثابت و غیرقابل تغییر): دقیقاً عنوان H1 محصول یا مقاله است یعنی «${exactH1Keyword || 'عنوان صفحه'}». هرگز اسم دسته‌بندی کلی مثل «مراقبت پوست» یا «پوست» را به‌جای کلمه کلیدی اصلی نگذار! در خروجی JSON، مقدار mainKeywords[0] باید دقیقاً برابر با «${exactH1Keyword || 'عنوان صفحه'}» باشد.
2. تعداد و جایگاه دقیق کلمه کلیدی اصلی (سرجمع دقیقاً ۵ بار در کل محتوا و ۰ بار در هدینگ‌های H2 و H3):
   - بار ۱: دقیقاً در **ابتدای اولین جمله پاراگراف اول** با تگ <strong>${exactH1Keyword || 'عنوان صفحه'}</strong> آغاز شود (شروع متن حتماً و مستقیماً با خود کلمه کلیدی اصلی باشد!).
   - بار ۲: دقیقاً یک‌بار در **وسط‌های پاراگراف دوم** با تگ <strong>${exactH1Keyword || 'عنوان صفحه'}</strong> بیاید.
   - بار ۳، ۴ و ۵: دقیقاً ۳ بار دیگر در طول کل محتوا پخش شود: یک‌بار در ingredientsSummary، یک‌بار در usageParagraph و یک‌بار در closingParagraph با تگ <strong>${exactH1Keyword || 'عنوان صفحه'}</strong>.
   - ممنوعیت مطلق در تیترها: کلمه کلیدی اصلی هرگز و تحت هیچ شرایطی نباید داخل هیچ تگ H2 یا H3 یا عنوان سوال FAQ تکرار شود!
3. ساختار ابتدای محتوا: در آرایه paragraphs دقیقاً ${paragraphCount} پاراگراف بنویس (${paragraphCount === 2 ? 'ابتدای محتوا حتماً ۲ پاراگراف باشد' : '۳ پاراگراف'}). هر پاراگراف باید حتماً **حداقل ۳ خط کامل (۶۵ تا ۸۵ کلمه)** باشد، مستقیم درباره خود همین محصول، فرمولاسیون، بافت، تاثیر واقعی و دلیل اثربخشی آن صحبت کند و هیچ مقدمه‌چینی کلی یا حرف اضافه نداشته باشد.
4. ممنوعیت مطلق «اگر به دنبال» و یاوه‌گویی / پرحرفی:
   - هرگز و در هیچ جمله‌ای (به‌خصوص ابتدای جمله‌ها و پاراگراف‌ها) از عبارت «اگر به دنبال» یا «کسانی که به دنبال» استفاده نکن!
   - از پرحرفی، یاوه‌گویی و جملات کلیشه‌ای مثل «در دنیای امروز»، «امروزه»، «بدون شک»، «تحولی شگرف»، «به ارمغان می آورد»، «انتخاب یک محصول استاندارد»، «نقش مهمی در سلامت پوست دارد» مطلقاً پرهیز کن. مستقیم و کاربردی سراغ اصل مطلب و ویژگی‌های واقعی همین محصول برو.
5. لحن محتوا: نه خیلی رسمی و کتابی/اداری، نه خیلی محاوره‌ای و کوچه‌بازاری؛ دقیقاً لحن یک کارشناس پوست، مو و زیبایی که خیلی راحت، روان، صمیمی اما تخصصی و علمی ویژگی‌های محصول را توضیح می‌دهد.
6. حجم کل محتوا: مجموع کلمات تمام بخش‌های تولیدشده حتماً بین **۵۰۰ تا ۹۰۰ کلمه** (هدف طلایی: ۶۵۰ تا ۸۰۰ کلمه) باشد! بنابراین پس از ۲ پاراگراف غنی ابتدایی، تمام بخش‌های بعدی را کوتاه، دقیق، مفید و بدون پرگویی بنویس:
   - quickSpecs: ۴ کارت کوتاه (هر مقدار ۲ تا ۵ کلمه)
   - compatibilityList: ۳ تا ۴ مورد کوتاه (هر توضیح ۸ تا ۱۴ کلمه)
   - visualMeters: ۲ تا ۳ شاخص کوتاه (هر توضیح ۱۰ تا ۱۵ کلمه)
   - propertiesList: ۴ بولت مفید و دقیق؛ resultsList: ۳ بولت کوتاه
   - reviewsList: ۳ نظر کوتاه و طبیعی (۷ تا ۱۲ کلمه، بدون ذکر نام فرد، شهر یا «گفت:»)
   - ingredientsList: ۳ تا ۴ ترکیب کلیدی با توضیح کوتاه (۱۰ تا ۱۶ کلمه)
   - usageSteps: ۳ تا ۴ مرحله کوتاه؛ routineSteps: ۳ تا ۴ مرحله کوتاه
   - faqs: ۵ پرسش و پاسخ کوتاه، کاربردی و دقیق (هر پاسخ ۱۲ تا ۲۰ کلمه).
7. کلمات کلیدی فرعی (secondaryKeywords — هر کدام دقیقاً ۲ بار در کل محتوا و H2/H3):
   - دقیقاً ۵ عبارت کلیدی فرعی واقعی و مرتبط با همین محصول انتخاب کن (۲ تا ۴ کلمه‌ای، بدون «خرید» یا «قیمت»، بدون تکرار دقیق عنوان H1).
   - از **هر کدام از این ۵ کلمه کلیدی فرعی دقیقاً ۲ بار** استفاده کن: یک‌بار به‌صورت طبیعی داخل یکی از تیترهای H2 یا H3 (بدون تگ <strong>) و یک‌بار به‌صورت طبیعی داخل بدنه متن یا بولت‌ها با تگ <strong>...</strong>.
8. قوانین فنی و نگارشی:
   - فرمت JSON خالص: هیچ تگ <div>، <h2>، <h3>، <p>، <ul>، <li>، <svg> یا style داخل فیلدها ننویس.
   - داخل هیچ تیتر H2/H3 یا سوال FAQ از <strong>، <b>، ** یا HTML استفاده نکن.
   - قبل و بعد از <strong>...</strong> حتماً فاصله بگذار تا کلمات به هم نچسبند (مثلا «برای <strong>...</strong> مفید است»).
    - قانون مطلق نیم‌فاصله: هرگز از نیم‌فاصله (\\u200c) استفاده نکن! همیشه با فاصله معمولی بنویس («می شود»، «ویژگی ها»، «پوست های»). فقط حروف فارسی (و در صورت نیاز نام برند/ترکیب با حروف انگلیسی)؛ بدون کاراکتر چینی/غیراستاندارد، بدون ایموجی و بدون لینک.
    - متادیسکریپشن (metaDescription): حداکثر ۱۵۵ کاراکتر (ترجیحاً ۱۴۰ تا ۱۵۵ کاراکتر برای بیشترین پوشش کلمات کلیدی) و کاملاً بدون جمله توضیحی! فقط عبارت‌های کلیدی جداشده با « | » دقیقاً به این الگو: کلمه کلیدی اصلی ۲ بار تکرار شود (یک‌بار در ابتدای متادیسکریپشن و یک‌بار در ترکیب «خرید [کلمه کلیدی اصلی] با بهترین قیمت») و مابقی با نزدیک‌ترین کلمات کلیدی فرعی همراه با «قیمت»، «خرید» و «اصل» با جداکننده « | » پر شود (مثال: «عطر انجل شیر کیلیان | قیمت ادکلن آنجلز شیر | خرید عطر انجل شیر کیلیان با بهترین قیمت | قیمت عطر انجل شیر اصل»).
9. قانون بسیار حیاتی و مطلق عدم تکرار محتوا و کلمات (Zero Repetition — بسیار مهم):
   - به هیچ وجه جملات، ایده‌ها یا کلمات تکراری در بخش‌های مختلف تولید نکن! هر بخش باید فقط اطلاعات منحصربه‌فرد خودش را بدهد:
     * پاراگراف ۱ درباره ماهیت و ساختار فرمولاسیون؛ پاراگراف ۲ درباره مکانیزم اثر و تجربه کاربردی (بدون تکرار پاراگراف ۱).
     * «propertiesList» ویژگی ذاتی محصول است؛ «resultsList» تغییرات مشهود پس از مصرف منظم است (مطلقاً موارد propertiesList را در resultsList تکرار نکن!).
     * «reviewsList» تجربه حسی واقعی خریداران است (بوی طبیعی، پخش‌پذیری، حس روی پوست، صرفه‌جویی) و نباید تکرار بولت‌های خواص باشد.
     * «usageSteps» روش دقیق زدن محصول است؛ «routineSteps» ترتیب قرارگیری بین سایر محصولات است.
     * «faqs» فقط پرسش‌های جدیدی است که جوابشان در پاراگراف‌های بالا عیناً نیامده است.
     * «closingParagraph» یک جمله کوتاه تازه است و هرگز نباید عبارات باکس پایانی فروشگاه («ضمانت اصالت»، «ارسال سریع»، «بهترین قیمت بازار»، «تجربه کنید») را تکرار کند.
   - تنوع واژگانی اجباری: صفات و اصطلاحات توصیفی مثل «بافت سبک»، «جذب سریع»، «فوق العاده»، «عالی»، «بی نظیر»، «مؤثر»، «سلامت پوست»، «درخشان»، «نرم و لطیف» را بیش از ۱ بار در کل متن تکرار نکن و هر بار از معادل دقیق و واژگان تازه استفاده کن.
   - هرگز دو جمله یا دو بولت متوالی را با کلمه یا ترکیب یکسان (مثل «این محصول...»، «باعث می شود...») شروع نکن و از تکرار کلمه پشت‌سرهم مطلقاً پرهیز کن.
   - ${isSmartMerge ? 'در ادغام هوشمند، هر نکته از متن قبلی فقط یک‌بار در جای مناسب خودش بیاید و هرگز هم در پاراگراف و هم در باکس‌ها تکرار نشود.' : 'در الحاق به متن فعلی، هیچ جمله یا نکته‌ای از متن فعلی صفحه را تکرار نکن.'}${visionSystemNote}`;

  const userPrompt = `${
    isSmartMerge
      ? 'اطلاعات صفحه هدف برای حذف کامل متن قبلی، میکس داده‌های قبلی با اطلاعات جدید و نگارش یک محتوای کاملاً تازه و بدون تکرار (با رعایت دقیق هر ۹ قانون سئو):'
      : 'اطلاعات صفحه هدف برای تکمیل محتوا با رعایت دقیق هر ۹ قانون سئو و عدم تکرار کامل:'
  }
- نوع صفحه: ${contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'}
- نام فروشگاه / برند برای باکس جمع‌بندی: ${storeName}
- کلمه کلیدی اصلی (ثابت — دقیقاً عنوان H1 صفحه): ${exactH1Keyword || 'نامشخص'}
- کلمات کلیدی فرعی پیشنهادی (برای الهام و انتخاب ۵ کلمه کلیدی فرعی دقیق): ${secondaryHintKeywords.length > 0 ? secondaryHintKeywords.join('، ') : 'استخراج هوشمند ۵ عبارت مرتبط با همین محصول'}
- دستور اختصاصی کاربر: ${
    instruction ||
    (isSmartMerge
      ? 'متن فعلی محصول/مقاله کامل حذف می‌شود؛ داده‌های واقعی قبلی را با اطلاعات جدید و تصویر محصول میکس کن و یک محتوای کاملاً تازه، بازنویسی‌شده و غیرتکراری در قالب تیروژ بساز. کل محتوا بین ۵۰۰ تا ۹۰۰ کلمه باشد.'
      : 'با لحن کارشناس پوست و مو و زیبایی، بدون یاوه‌گویی و کلیشه و بدون هیچ‌گونه محتوا یا کلمه تکراری، محتوای غیرتکراری در قالب تیروژ بساز. کل محتوا بین ۵۰۰ تا ۹۰۰ کلمه باشد.')
  }
- تعداد پاراگراف ابتدای محتوا: دقیقاً ${paragraphCount} پاراگراف (هر کدام حداقل ۳ خط کامل / ۶۵ تا ۸۵ کلمه — پاراگراف اول دقیقاً با «${exactH1Keyword || 'عنوان صفحه'}» شروع شود و بار دوم وسط پاراگراف دوم بیاید)${visionPromptNote}

متن فعلی موجود در صفحه (${
    isSmartMerge
      ? 'این متن قدیمی کامل حذف می‌شود؛ فقط حقایق کلیدی آن را با اطلاعات جدید میکس کن و با بیان کاملاً تازه و غیرتکراری از نو بنویس'
      : 'فقط برای مطالعه و پرهیز کامل از تکرار'
  }):
"""
${existingContent.slice(0, 6500)}
"""

اکنون خروجی کامل JSON ساختاریافته را دقیقاً مطابق قوانین (کلمه کلیدی اصلی = «${exactH1Keyword || 'عنوان صفحه'}» دقیقاً ۵ بار و ۰ بار در H2/H3، ابتدای محتوا ${paragraphCount} پاراگراف حداقل ۳ خطی، هر کلمه کلیدی فرعی دقیقاً ۲ بار در H2/H3 و متن، بدون هیچ محتوا یا کلمه تکراری بین بخش‌ها، کل محتوا ۵۰۰ تا ۹۰۰ کلمه، بدون «اگر به دنبال» و بدون نیم‌فاصله) تولید کن.`;

  const structuredSchema = {
    type: 'object',
    properties: {
      englishName: { type: 'string', description: 'نام دقیق انگلیسی محصول یا عبارت موضوعی مقاله' },
      metaDescription: { type: 'string', description: 'متادیسکریپشن حداکثر ۱۵۵ کاراکتر (ترجیحاً ۱۴۰ تا ۱۵۵) فقط عبارت‌های کلیدی جداشده با | (بدون جمله توضیحی): ۲ بار کلمه کلیدی اصلی + خرید با بهترین قیمت + ترکیب کلمات کلیدی فرعی' },
      mainKeywords: { type: 'array', items: { type: 'string' } },
      secondaryKeywords: { type: 'array', items: { type: 'string' } },
      seoAngleSummary: { type: 'string', description: 'توضیح یک خطی درباره زاویه تخصصی و تفاوت با متن قبلی' },
      paragraphs: {
        type: 'array',
        description: `دقیقاً ${paragraphCount} پاراگراف ابتدایی (هر کدام ۶۵ تا ۸۵ کلمه / حداقل ۳ خط کامل؛ پاراگراف ۱ دقیقاً با <strong>کلمه کلیدی اصلی</strong> شروع شود و پاراگراف ۲ آن را در وسط بیاورد)`,
        items: { type: 'string' },
      },
      shortFeatures: {
        type: 'array',
        description: '۴ ویژگی کلیدی کوتاه برای توضیح کوتاه ووکامرس',
        items: { type: 'string' },
      },
      shortDetails: {
        type: 'array',
        description: '۴ تا ۵ ردیف مشخصات کلیدی (label و value)',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            value: { type: 'string' },
          },
          required: ['label', 'value'],
        },
      },
      quickSpecsHeading: { type: 'string' },
      quickSpecs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            value: { type: 'string' },
            icon: { type: 'string' },
          },
          required: ['label', 'value'],
        },
      },
      compatibilityHeading: { type: 'string' },
      compatibilityList: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            target: { type: 'string' },
            status: { type: 'string', description: 'suitable یا caution یا not_suitable' },
            advice: { type: 'string' },
          },
          required: ['target', 'status', 'advice'],
        },
      },
      visualMetersHeading: { type: 'string' },
      visualMeters: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            icon: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            activeIndex: { type: 'integer' },
            description: { type: 'string' },
          },
          required: ['title', 'options', 'activeIndex', 'description'],
        },
      },
      propertiesHeading: { type: 'string' },
      propertiesList: { type: 'array', items: { type: 'string' } },
      resultsHeading: { type: 'string' },
      resultsList: { type: 'array', items: { type: 'string' } },
      reviewsHeading: { type: 'string' },
      reviewsList: { type: 'array', items: { type: 'string' } },
      ingredientsHeading: { type: 'string' },
      ingredientsSummary: { type: 'string' },
      ingredientsList: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
          },
          required: ['name', 'description'],
        },
      },
      ingredientsCaution: { type: 'string' },
      ingredientsShelfLife: { type: 'string' },
      usageHeading: { type: 'string' },
      usageParagraph: { type: 'string' },
      usageSteps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            icon: { type: 'string' },
          },
          required: ['title', 'description'],
        },
      },
      routineHeading: { type: 'string' },
      routineSteps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            stage: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            tag: { type: 'string' },
            isCurrent: { type: 'boolean' },
          },
          required: ['title', 'description', 'isCurrent'],
        },
      },
      usageTime: { type: 'string' },
      usageArea: { type: 'string' },
      faqHeading: { type: 'string' },
      faqs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            question: { type: 'string' },
            answer: { type: 'string' },
          },
          required: ['question', 'answer'],
        },
      },
      closingHeading: { type: 'string' },
      closingParagraph: {
        type: 'string',
        description: 'دقیقاً یک جمله کوتاه و قانع کننده (۱ خط) درباره خرید همین محصول با شامل کردن ۱ بار <strong>کلمه کلیدی اصلی</strong> (رزومه فروشگاه به‌صورت خودکار زیر آن اضافه می شود)',
      },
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
    schema: structuredSchema,
    images: loadedImages,
  });

  let parsed = stripBannedPhrasesDeep(
    sanitizeHalfSpacesDeep(JSON.parse(rawJson) as TiroojhStructuredPayload)
  );

  // Rule #8: Primary keyword MUST always be the exact H1 title of the product/article
  let primaryKw = exactH1Keyword || stripTagsPlain(parsed.mainKeywords?.[0] || '') || keywords[0] || '';

  let dedupResult = deduplicateStructuredPayload(parsed, {
    primaryKeyword: primaryKw,
    existingContent,
    avoidExistingOverlap: !isSmartMerge && hasExisting,
  });
  parsed = dedupResult.payload;

  const preBuild = buildMergedAppendHtml(parsed, {
    contentType,
    paragraphCount,
    storeName,
    sections,
    primaryKeyword: primaryKw,
  });
  const prePlain = stripTagsPlain(preBuild.html);
  const preSignals = detectRepetitionSignals(prePlain, primaryKw);
  const preNovelty = computeNoveltyScore(existingContent, preBuild.cleanParagraphs.join(' '));

  let totalCleanedCount =
    dedupResult.removedSentences + dedupResult.removedWords + dedupResult.removedItems;

  // Automatic 1-pass anti-repetition refinement if significant lexical overuse or verbatim copy slipped through
  const tiroojhOverlapThreshold = isSmartMerge ? 65 : 80;
  if (preSignals.overusedWords.length >= 2 || (hasExisting && preNovelty < tiroojhOverlapThreshold)) {
    try {
      const refinePrompt = `خروجی JSON زیر را بازبینی و ویرایش کن تا هیچ محتوا، جمله یا کلمه تکراری بین بخش‌ها و با متن قبلی وجود نداشته باشد:
- کلمات بیش‌ازحد تکرارشده که باید با مترادف‌ها و بیان متنوع جایگزین شوند: ${preSignals.overusedWords.join('، ') || 'عبارات تکراری'}
- تمام بخش‌ها (پاراگراف‌ها، propertiesList، resultsList، reviewsList، faqs، usageSteps، routineSteps) باید اطلاعات غیرتکراری و متمایز بدهند.
- تمام قوانین سئو (کلمه کلیدی اصلی «${primaryKw}» دقیقاً ۵ بار، نیم‌فاصله صفر، بدون «اگر به دنبال»، حفظ JSON) را کامل رعایت کن.

JSON فعلی برای اصلاح:
${JSON.stringify(parsed)}`;

      const refinedRaw = await generateWithFallbackModels(ai, refinePrompt, {
        systemInstruction,
        maxOutputTokens: 16384,
        schema: structuredSchema,
      });
      const refinedParsed = stripBannedPhrasesDeep(
        sanitizeHalfSpacesDeep(JSON.parse(refinedRaw) as TiroojhStructuredPayload)
      );
      const refinedDedup = deduplicateStructuredPayload(refinedParsed, {
        primaryKeyword: primaryKw,
        existingContent,
        avoidExistingOverlap: !isSmartMerge && hasExisting,
      });
      if ((refinedDedup.payload.paragraphs?.length || 0) > 0) {
        parsed = refinedDedup.payload;
        totalCleanedCount +=
          refinedDedup.removedSentences + refinedDedup.removedWords + refinedDedup.removedItems;
      }
    } catch {
      // Fall back to deterministically deduplicated output cleanly
    }
  }

  primaryKw = exactH1Keyword || stripTagsPlain(parsed.mainKeywords?.[0] || '') || keywords[0] || '';
  const mainKws = [primaryKw].filter(Boolean);

  const rawSecKws = (Array.isArray(parsed.secondaryKeywords) ? parsed.secondaryKeywords : [])
    .map((k) => stripTagsPlain(k).replace(/^(?:خرید|قیمت)\s+/i, '').trim())
    .filter((k) => k && k !== primaryKw && !k.includes(primaryKw));
  const secondaryKws = Array.from(new Set(rawSecKws)).slice(0, 5);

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
  const postSignals = detectRepetitionSignals(plainAllNewText, primaryKw);
  const uniquenessScore = Math.max(
    0,
    Math.min(100, Math.round(noveltyScore - postSignals.overusedWords.length * 3 - postSignals.consecutiveDuplicates * 3))
  );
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
    noveltyScore: uniquenessScore,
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
    noveltyScore: uniquenessScore,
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
      uniquenessScore,
      duplicateCleanedCount: totalCleanedCount,
      overusedWordsCount: postSignals.overusedWords.length,
    },
    visionUsed: hasVisionImages,
    analyzedImagesCount: loadedImages.length,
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
          'افزونه نسخه ۲.۲.۰ روی سایت مقصد فعال نیست یا پیوندهای یکتا نیاز به بازذخیره دارد.';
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
            mergeMode: payload.merge_mode,
            storeName: payload.store_name,
            includeSections: payload.include_sections,
            imageUrl: payload.image_url,
            imageUrls: payload.image_urls,
            analyzeImages: payload.analyze_images,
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
                visionUsed: generated.visionUsed,
                analyzedImagesCount: generated.analyzedImagesCount,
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
  app.use(express.json({ limit: '12mb' }));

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
        mergeMode: body.merge_mode || body.mergeMode,
        storeName: body.store_name || body.storeName,
        includeSections: body.include_sections || body.includeSections,
        imageUrl: body.image_url ?? body.imageUrl,
        imageUrls: body.image_urls ?? body.imageUrls,
        analyzeImages: body.analyze_images ?? body.analyzeImages,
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
        const wpImageUrls = Array.isArray(d.image_urls)
          ? d.image_urls.map((u: unknown) => String(u || '').trim()).filter(Boolean)
          : d.image_url
          ? [String(d.image_url).trim()]
          : [];
        return res.json({
          url: d.url || targetUrl,
          title: d.title,
          keywords: Array.isArray(d.keywords) ? d.keywords : [],
          contentType: d.content_type === 'product' ? 'product' : 'article',
          existingContent: d.existing_content || '',
          wordCount: Number(d.word_count || 0),
          postStatus: d.post_status || 'unknown',
          imageUrl: wpImageUrls[0] || '',
          imageUrls: wpImageUrls,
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

  app.get('/api/wp-site/categories', async (_req, res) => {
    try {
      if (!syncConfig.connected || !syncConfig.siteUrl || !syncConfig.unifiedKey) {
        return res.json({
          ok: false,
          connected: false,
          categories: { product_cat: [], category: [] },
        });
      }

      const catRes = await fetchWpRest(syncConfig.siteUrl, syncConfig.unifiedKey, '/categories', {
        method: 'GET',
        timeoutMs: 15000,
      });

      if (catRes.ok && catRes.data?.ok && catRes.data?.categories) {
        return res.json({
          ok: true,
          connected: true,
          categories: catRes.data.categories,
        });
      }

      return res.json({
        ok: false,
        connected: true,
        needsPluginUpdate: catRes.status === 404,
        error: catRes.error || 'برای دریافت خودکار لیست دسته‌بندی‌ها، افزونه نسخه ۲.۲.۰ را روی وردپرس نصب کنید.',
        categories: { product_cat: [], category: [] },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در دریافت لیست دسته‌بندی‌ها.';
      res.json({
        ok: false,
        connected: syncConfig.connected,
        error: message,
        categories: { product_cat: [], category: [] },
      });
    }
  });

  app.post('/api/wp-site/category-items', async (req, res) => {
    try {
      const categoryUrl = String(req.body?.categoryUrl || '').trim();
      const taxonomy = String(req.body?.taxonomy || '').trim();
      const termId = Number(req.body?.termId || 0);
      const search = String(req.body?.search || '').trim();

      if (!categoryUrl && !taxonomy) {
        return res.status(400).json({
          error: 'لینک دسته‌بندی وردپرس را وارد کنید یا یک دسته‌بندی از لیست انتخاب نمایید.',
        });
      }

      // 1. Prefer direct WordPress DB extraction via Unified Key when site is connected
      if (syncConfig.connected && syncConfig.siteUrl && syncConfig.unifiedKey) {
        const wpRes = await fetchWpRest(
          syncConfig.siteUrl,
          syncConfig.unifiedKey,
          '/category-items',
          {
            method: 'POST',
            timeoutMs: 35000,
            body: {
              category_url: categoryUrl,
              taxonomy,
              term_id: termId,
              search,
              per_page: 0,
            },
          }
        );

        if (wpRes.ok && wpRes.data?.ok && Array.isArray(wpRes.data.items)) {
          const items: CategoryItemEntry[] = wpRes.data.items.map((it: any) => ({
            id: Number(it.id || 0),
            title: String(it.title || ''),
            url: String(it.url || ''),
            status: String(it.status || 'publish'),
            contentType: it.content_type === 'product' ? 'product' : 'article',
            wordCount: Number(it.word_count || 0),
            thumb: String(it.thumb || ''),
            editUrl: String(it.edit_url || ''),
          }));
          // Detect legacy v2.2.0 WP plugin that did not return total_found and capped at 80/100
          const limitedTo100 =
            wpRes.data.total_found === undefined && (items.length === 80 || items.length === 100);
          return res.json({
            ok: true,
            categoryName: String(wpRes.data.category_name || 'دسته‌بندی'),
            taxonomy: String(wpRes.data.taxonomy || taxonomy || 'product_cat'),
            termId: Number(wpRes.data.term_id || termId || 0),
            contentType: wpRes.data.content_type === 'product' ? 'product' : 'article',
            total: items.length,
            totalFound: Number(wpRes.data.total_found || items.length),
            limitedTo100,
            items,
            sourceMethod: 'wordpress_sync_api',
          });
        }

        // If user selected from dropdown (no categoryUrl), return helpful upgrade message
        if (!categoryUrl) {
          return res.status(422).json({
            error:
              wpRes.status === 404
                ? 'برای خواندن مستقیم لیست دسته‌ها از دیتابیس وردپرس، افزونه نسخه ۲.۲.۰ را دانلود و روی سایت جایگزین کنید (یا لینک دسته‌بندی را بالا وارد نمایید).'
                : wpRes.error || 'امکان خواندن لیست این دسته‌بندی وجود ندارد.',
          });
        }
      }

      // 2. Fallback: scrape items directly from category archive URL HTML
      if (categoryUrl) {
        const scraped = await extractCategoryItemsFromHtml(categoryUrl);
        let items = scraped.items;
        if (search) {
          const q = search.toLowerCase();
          items = items.filter((it) => it.title.toLowerCase().includes(q));
        }
        if (items.length === 0) {
          return res.status(422).json({
            error:
              'محصول یا مقاله‌ای در این لینک دسته‌بندی پیدا نشد. برای خواندن مستقیم از دیتابیس وردپرس (شامل پیش‌نویس‌ها)، افزونه نسخه ۲.۲.۰ را روی سایت نصب و متصل کنید.',
          });
        }
        return res.json({
          ok: true,
          categoryName: scraped.categoryName,
          taxonomy: scraped.contentType === 'product' ? 'product_cat' : 'category',
          termId: 0,
          contentType: scraped.contentType,
          total: items.length,
          items,
          sourceMethod: scraped.sourceMethod,
        });
      }

      return res.status(400).json({ error: 'ابتدا سایت را متصل کنید یا لینک دسته‌بندی را وارد نمایید.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطا در خواندن لینک دسته‌بندی.';
      res.status(422).json({ error: message });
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
        req.body?.mergeMode === 'append_only'
          ? 'append_only'
          : req.body?.mergeMode === 'merge_styled'
          ? 'merge_styled'
          : 'smart_merge';

      // Guard against outdated WP plugins (< 2.1.0) stripping Tiroojh visual cards, grids, and SVGs
      if (requestedOutputMode === 'tiroojh_merged') {
        let liveVersion = syncConfig.pluginVersion || '';
        if (!liveVersion || isVersionBelow(liveVersion, MIN_TIROOJH_PUSH_VERSION)) {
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
        if (liveVersion && isVersionBelow(liveVersion, MIN_TIROOJH_PUSH_VERSION)) {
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
