import React, { useEffect, useState } from 'react';
import {
  Link2,
  Sparkles,
  Check,
  Copy,
  AlertCircle,
  Loader2,
  FileText,
  ShoppingBag,
  Code2,
  Eye,
  Layers,
  UploadCloud,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  LayoutTemplate,
} from 'lucide-react';
import {
  ExtractedContent,
  GeneratedResult,
  MergeMode,
  OutputMode,
  SyncConfigState,
  TiroojhSectionToggles,
} from '../types';

const DEFAULT_SECTIONS: TiroojhSectionToggles = {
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

const SECTION_LABELS: { key: keyof TiroojhSectionToggles; label: string }[] = [
  { key: 'specs', label: 'شناسنامه سریع (۴ کارت)' },
  { key: 'compatibility', label: 'مناسب چه کسانی است؟' },
  { key: 'meters', label: 'شاخص‌های بصری عملکرد' },
  { key: 'properties', label: 'خواص و نتایج تکمیلی' },
  { key: 'reviews', label: 'تجربه خریداران / کاربران' },
  { key: 'ingredients', label: 'ترکیبات موثر و هشدارها' },
  { key: 'usage', label: 'مراحل استفاده گام‌به‌گام' },
  { key: 'routine', label: 'جایگاه در روتین + زمان' },
  { key: 'faqs', label: 'سوالات پرتکرار (FAQ)' },
  { key: 'closing', label: 'باکس جمع‌بندی برند' },
];

const SAMPLE_PRODUCT: ExtractedContent = {
  url: 'https://tiroojh.ir/product/cosrx-snail-mucin-essence/',
  title: 'اسنس حلزون کوزارکس اصل حجم ۱۰۰ میل',
  keywords: ['اسنس حلزون کوزارکس', 'آبرسان پوست خشک و حساس', 'ترمیم کننده سد دفاعی پوست', 'خرید اسنس کوزارکس اصل'],
  contentType: 'product',
  existingContent:
    'اسنس حلزون کوزارکس حاوی ۹۶ درصد موسین حلزون طبیعی است که به آبرسانی عمیق و بازسازی بافت پوست کمک می کند. این محصول ساخت کشور کره جنوبی بوده و بافت سبک و ژلی آن بدون ایجاد حس چسبندگی به سرعت جذب پوست می شود. استفاده مداوم از این اسنس باعث کاهش قرمزی، التیام التهابات پوستی و افزایش لطافت صورت در طول روز خواهد شد.',
  wordCount: 64,
  sourceMethod: 'نمونه محصول فروشگاه',
};

const SAMPLE_ARTICLE: ExtractedContent = {
  url: 'https://example-blog.ir/blog/wordpress-core-web-vitals-guide/',
  title: 'راهنمای کامل بهبود Core Web Vitals در سایت های وردپرسی',
  keywords: ['بهبود سرعت وردپرس', 'Core Web Vitals', 'بهینه سازی LCP', 'سئو فنی وردپرس'],
  contentType: 'article',
  existingContent:
    'شاخص های Core Web Vitals مجموعه ای از معیارهای گوگل برای سنجش تجربه کاربری صفحات وب هستند که تاثیر مستقیمی بر رتبه بندی سئو دارند. مهم ترین این شاخص ها شامل LCP برای سرعت بارگذاری محتوای اصلی، INP برای واکنش پذیری صفحه به تعامل کاربر و CLS برای پایداری چیدمان المان ها است. در سایت های وردپرسی استفاده از قالب سبک، فشرده سازی تصاویر به فرمت WebP و فعال سازی کش سمت سرور اولین قدم برای بهبود این معیارها محسوب می شود.',
  wordCount: 77,
  sourceMethod: 'نمونه مقاله وبلاگ',
};

type OutputViewMode = 'combined' | 'append' | 'source';

interface LiveStudioProps {
  syncConfig: SyncConfigState | null;
  onGenerated?: () => void;
}

export const LiveStudio: React.FC<LiveStudioProps> = ({ syncConfig, onGenerated }) => {
  const [urlInput, setUrlInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [contentType, setContentType] = useState<'product' | 'article'>('product');
  const [existingContent, setExistingContent] = useState('');
  const [sourceNote, setSourceNote] = useState<string | null>(null);

  const [instruction, setInstruction] = useState('');
  const [paragraphCount, setParagraphCount] = useState<2 | 3>(3);
  const [outputMode, setOutputMode] = useState<OutputMode>('tiroojh_merged');
  const [storeName, setStoreName] = useState('فروشگاه لوازم آرایشی تیروژ');
  const [sections, setSections] = useState<TiroojhSectionToggles>(DEFAULT_SECTIONS);
  const [showSectionToggles, setShowSectionToggles] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [result, setResult] = useState<GeneratedResult | null>(null);
  const [viewMode, setViewMode] = useState<OutputViewMode>('combined');
  const [copiedField, setCopiedField] = useState<'html' | 'meta' | 'short' | null>(null);

  const [mergeMode, setMergeMode] = useState<MergeMode>('merge_styled');
  const [updateSeoMeta, setUpdateSeoMeta] = useState(true);
  const [updateShortDesc, setUpdateShortDesc] = useState(false);
  const [pushingStatus, setPushingStatus] = useState<'publish' | 'draft' | 'keep' | null>(null);
  const [pushResult, setPushResult] = useState<{
    ok: boolean;
    message: string;
    permalink?: string;
    editLink?: string;
  } | null>(null);

  useEffect(() => {
    if (syncConfig?.siteName && storeName === 'فروشگاه لوازم آرایشی تیروژ') {
      setStoreName(syncConfig.siteName);
    }
  }, [syncConfig?.siteName]);

  const countWordsLocal = (text: string) => {
    const clean = text.trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  };

  const toggleSection = (key: keyof TiroojhSectionToggles) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const loadSample = (sample: ExtractedContent) => {
    setExtractError(null);
    setGenerateError(null);
    setResult(null);
    setPushResult(null);
    setUrlInput(sample.url);
    setTitle(sample.title);
    setKeywordsInput(sample.keywords.join('، '));
    setContentType(sample.contentType);
    setExistingContent(sample.existingContent);
    setSourceNote(sample.sourceMethod || 'نمونه آزمایشی');
    setInstruction(
      sample.contentType === 'product'
        ? 'نکات تکمیلی درباره سازگاری با انواع پوست، ترکیبات موثر، روش مصرف صحیح در روتین روزانه و سوالات پرتکرار خریداران را بدون تکرار متن قبلی بنویس.'
        : 'درباره تاثیر فونت های فارسی، بهینه سازی جاوااسکریپت، ابزارهای تست واقعی سرعت و چک لیست اجرایی در وردپرس نکات تکمیلی بنویس.'
    );
  };

  const handleExtractUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = urlInput.trim();
    if (!target) {
      setExtractError('لطفاً لینک محصول یا مقاله را وارد کنید.');
      return;
    }

    setExtracting(true);
    setExtractError(null);
    setResult(null);
    setPushResult(null);

    try {
      let data: any = null;
      let usedSyncApi = false;

      if (syncConfig?.connected && syncConfig.siteUrl && syncConfig.unifiedKey) {
        try {
          const syncRes = await fetch('/api/wp-site/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetUrl: target }),
          });
          const syncData = await syncRes.json();
          if (syncRes.ok && syncData && typeof syncData.title === 'string') {
            data = syncData;
            usedSyncApi = true;
          }
        } catch {
          // Fall back to direct HTML extraction
        }
      }

      if (!data) {
        const res = await fetch('/api/wp-plugin/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: target }),
        });
        data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'خطا در خواندن اطلاعات لینک');
        }
      }

      setTitle(data.title || '');
      setKeywordsInput(Array.isArray(data.keywords) ? data.keywords.join('، ') : '');
      setContentType(data.contentType === 'product' ? 'product' : 'article');
      setExistingContent(data.existingContent || '');
      setSourceNote(
        usedSyncApi ? 'خوانده‌شده مستقیم از افزونه وردپرس (سینک‌شده)' : 'استخراج مستقیم از لینک'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در اتصال به لینک';
      setExtractError(
        `${msg} — اگر سایت شما محدودیت ربات دارد، ابتدا در نوار بالای صفحه سایت را با کلید واحد متصل کنید تا مستقیم از دیتابیس وردپرس خوانده شود.`
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleGenerate = async () => {
    if (!title.trim() && !existingContent.trim()) {
      setGenerateError('ابتدا یک لینک را بخوانید یا عنوان و متن فعلی صفحه را وارد کنید.');
      return;
    }

    setGenerating(true);
    setGenerateError(null);
    setPushResult(null);

    try {
      const keywords = keywordsInput
        .split(/[,،]/)
        .map((k) => k.trim())
        .filter(Boolean);

      const res = await fetch('/api/wp-plugin/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlInput.trim(),
          title: title.trim(),
          keywords,
          existingContent: existingContent.trim(),
          instruction: instruction.trim(),
          paragraphCount,
          contentType,
          outputMode,
          storeName: storeName.trim(),
          includeSections: sections,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'خطا در تولید محتوای تکمیلی');
      }
      setResult(data as GeneratedResult);
      onGenerated?.();
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'خطا در ارتباط با سرور تولید محتوا');
    } finally {
      setGenerating(false);
    }
  };

  const handlePushToWordPress = async (targetStatus: 'publish' | 'draft' | 'keep') => {
    if (!result) return;
    if (!syncConfig?.connected || !syncConfig.siteUrl) {
      setPushResult({
        ok: false,
        message: 'ابتدا در نوار بالای صفحه، آدرس سایت و کلید واحد را متصل کنید.',
      });
      return;
    }
    if (!urlInput.trim()) {
      setPushResult({
        ok: false,
        message: 'لینک صفحه محصول یا مقاله در سایت مقصد مشخص نشده است.',
      });
      return;
    }

    setPushingStatus(targetStatus);
    setPushResult(null);

    try {
      const res = await fetch('/api/wp-site/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: urlInput.trim(),
          html: result.html,
          postStatus: targetStatus,
          outputMode: result.outputMode || outputMode,
          mergeMode,
          metaDescription: result.metaDescription || '',
          englishName: result.englishName || '',
          focusKeyword: result.mainKeywords?.[0] || result.seoAudit?.mainKeyword || '',
          shortDescriptionHtml: result.shortDescriptionHtml || '',
          updateSeoMeta,
          updateShortDesc: contentType === 'product' && updateShortDesc,
          title: title.trim(),
          contentType,
          noveltyScore: result.noveltyScore,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'خطا در آپلود محتوا به سایت مقصد');
      }

      const statusText =
        data.postStatus === 'publish'
          ? 'منتشر شد'
          : data.postStatus === 'draft'
          ? 'به‌صورت پیش‌نویس ذخیره شد'
          : 'با حفظ وضعیت فعلی بروزرسانی شد';
      setPushResult({
        ok: true,
        message:
          (result.outputMode || outputMode) === 'tiroojh_merged' && mergeMode === 'merge_styled'
            ? `محتوای قبلی (۱۰۰٪ دست‌نخورده) و محتوای جدید با هم در قالب یکپارچه تیروژ ادغام شدند و ${statusText}.`
            : `محتوای جدید با موفقیت به انتهای صفحه اضافه شد و ${statusText} (متن قبلی دست‌نخورده باقی ماند).`,
        permalink: data.permalink,
        editLink: data.editLink,
      });
      onGenerated?.();
    } catch (err) {
      setPushResult({
        ok: false,
        message: err instanceof Error ? err.message : 'خطا در ارسال به سایت وردپرس',
      });
    } finally {
      setPushingStatus(null);
    }
  };

  const handleCopy = async (field: 'html' | 'meta' | 'short', text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const existingWordCount = countWordsLocal(existingContent);
  const isSiteConnected = Boolean(syncConfig?.connected && syncConfig.siteUrl);
  const enabledSectionCount = Object.values(sections).filter(Boolean).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Right Column (6 cols): URL Extraction + Context + Merged Template Settings */}
      <div className="lg:col-span-6 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ۰۱. دریافت و بررسی لینک محصول یا مقاله
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                آدرس صفحه را وارد کنید تا عنوان، کلمات کلیدی سئو و متن فعلی بدون تغییر خوانده شود.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadSample(SAMPLE_PRODUCT)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                نمونه محصول
              </button>
              <button
                type="button"
                onClick={() => loadSample(SAMPLE_ARTICLE)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                نمونه مقاله
              </button>
            </div>
          </div>

          <form onSubmit={handleExtractUrl} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://yoursite.ir/product/..."
                className="w-full pr-9 pl-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-left"
              />
            </div>
            <button
              type="submit"
              disabled={extracting}
              className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {extracting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال خواندن...</span>
                </>
              ) : (
                <span>خواندن لینک</span>
              )}
            </button>
          </form>

          {extractError && (
            <div className="mt-3 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{extractError}</span>
            </div>
          )}

          {(title || existingContent) && (
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className="font-medium text-slate-900">
                {contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{existingWordCount} کلمه موجود</span>
              {sourceNote && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{sourceNote}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-medium">متن فعلی بدون تغییر محفوظ می‌ماند</span>
            </div>
          )}

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  عنوان محصول یا مقاله
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="عنوان صفحه پس از خواندن لینک اینجا نمایش داده می‌شود"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  نوع صفحه
                </label>
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setContentType('product')}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      contentType === 'product'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>محصول</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentType('article')}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      contentType === 'article'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>مقاله</span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                کلمات کلیدی هدف (با کاما جدا کنید)
              </label>
              <input
                type="text"
                value={keywordsInput}
                onChange={(e) => setKeywordsInput(e.target.value)}
                placeholder="مثال: اسنس حلزون کوزارکس، آبرسان پوست حساس، ترمیم کننده سد دفاعی پوست"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  محتوای فعلی خوانده‌شده از صفحه (برای پرهیز از تکرار)
                </label>
                <span className="text-xs text-slate-400 tabular-nums">{existingWordCount} کلمه</span>
              </div>
              <textarea
                rows={4}
                value={existingContent}
                onChange={(e) => setExistingContent(e.target.value)}
                placeholder="متن فعلی مقاله یا توضیحات محصول پس از خواندن لینک در این بخش قرار می‌گیرد..."
                className="w-full px-3 py-2 text-sm leading-7 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>
        </section>

        {/* Step 2: Merged Tiroojh Template & Generation Controls */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ۰۲. تنظیم قالب یکپارچه تیروژ و دستور تکمیل سئو
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              ۳ پاراگراف جدید و غیرتکراری بر اساس کلمات کلیدی تولید شده و همراه با ساختار بصری سئویی تیروژ به انتهای محتوای قبلی اضافه می‌شود.
            </p>
          </div>

          {/* Output Mode Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              قالب خروجی اضافه‌شونده به انتهای صفحه
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 p-1 bg-slate-100 rounded-lg gap-1">
              <button
                type="button"
                onClick={() => setOutputMode('tiroojh_merged')}
                className={`py-2 px-3 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  outputMode === 'tiroojh_merged'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutTemplate className="w-3.5 h-3.5 text-rose-600" />
                <span>قالب یکپارچه تیروژ + پاراگراف تکمیلی</span>
              </button>
              <button
                type="button"
                onClick={() => setOutputMode('pure_paragraphs')}
                className={`py-2 px-3 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  outputMode === 'pure_paragraphs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>فقط پاراگراف خالص (&lt;p&gt; بدون استایل)</span>
              </button>
            </div>
          </div>

          {outputMode === 'tiroojh_merged' && (
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    نام فروشگاه / برند (برای باکس جمع‌بندی و متا)
                  </label>
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="فروشگاه لوازم آرایشی تیروژ"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowSectionToggles((prev) => !prev)}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center justify-between gap-2 whitespace-nowrap"
                >
                  <span className="tabular-nums">
                    انتخاب بلوک‌های قالب تیروژ ({enabledSectionCount} از ۱۰ فعال)
                  </span>
                  {showSectionToggles ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              </div>

              {showSectionToggles && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SECTION_LABELS.map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={sections[item.key]}
                        onChange={() => toggleSection(item.key)}
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              دستور اختصاصی شما برای تکمیل محتوا
            </label>
            <textarea
              rows={3}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="دستور خود را بنویسید (مثال: روی ترکیبات کلیدی، راهنمای انتخاب برای انواع پوست، مقایسه کاربردی و رفع ابهامات خریدار تمرکز کن)"
              className="w-full px-3 py-2.5 text-sm leading-7 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">پیشنهاد سریع:</span>
            {[
              'تکمیل تخصصی با تمرکز بر ترکیبات، روش مصرف و سوالات خریداران',
              'راهنمای انتخاب برای خریدار و نکات نگهداری بدون تکرار متن بالا',
              'تقویت سئو معنایی با کلمات کلیدی فرعی و مقایسه کاربردی',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setInstruction(preset)}
                className="px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-700">تعداد پاراگراف تکمیلی:</span>
              <div className="flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setParagraphCount(3)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    paragraphCount === 3
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ۳ پاراگراف
                </button>
                <button
                  type="button"
                  onClick={() => setParagraphCount(2)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    paragraphCount === 2
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ۲ پاراگراف
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال نگارش و ساخت قالب سئو...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>تولید بسته محتوای تکمیلی</span>
                </>
              )}
            </button>
          </div>

          {generateError && (
            <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{generateError}</span>
            </div>
          )}
        </section>
      </div>

      {/* Left Column (6 cols): Visual Preview + SEO Package + Destination WordPress Upload */}
      <div className="lg:col-span-6 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              ۰۳. پیش‌نمایش خروجی و بررسی فنی سئو
            </h2>

            {result && (
              <div className="flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('combined')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap ${
                    viewMode === 'combined'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>قبلی + جدید</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('append')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap ${
                    viewMode === 'append'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>فقط بخش جدید</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('source')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1 transition-colors whitespace-nowrap ${
                    viewMode === 'source'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>سورس HTML</span>
                </button>
              </div>
            )}
          </div>

          {!result && !generating && (
            <div className="py-8 text-center space-y-4">
              <p className="text-sm text-slate-600 leading-7 max-w-md mx-auto">
                پس از خواندن لینک و کلیک روی تولید، پیش‌نمایش دقیق ۳ پاراگراف جدید همراه با باکس‌های سئویی قالب تیروژ و متادیسکریپشن آماده انتشار اینجا نمایش داده می‌شود.
              </p>
              <div className="pt-4 border-t border-slate-100 text-right space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>حفظ ۱۰۰٪ محتوای قبلی صفحه بدون کوچک‌ترین ویرایش (فقط الحاق به انتها)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>۳ پاراگراف سئو شده غیرتکراری + کارت‌های مشخصات، سازگاری، عملکرد، ترکیبات، روتین و FAQ</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>۰ نیم‌فاصله (U+200C)، حذف کلیشه‌های ماشینی، متادیسکریپشن استاندارد و توضیح کوتاه ووکامرس</span>
                </div>
              </div>
            </div>
          )}

          {generating && (
            <div className="py-12 space-y-3">
              <div className="h-4 bg-slate-100 rounded animate-pulse w-3/4" />
              <div className="h-4 bg-slate-100 rounded animate-pulse w-full" />
              <div className="h-4 bg-slate-100 rounded animate-pulse w-5/6" />
              <div className="h-24 bg-slate-100 rounded animate-pulse w-full mt-4" />
              <div className="h-4 bg-slate-100 rounded animate-pulse w-2/3 mt-4" />
            </div>
          )}

          {result && !generating && (
            <div className="mt-4 space-y-4">
              {/* Unboxed Technical SEO Audit Strip */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 pb-3 border-b border-slate-100 tabular-nums">
                <span className="font-medium text-emerald-700 inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>{result.zwnjCount} نیم‌فاصله</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{result.paragraphCount} پاراگراف تکمیلی</span>
                {result.seoAudit?.sectionCount ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{result.seoAudit.sectionCount} بلوک محتوا</span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>{result.wordCount} کلمه جدید</span>
                <span aria-hidden="true">·</span>
                <span>{result.noveltyScore}% عدم تکرار</span>
                {result.seoAudit && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700">
                      هدینگ‌ها: {result.seoAudit.headingsClean ? 'سالم' : 'نیاز به بررسی'}
                    </span>
                  </>
                )}
              </div>

              {result.seoAngleSummary && (
                <p className="text-xs text-slate-600 leading-6">
                  <span className="font-medium text-slate-900">زاویه تکمیلی سئو: </span>
                  {result.seoAngleSummary}
                </p>
              )}

              {/* Generated SEO Metadata Summary (Meta Description, English Name, Keywords) */}
              {(result.metaDescription || result.englishName || (result.mainKeywords?.length ?? 0) > 0) && (
                <div className="py-3 border-y border-slate-100 space-y-2 text-xs">
                  {result.englishName && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-700">نام انگلیسی:</span>
                      <span dir="ltr" className="font-mono text-slate-900">
                        {result.englishName}
                      </span>
                    </div>
                  )}
                  {result.metaDescription && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-700 tabular-nums">
                          متادیسکریپشن سئو ({result.metaDescription.length} کاراکتر):
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('meta', result.metaDescription || '')}
                          className="text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          {copiedField === 'meta' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedField === 'meta' ? 'کپی شد' : 'کپی متا'}</span>
                        </button>
                      </div>
                      <p className="text-slate-800 leading-6">{result.metaDescription}</p>
                    </div>
                  )}
                  {(result.mainKeywords?.length || result.secondaryKeywords?.length) ? (
                    <div className="text-slate-600 leading-6">
                      {result.mainKeywords && result.mainKeywords.length > 0 && (
                        <div>
                          <span className="font-medium text-slate-800">کلمه کلیدی اصلی: </span>
                          {result.mainKeywords.join(' · ')}
                        </div>
                      )}
                      {result.secondaryKeywords && result.secondaryKeywords.length > 0 && (
                        <div>
                          <span className="font-medium text-slate-800">کلمات کلیدی فرعی: </span>
                          {result.secondaryKeywords.join(' · ')}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              {/* Main Output Inspector */}
              {viewMode === 'source' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {result.outputMode === 'pure_paragraphs'
                        ? 'فقط تگ‌های خالص <p> بدون نیم‌فاصله و بدون ویژگی‌های اضافه'
                        : 'سورس آماده درج در وردپرس (قالب تیروژ + پاراگراف تکمیلی بدون نیم‌فاصله)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('html', result.html)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedField === 'html' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedField === 'html' ? 'کپی شد' : 'کپی سورس HTML'}</span>
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono leading-6 overflow-x-auto max-h-[520px] whitespace-pre-wrap text-left"
                  >
                    {result.html}
                  </pre>

                  {result.shortDescriptionHtml && (
                    <div className="pt-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-700">
                          سورس توضیحات کوتاه ووکامرس (Short Description):
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('short', result.shortDescriptionHtml || '')}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          {copiedField === 'short' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedField === 'short' ? 'کپی شد' : 'کپی توضیح کوتاه'}</span>
                        </button>
                      </div>
                      <pre
                        dir="ltr"
                        className="p-3 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono leading-6 overflow-x-auto max-h-44 whitespace-pre-wrap text-left"
                      >
                        {result.shortDescriptionHtml}
                      </pre>
                    </div>
                  )}
                </div>
              ) : viewMode === 'append' ? (
                <div className="bg-white border border-slate-200 rounded-lg p-4 max-h-[600px] overflow-y-auto">
                  {result.outputMode === 'pure_paragraphs' ? (
                    <div className="space-y-3 text-sm leading-8 text-slate-800">
                      {result.paragraphs.map((para, idx) => (
                        <p key={idx}>{para}</p>
                      ))}
                    </div>
                  ) : (
                    <div
                      dir="rtl"
                      className="text-sm text-slate-900"
                      dangerouslySetInnerHTML={{ __html: result.html }}
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-4 bg-slate-50 border border-slate-200 rounded-lg p-4 max-h-[620px] overflow-y-auto">
                  {existingContent &&
                    (result.outputMode === 'tiroojh_merged' && mergeMode === 'merge_styled' ? (
                      <div
                        dir="rtl"
                        className="bg-white rounded-[14px] p-4"
                        style={{ border: '1.5px solid #dc143c' }}
                      >
                        <div className="text-xs font-medium text-rose-700 pb-2 mb-2 border-b border-rose-200">
                          محتوای قبلی صفحه (۱۰۰٪ متن و تصاویر حفظ‌شده داخل قالب یکپارچه تیروژ):
                        </div>
                        <p className="text-sm leading-8 text-slate-700 whitespace-pre-line">
                          {existingContent}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <div className="text-xs font-medium text-slate-500 mb-2">
                          محتوای قبلی صفحه (۱۰۰٪ دست‌نخورده):
                        </div>
                        <p className="text-sm leading-8 text-slate-500 whitespace-pre-line">
                          {existingContent}
                        </p>
                      </div>
                    ))}

                  <div className={existingContent && !(result.outputMode === 'tiroojh_merged' && mergeMode === 'merge_styled') ? 'pt-3 border-t border-dashed border-slate-300' : ''}>
                    <div className="text-xs font-medium text-blue-700 mb-2">
                      بخش جدید ادغام‌شده در ادامه محتوا ({result.paragraphCount} پاراگراف تکمیلی
                      {result.outputMode === 'tiroojh_merged' ? ' + قالب سئویی تیروژ' : ''}):
                    </div>
                    {result.outputMode === 'pure_paragraphs' ? (
                      <div className="space-y-3 text-sm leading-8 text-slate-900">
                        {result.paragraphs.map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                      </div>
                    ) : (
                      <div
                        dir="rtl"
                        className="text-sm text-slate-900"
                        dangerouslySetInnerHTML={{ __html: result.html }}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Step 4: Destination WordPress Publish / Draft Upload */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              ۰۴. آپلود در سایت وردپرسی مقصد (انتشار یا پیش‌نویس)
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-6">
              {isSiteConnected
                ? `آماده الحاق مستقیم به انتهای صفحه در سایت متصل‌شده (${syncConfig?.siteName || syncConfig?.siteUrl}) بدون تغییر محتوای قبلی.`
                : 'برای آپلود مستقیم از این پنل یا کار مستقیم از داخل پیشخوان وردپرس، ابتدا در نوار بالای صفحه سایت خود را با کلید واحد متصل کنید.'}
            </p>
          </div>

          {!isSiteConnected && (
            <div className="p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg leading-6">
              هنوز سایتی در نوار اتصال واحد (بالای صفحه) متصل نشده است. پس از وارد کردن آدرس سایت و کلیک روی «اتصال و همگام‌سازی»، دکمه‌های انتشار و پیش‌نویس فعال می‌شوند.
            </div>
          )}

          {result && (
            <div className="space-y-3">
              {result.outputMode === 'tiroojh_merged' && (
                <div className="space-y-1.5 pb-2 border-b border-slate-100">
                  <span className="block text-xs font-medium text-slate-700">
                    نحوه ادغام محتوای قبلی با قالب جدید تیروژ:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 p-1 bg-slate-100 rounded-lg gap-1">
                    <button
                      type="button"
                      onClick={() => setMergeMode('merge_styled')}
                      className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        mergeMode === 'merge_styled'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ادغام یکپارچه در قالب تیروژ (حفظ ۱۰۰٪ متن و تصاویر قبلی)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMergeMode('append_only')}
                      className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        mergeMode === 'append_only'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      فقط الحاق به انتهای متن قبلی
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 text-xs text-slate-700 pb-2 border-b border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={updateSeoMeta}
                    onChange={(e) => setUpdateSeoMeta(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>بروزرسانی متادیسکریپشن و کلمه کلیدی اصلی در Yoast / RankMath و نام انگلیسی</span>
                </label>
                {contentType === 'product' && result.shortDescriptionHtml && (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={updateShortDesc}
                      onChange={(e) => setUpdateShortDesc(e.target.checked)}
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>جایگزینی توضیحات کوتاه ووکامرس (Short Description) با کارت ویژگی‌ها و جزئیات</span>
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={!isSiteConnected || pushingStatus !== null}
                  onClick={() => handlePushToWordPress('publish')}
                  className="px-3 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {pushingStatus === 'publish' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" />
                  )}
                  <span>انتشار (Publish)</span>
                </button>
                <button
                  type="button"
                  disabled={!isSiteConnected || pushingStatus !== null}
                  onClick={() => handlePushToWordPress('draft')}
                  className="px-3 py-2.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {pushingStatus === 'draft' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  <span>پیش‌نویس (Draft)</span>
                </button>
                <button
                  type="button"
                  disabled={!isSiteConnected || pushingStatus !== null}
                  onClick={() => handlePushToWordPress('keep')}
                  className="px-3 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {pushingStatus === 'keep' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>حفظ وضعیت فعلی</span>
                </button>
              </div>

              {pushResult && (
                <div
                  className={`p-3 text-xs rounded-lg border space-y-2 ${
                    pushResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {pushResult.ok ? (
                      <Check className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{pushResult.message}</span>
                  </div>
                  {pushResult.ok && (pushResult.permalink || pushResult.editLink) && (
                    <div className="flex items-center gap-4 pt-1">
                      {pushResult.permalink && (
                        <a
                          href={pushResult.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium underline inline-flex items-center gap-1"
                        >
                          <span>مشاهده در سایت</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {pushResult.editLink && (
                        <a
                          href={pushResult.editLink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium underline inline-flex items-center gap-1"
                        >
                          <span>ویرایش در پیشخوان وردپرس</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
