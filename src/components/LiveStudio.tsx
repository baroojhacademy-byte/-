import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Search,
  FolderTree,
  RefreshCw,
  Square,
  Play,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react';
import {
  CategoryItem,
  ExtractedContent,
  GeneratedResult,
  MergeMode,
  OutputMode,
  SyncConfigState,
  TiroojhSectionToggles,
  WpCategoriesMap,
} from '../types';
import {
  WorkspaceCardState,
  WorkspaceProductCards,
} from './WorkspaceProductCards';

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
type InputSourceMode = 'single' | 'category';

interface LiveStudioProps {
  syncConfig: SyncConfigState | null;
  onGenerated?: () => void;
}

export const LiveStudio: React.FC<LiveStudioProps> = ({ syncConfig, onGenerated }) => {
  const [inputMode, setInputMode] = useState<InputSourceMode>('single');

  const [urlInput, setUrlInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [contentType, setContentType] = useState<'product' | 'article'>('product');
  const [existingContent, setExistingContent] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [sourceNote, setSourceNote] = useState<string | null>(null);

  // Category URL & Multi-Select List State (v2.2.0)
  const [categoryUrlInput, setCategoryUrlInput] = useState('');
  const [wpCategories, setWpCategories] = useState<WpCategoriesMap>({
    product_cat: [],
    category: [],
  });
  const [loadingWpCats, setLoadingWpCats] = useState(false);
  const [wpCatsNeedsUpdate, setWpCatsNeedsUpdate] = useState(false);
  const [selectedTaxonomy, setSelectedTaxonomy] = useState<'product_cat' | 'category'>('product_cat');
  const [selectedTermId, setSelectedTermId] = useState<number>(0);

  const [catItems, setCatItems] = useState<CategoryItem[]>([]);
  const [catListHeading, setCatListHeading] = useState('');
  const [catListSource, setCatListSource] = useState('');
  const [catLimitedTo100, setCatLimitedTo100] = useState(false);
  const [loadingCatItems, setLoadingCatItems] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);
  const [catFilterText, setCatFilterText] = useState('');
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [batchTargetStatus, setBatchTargetStatus] = useState<'draft' | 'publish' | 'keep'>('draft');
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [batchRowStates, setBatchRowStates] = useState<Record<string, WorkspaceCardState>>({});
  const batchStopRef = useRef(false);

  const [instruction, setInstruction] = useState('');
  const [paragraphCount, setParagraphCount] = useState<2 | 3>(2);
  const [outputMode, setOutputMode] = useState<OutputMode>('tiroojh_merged');
  const [storeName, setStoreName] = useState('فروشگاه لوازم آرایشی تیروژ');
  const [sections, setSections] = useState<TiroojhSectionToggles>(DEFAULT_SECTIONS);
  const [showSectionToggles, setShowSectionToggles] = useState(false);
  const [analyzeImages, setAnalyzeImages] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [result, setResult] = useState<GeneratedResult | null>(null);
  const [viewMode, setViewMode] = useState<OutputViewMode>('combined');
  const [copiedField, setCopiedField] = useState<'html' | 'meta' | 'short' | null>(null);

  const [mergeMode, setMergeMode] = useState<MergeMode>('smart_merge');
  const [updateSeoMeta, setUpdateSeoMeta] = useState(true);
  const [updateShortDesc, setUpdateShortDesc] = useState(true);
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

  const fetchSiteCategories = useCallback(async () => {
    if (!syncConfig?.connected) {
      setWpCategories({ product_cat: [], category: [] });
      setWpCatsNeedsUpdate(false);
      return;
    }
    setLoadingWpCats(true);
    try {
      const res = await fetch('/api/wp-site/categories');
      const data = await res.json();
      if (data?.ok && data.categories) {
        setWpCategories({
          product_cat: Array.isArray(data.categories.product_cat) ? data.categories.product_cat : [],
          category: Array.isArray(data.categories.category) ? data.categories.category : [],
        });
        setWpCatsNeedsUpdate(false);
      } else {
        setWpCatsNeedsUpdate(Boolean(data?.needsPluginUpdate));
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoadingWpCats(false);
    }
  }, [syncConfig?.connected]);

  useEffect(() => {
    fetchSiteCategories();
  }, [fetchSiteCategories]);

  const countWordsLocal = (text: string) => {
    const clean = text.trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  };

  const toggleSection = (key: keyof TiroojhSectionToggles) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const loadSample = (sample: ExtractedContent) => {
    setInputMode('single');
    setExtractError(null);
    setGenerateError(null);
    setResult(null);
    setPushResult(null);
    setUrlInput(sample.url);
    setTitle(sample.title);
    setKeywordsInput(sample.keywords.join('، '));
    setContentType(sample.contentType);
    setExistingContent(sample.existingContent);
    setImageUrls(sample.imageUrls || []);
    setSourceNote(sample.sourceMethod || 'نمونه آزمایشی');
    setInstruction(
      sample.contentType === 'product'
        ? 'نکات تکمیلی درباره سازگاری با انواع پوست، ترکیبات موثر، روش مصرف صحیح در روتین روزانه و سوالات پرتکرار خریداران را بدون تکرار متن قبلی بنویس.'
        : 'درباره تاثیر فونت های فارسی، بهینه سازی جاوااسکریپت، ابزارهای تست واقعی سرعت و چک لیست اجرایی در وردپرس نکات تکمیلی بنویس.'
    );
  };

  const extractSingleTargetUrl = async (target: string) => {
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

    const extractedImgs = Array.isArray(data.imageUrls)
      ? (data.imageUrls as string[]).map((u) => String(u || '').trim()).filter(Boolean)
      : data.imageUrl
      ? [String(data.imageUrl).trim()]
      : [];

    return {
      title: String(data.title || ''),
      keywords: Array.isArray(data.keywords) ? (data.keywords as string[]) : [],
      contentType: (data.contentType === 'product' ? 'product' : 'article') as 'product' | 'article',
      existingContent: String(data.existingContent || ''),
      imageUrls: extractedImgs.slice(0, 3),
      usedSyncApi,
    };
  };

  const runSingleExtractForUrl = async (targetRaw: string) => {
    const target = targetRaw.trim();
    if (!target) {
      setExtractError('لطفاً لینک محصول یا مقاله را وارد کنید.');
      return;
    }

    setExtracting(true);
    setExtractError(null);
    setResult(null);
    setPushResult(null);

    try {
      const extracted = await extractSingleTargetUrl(target);
      setTitle(extracted.title);
      setKeywordsInput(extracted.keywords.join('، '));
      setContentType(extracted.contentType);
      setExistingContent(extracted.existingContent);
      setImageUrls(extracted.imageUrls);
      setSourceNote(
        extracted.usedSyncApi ? 'خوانده‌شده مستقیم از افزونه وردپرس (سینک‌شده)' : 'استخراج مستقیم از لینک'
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

  const handleExtractUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSingleExtractForUrl(urlInput);
  };

  const handleFetchCategoryItems = async (mode: 'url' | 'dropdown') => {
    setCatError(null);
    if (mode === 'url' && !categoryUrlInput.trim()) {
      setCatError('لطفاً لینک دسته‌بندی وردپرس (محصولات یا وبلاگ) را وارد کنید.');
      return;
    }

    setLoadingCatItems(true);
    try {
      const payload =
        mode === 'url'
          ? { categoryUrl: categoryUrlInput.trim() }
          : { taxonomy: selectedTaxonomy, termId: selectedTermId };

      const res = await fetch('/api/wp-site/category-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'خطا در خواندن لیست دسته‌بندی');
      }

      const items: CategoryItem[] = Array.isArray(data.items) ? data.items : [];
      setCatItems(items);
      setCatListHeading(String(data.categoryName || 'لیست دسته‌بندی'));
      setCatListSource(
        data.sourceMethod === 'wordpress_sync_api'
          ? 'خوانده‌شده مستقیم از دیتابیس وردپرس'
          : 'استخراج‌شده از صفحه آرشیو دسته‌بندی'
      );
      setCatLimitedTo100(Boolean(data.limitedTo100));
      setSelectedUrls([]);
      setBatchRowStates({});
      setCatFilterText('');
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'خطا در خواندن دسته‌بندی');
    } finally {
      setLoadingCatItems(false);
    }
  };

  const handlePickSingleFromCategory = async (item: CategoryItem) => {
    setUrlInput(item.url);
    setContentType(item.contentType);
    setInputMode('single');
    await runSingleExtractForUrl(item.url);
  };

  const handlePreviewBatchItem = (item: CategoryItem) => {
    const rowState = batchRowStates[item.url];
    if (!rowState?.result) return;
    setUrlInput(item.url);
    setTitle(rowState.extractedTitle || item.title);
    setExistingContent(rowState.extractedExisting || '');
    setKeywordsInput((rowState.extractedKeywords || []).join('، '));
    setContentType(rowState.extractedType || item.contentType);
    setResult(rowState.result);
    setViewMode('combined');
  };

  const toggleSelectItem = (url: string) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleRunBatch = async () => {
    const targets = catItems.filter((item) => selectedUrls.includes(item.url));
    if (targets.length === 0) {
      setCatError('حداقل یک محصول یا مقاله را از لیست بالا تیک بزنید.');
      return;
    }

    setCatError(null);
    batchStopRef.current = false;
    setBatchRunning(true);
    setBatchProgress({ done: 0, total: targets.length });

    let completed = 0;

    for (const item of targets) {
      if (batchStopRef.current) {
        break;
      }

      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: { status: 'extracting', message: 'در حال خواندن محتوای صفحه...' },
      }));

      try {
        const extracted = await extractSingleTargetUrl(item.url);
        if (batchStopRef.current) break;

        setBatchRowStates((prev) => ({
          ...prev,
          [item.url]: {
            status: 'generating',
            message: 'در حال تولید محتوای سئو + قالب تیروژ...',
          },
        }));

        const resolvedImgs =
          extracted.imageUrls.length > 0
            ? extracted.imageUrls
            : item.thumb
            ? [item.thumb]
            : [];

        const genRes = await fetch('/api/wp-plugin/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: item.url,
            title: extracted.title || item.title,
            keywords: extracted.keywords,
            existingContent: extracted.existingContent,
            instruction: instruction.trim(),
            paragraphCount,
            contentType: extracted.contentType,
            outputMode,
            mergeMode,
            storeName: storeName.trim(),
            includeSections: sections,
            imageUrls: resolvedImgs,
            analyzeImages,
          }),
        });
        const generated = await genRes.json();
        if (!genRes.ok) {
          throw new Error(generated.error || 'خطا در تولید محتوای سئو');
        }

        const genResult = generated as GeneratedResult;
        if (batchStopRef.current) break;

        let permalink: string | undefined;
        let editLink: string | undefined;
        let doneMessage = 'تولید شد (برای مشاهده روی «پیش‌نمایش» بزنید)';

        if (syncConfig?.connected && syncConfig.siteUrl) {
          setBatchRowStates((prev) => ({
            ...prev,
            [item.url]: {
              status: 'pushing',
              message: 'در حال ادغام و آپلود در وردپرس...',
              result: genResult,
            },
          }));

          const pushRes = await fetch('/api/wp-site/push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              targetUrl: item.url,
              html: genResult.html,
              postStatus: batchTargetStatus,
              outputMode: genResult.outputMode || outputMode,
              mergeMode,
              metaDescription: genResult.metaDescription || '',
              englishName: genResult.englishName || '',
              focusKeyword: genResult.mainKeywords?.[0] || genResult.seoAudit?.mainKeyword || '',
              shortDescriptionHtml: genResult.shortDescriptionHtml || '',
              updateSeoMeta,
              updateShortDesc: extracted.contentType === 'product' && updateShortDesc,
              title: extracted.title || item.title,
              contentType: extracted.contentType,
              noveltyScore: genResult.noveltyScore,
            }),
          });
          const pushData = await pushRes.json();
          if (!pushRes.ok || !pushData.ok) {
            throw new Error(pushData.error || 'خطا در آپلود به وردپرس');
          }
          permalink = pushData.permalink;
          editLink = pushData.editLink;
          doneMessage =
            pushData.postStatus === 'publish'
              ? 'ادغام و منتشر شد'
              : pushData.postStatus === 'draft'
              ? 'ادغام و پیش‌نویس شد'
              : 'ادغام و بروزرسانی شد';
        }

        completed += 1;
        setBatchProgress({ done: completed, total: targets.length });
        setBatchRowStates((prev) => ({
          ...prev,
          [item.url]: {
            status: 'done',
            message: doneMessage,
            permalink,
            editLink,
            result: genResult,
            extractedTitle: extracted.title || item.title,
            extractedExisting: extracted.existingContent,
            extractedKeywords: extracted.keywords,
            extractedType: extracted.contentType,
          },
        }));

        // Update the live preview panel with the latest processed item
        setUrlInput(item.url);
        setTitle(extracted.title || item.title);
        setExistingContent(extracted.existingContent);
        setKeywordsInput(extracted.keywords.join('، '));
        setContentType(extracted.contentType);
        setImageUrls(resolvedImgs);
        setResult(genResult);
        onGenerated?.();
      } catch (err) {
        completed += 1;
        setBatchProgress({ done: completed, total: targets.length });
        setBatchRowStates((prev) => ({
          ...prev,
          [item.url]: {
            status: 'error',
            message: err instanceof Error ? err.message : 'خطا در پردازش این مورد',
          },
        }));
      }
    }

    setBatchRunning(false);
  };

  const handleStopBatch = () => {
    batchStopRef.current = true;
  };

  const handleGenerateCard = async (item: CategoryItem) => {
    setBatchRowStates((prev) => ({
      ...prev,
      [item.url]: {
        ...(prev[item.url] || {}),
        status: 'extracting',
        message: 'در حال خواندن محتوای فعلی صفحه...',
        uploadMessage: undefined,
      },
    }));

    try {
      const extracted = await extractSingleTargetUrl(item.url);

      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: {
          ...(prev[item.url] || {}),
          status: 'generating',
          message: 'در حال بررسی و ادغام هوشمند محتوا...',
        },
      }));

      const resolvedImgs =
        extracted.imageUrls.length > 0
          ? extracted.imageUrls
          : item.thumb
          ? [item.thumb]
          : [];

      const genRes = await fetch('/api/wp-plugin/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: item.url,
          title: extracted.title || item.title,
          keywords: extracted.keywords,
          existingContent: extracted.existingContent,
          instruction: instruction.trim(),
          paragraphCount,
          contentType: extracted.contentType,
          outputMode,
          mergeMode,
          storeName: storeName.trim(),
          includeSections: sections,
          imageUrls: resolvedImgs,
          analyzeImages,
        }),
      });
      const generated = await genRes.json();
      if (!genRes.ok) {
        throw new Error(generated.error || 'خطا در تولید محتوای سئو');
      }

      const genResult = generated as GeneratedResult;
      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: {
          ...(prev[item.url] || {}),
          status: 'done',
          message: 'محتوا آماده آپلود است',
          result: genResult,
          extractedTitle: extracted.title || item.title,
          extractedExisting: extracted.existingContent,
          extractedKeywords: extracted.keywords,
          extractedType: extracted.contentType,
        },
      }));

      // Sync with Step 03/04 preview
      setUrlInput(item.url);
      setTitle(extracted.title || item.title);
      setExistingContent(extracted.existingContent);
      setKeywordsInput(extracted.keywords.join('، '));
      setContentType(extracted.contentType);
      setImageUrls(resolvedImgs);
      setResult(genResult);
      onGenerated?.();
    } catch (err) {
      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: {
          ...(prev[item.url] || {}),
          status: 'error',
          message: err instanceof Error ? err.message : 'خطا در تولید محتوای این مورد',
        },
      }));
    }
  };

  const handleUploadCard = async (
    item: CategoryItem,
    targetStatus: 'draft' | 'publish' | 'keep'
  ) => {
    const row = batchRowStates[item.url];
    const genResult = row?.result;
    if (!genResult) return;

    if (!syncConfig?.connected || !syncConfig.siteUrl) {
      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: {
          ...(prev[item.url] || { status: 'done' }),
          status: 'error',
          message: 'ابتدا در نوار بالای صفحه سایت وردپرسی را با کلید واحد متصل کنید.',
        },
      }));
      return;
    }

    setBatchRowStates((prev) => ({
      ...prev,
      [item.url]: {
        ...(prev[item.url] || { status: 'done' }),
        pushingStatus: targetStatus,
        uploadMessage: undefined,
      },
    }));

    try {
      const effectiveType = row.extractedType || item.contentType;
      const res = await fetch('/api/wp-site/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: item.url,
          html: genResult.html,
          postStatus: targetStatus,
          outputMode: genResult.outputMode || outputMode,
          mergeMode,
          metaDescription: genResult.metaDescription || '',
          englishName: genResult.englishName || '',
          focusKeyword: genResult.mainKeywords?.[0] || genResult.seoAudit?.mainKeyword || '',
          shortDescriptionHtml: genResult.shortDescriptionHtml || '',
          updateSeoMeta,
          updateShortDesc: effectiveType === 'product' && updateShortDesc,
          title: row.extractedTitle || item.title,
          contentType: effectiveType,
          noveltyScore: genResult.noveltyScore,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'خطا در آپلود به سایت وردپرس');
      }

      const statusText =
        data.postStatus === 'publish'
          ? 'منتشر شد'
          : data.postStatus === 'draft'
          ? 'به‌صورت پیش‌نویس ذخیره شد'
          : 'با حفظ وضعیت فعلی بروزرسانی شد';

      const uploadMsg =
        mergeMode === 'smart_merge'
          ? `متن قبلی کامل حذف و با محتوای تازه میکس و بازنویسی شد (تصاویر قبلی حفظ شدند) و ${statusText}.`
          : `محتوای جدید با حفظ محتوای قبلی ادغام شد و ${statusText}.`;

      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: {
          ...(prev[item.url] || { status: 'done' }),
          status: 'done',
          pushingStatus: null,
          message: statusText,
          uploadMessage: uploadMsg,
          permalink: data.permalink,
          editLink: data.editLink,
        },
      }));
      onGenerated?.();
    } catch (err) {
      setBatchRowStates((prev) => ({
        ...prev,
        [item.url]: {
          ...(prev[item.url] || { status: 'error' }),
          status: 'error',
          pushingStatus: null,
          message: err instanceof Error ? err.message : 'خطا در ارسال به سایت وردپرس',
        },
      }));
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
          mergeMode,
          storeName: storeName.trim(),
          includeSections: sections,
          imageUrls,
          analyzeImages,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'خطا در تولید محتوای تکمیلی');
      }
      const genResult = data as GeneratedResult;
      setResult(genResult);

      if (urlInput.trim()) {
        setBatchRowStates((prev) => ({
          ...prev,
          [urlInput.trim()]: {
            ...(prev[urlInput.trim()] || {}),
            status: 'done',
            message: 'محتوا آماده آپلود است',
            result: genResult,
            extractedTitle: title.trim(),
            extractedExisting: existingContent.trim(),
            extractedKeywords: keywords,
            extractedType: contentType,
          },
        }));
      }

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
          mergeMode === 'smart_merge'
            ? `محتوای متنی قبلی کامل حذف و با داده‌های جدید به‌صورت تازه و بدون تکرار میکس و بازنویسی شد (تصاویر قبلی حفظ و نسخه پشتیبان ذخیره شد) و ${statusText}.`
            : (result.outputMode || outputMode) === 'tiroojh_merged' && mergeMode === 'merge_styled'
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

  const handleAddImageUrl = () => {
    const clean = newImageUrlInput.trim();
    if (!clean) return;
    if (!/^https?:\/\//i.test(clean)) return;
    setImageUrls((prev) => (prev.includes(clean) ? prev : [...prev, clean].slice(0, 3)));
    setNewImageUrlInput('');
  };

  const handleUploadImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 4.5 * 1024 * 1024) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl.startsWith('data:image/')) {
        setImageUrls((prev) => [...prev, dataUrl].slice(0, 3));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveImage = (idx: number) => {
    setImageUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const existingWordCount = countWordsLocal(existingContent);
  const isSiteConnected = Boolean(syncConfig?.connected && syncConfig.siteUrl);
  const enabledSectionCount = Object.values(sections).filter(Boolean).length;
  const activeTaxTerms = wpCategories[selectedTaxonomy] || [];
  const filteredCatItems = catFilterText.trim()
    ? catItems.filter((it) =>
        it.title.toLowerCase().includes(catFilterText.trim().toLowerCase())
      )
    : catItems;
  const allFilteredSelected =
    filteredCatItems.length > 0 &&
    filteredCatItems.every((it) => selectedUrls.includes(it.url));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredCatItems.map((i) => i.url));
      setSelectedUrls((prev) => prev.filter((u) => !filteredSet.has(u)));
    } else {
      const merged = new Set(selectedUrls);
      filteredCatItems.forEach((i) => merged.add(i.url));
      setSelectedUrls(Array.from(merged));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Right Column (6 cols): URL / Category Extraction + Context + Merged Template Settings */}
      <div className="lg:col-span-6 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ۰۱. دریافت محتوا (لینک تکی یا دسته‌بندی / لیست)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                لینک تکی محصول یا مقاله را وارد کنید یا کل یک دسته‌بندی را یکجا بخوانید و گروهی انتخاب کنید.
              </p>
            </div>
            {inputMode === 'single' && (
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
            )}
          </div>

          {/* Input Source Mode Switch: Single Link (Preserved) vs Category / List (New v2.2.0) */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg mb-4 gap-1">
            <button
              type="button"
              onClick={() => setInputMode('single')}
              className={`py-2 px-3 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                inputMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>لینک تکی محصول / مقاله</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('category')}
              className={`py-2 px-3 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                inputMode === 'category'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5 text-blue-700" />
              <span>دسته‌بندی / لیست (محصولات و بلاگ)</span>
            </button>
          </div>

          {inputMode === 'single' ? (
            <>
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
            </>
          ) : (
            <div className="space-y-4">
              {/* Method A: WordPress Category Archive URL */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  لینک دسته‌بندی وردپرس (محصولات یا وبلاگ)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      dir="ltr"
                      value={categoryUrlInput}
                      onChange={(e) => setCategoryUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleFetchCategoryItems('url');
                        }
                      }}
                      placeholder="https://example.com/product-category/..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-left"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loadingCatItems || batchRunning}
                    onClick={() => handleFetchCategoryItems('url')}
                    className="px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {loadingCatItems ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>خواندن لیست دسته‌بندی</span>
                  </button>
                </div>
              </div>

              {/* Method B: Connected WordPress Site Categories Dropdown */}
              {isSiteConnected && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700">
                      یا انتخاب مستقیم از دسته‌بندی‌های سایت متصل‌شده:
                    </span>
                    <button
                      type="button"
                      onClick={fetchSiteCategories}
                      disabled={loadingWpCats}
                      className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingWpCats ? 'animate-spin' : ''}`} />
                      <span>بروزرسانی دسته‌ها</span>
                    </button>
                  </div>

                  {wpCatsNeedsUpdate ? (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 leading-6">
                      می‌توانید همین الان لینک دسته‌بندی را در کادر بالا وارد کنید. برای دریافت خودکار منوی دسته‌بندی‌ها از دیتابیس وردپرس، فایل ZIP نسخه ۲.۲.۰ را دانلود و جایگزین کنید.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={selectedTaxonomy}
                        onChange={(e) => {
                          setSelectedTaxonomy(
                            e.target.value === 'category' ? 'category' : 'product_cat'
                          );
                          setSelectedTermId(0);
                        }}
                        className="sm:col-span-4 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
                      >
                        <option value="product_cat">محصولات ووکامرس</option>
                        <option value="category">مقالات وبلاگ</option>
                      </select>

                      <select
                        value={selectedTermId}
                        onChange={(e) => setSelectedTermId(Number(e.target.value))}
                        className="sm:col-span-5 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
                      >
                        <option value={0}>
                          {selectedTaxonomy === 'product_cat'
                            ? 'همه محصولات سایت'
                            : 'همه مقالات وبلاگ'}
                        </option>
                        {activeTaxTerms.map((term) => (
                          <option key={`${term.taxonomy}-${term.id}`} value={term.id}>
                            {term.name} ({term.count})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={loadingCatItems || batchRunning}
                        onClick={() => handleFetchCategoryItems('dropdown')}
                        className="sm:col-span-3 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        نمایش لیست
                      </button>
                    </div>
                  )}
                </div>
              )}

              {catError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{catError}</span>
                </div>
              )}

              {/* Loaded Category Items List + Multi-Select Checkboxes + Batch Controls */}
              {catItems.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-slate-700 tabular-nums">
                      <span className="font-semibold text-slate-900">{catListHeading}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span>
                        {catFilterText.trim()
                          ? `نمایش ${filteredCatItems.length} از ${catItems.length} مورد`
                          : `${catItems.length} مورد`}
                      </span>
                      {catListSource && (
                        <>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-slate-500">{catListSource}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={batchRunning}
                        onClick={handleToggleSelectAll}
                        className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                      >
                        {allFilteredSelected ? 'لغو انتخاب همه' : 'انتخاب همه'}
                      </button>
                      <span className="text-xs text-slate-500 tabular-nums">
                        ({selectedUrls.length} انتخاب‌شده)
                      </span>
                    </div>
                  </div>

                  {catLimitedTo100 && (
                    <div className="p-2.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg leading-6">
                      افزونه نصب‌شده روی سایت نسخه قدیمی (۲.۲.۰) است و حداکثر ۱۰۰ مورد را برمی‌گرداند. برای نمایش و انتخاب تمام محصولات این دسته‌بندی بدون محدودیت، نسخه جدید <strong>۲.۲.۱</strong> را از دکمه بالای صفحه دانلود و روی وردپرس جایگزین کنید.
                    </div>
                  )}

                  {catItems.length > 6 && (
                    <input
                      type="text"
                      value={catFilterText}
                      onChange={(e) => setCatFilterText(e.target.value)}
                      placeholder="جستجو سریع در عنوان موارد این لیست..."
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
                    />
                  )}

                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-[420px] overflow-y-auto bg-white">
                    {filteredCatItems.map((item) => {
                      const isChecked = selectedUrls.includes(item.url);
                      const rowState = batchRowStates[item.url];
                      const isBusy =
                        rowState?.status === 'extracting' ||
                        rowState?.status === 'generating' ||
                        rowState?.status === 'pushing';

                      return (
                        <div
                          key={item.url}
                          className={`p-2.5 flex items-center gap-2.5 text-xs transition-colors ${
                            isChecked ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={batchRunning}
                            onChange={() => toggleSelectItem(item.url)}
                            className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
                          />

                          {item.thumb && (
                            <img
                              src={item.thumb}
                              loading="lazy"
                              alt=""
                              className="w-9 h-9 rounded-md object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-slate-900 truncate" title={item.title}>
                              {item.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 tabular-nums mt-0.5">
                              <span>{item.contentType === 'product' ? 'محصول' : 'مقاله'}</span>
                              {item.wordCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.wordCount} کلمه</span>
                                </>
                              )}
                              {item.status && item.status !== 'publish' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-amber-700">
                                    {item.status === 'draft' ? 'پیش‌نویس' : item.status}
                                  </span>
                                </>
                              )}
                            </div>

                            {rowState && rowState.status !== 'idle' && (
                              <div
                                className={`mt-1 text-[11px] flex flex-wrap items-center gap-2 ${
                                  rowState.status === 'done'
                                    ? 'text-emerald-700 font-medium'
                                    : rowState.status === 'error'
                                    ? 'text-red-700'
                                    : 'text-blue-700'
                                }`}
                              >
                                {isBusy && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                                <span>{rowState.message}</span>
                                {rowState.result && (
                                  <button
                                    type="button"
                                    onClick={() => handlePreviewBatchItem(item)}
                                    className="underline text-blue-700 hover:text-blue-900"
                                  >
                                    پیش‌نمایش
                                  </button>
                                )}
                                {rowState.permalink && (
                                  <a
                                    href={rowState.permalink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline inline-flex items-center gap-0.5"
                                  >
                                    <span>مشاهده</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={batchRunning || extracting}
                            onClick={() => handlePickSingleFromCategory(item)}
                            className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            انتخاب تکی
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Sequential Batch Execution Bar */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                          وضعیت آپلود گروهی:
                        </label>
                        <select
                          value={batchTargetStatus}
                          disabled={batchRunning || !isSiteConnected}
                          onChange={(e) =>
                            setBatchTargetStatus(
                              e.target.value === 'publish'
                                ? 'publish'
                                : e.target.value === 'keep'
                                ? 'keep'
                                : 'draft'
                            )
                          }
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-blue-600 disabled:opacity-50"
                        >
                          <option value="draft">پیش‌نویس (Draft - امن)</option>
                          <option value="publish">انتشار فوری (Publish)</option>
                          <option value="keep">حفظ وضعیت فعلی</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        {batchRunning ? (
                          <button
                            type="button"
                            onClick={handleStopBatch}
                            className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>توقف صف</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={selectedUrls.length === 0}
                            onClick={handleRunBatch}
                            className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {isSiteConnected
                                ? `تولید و آپلود گروهی (${selectedUrls.length} مورد)`
                                : `تولید گروهی پیش‌نمایش (${selectedUrls.length} مورد)`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {batchProgress.total > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                          <span>
                            {batchRunning
                              ? 'در حال پردازش نوبتی موارد انتخاب‌شده (با تنظیمات بخش ۰۲ و ۰۴)...'
                              : 'پردازش صف گروهی به پایان رسید.'}
                          </span>
                          <span>
                            {batchProgress.done} از {batchProgress.total}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-700 transition-all duration-300"
                            style={{
                              width: `${Math.round(
                                (batchProgress.done / Math.max(1, batchProgress.total)) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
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
              <span className="text-emerald-700 font-medium">
                {mergeMode === 'smart_merge'
                  ? 'در آپلود، متن قدیمی با محتوای میکس‌شده تازه جایگزین می‌شود (تصاویر حفظ می‌شوند)'
                  : 'متن فعلی بدون تغییر محفوظ می‌ماند'}
              </span>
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

            {/* Product Images Preview & Optional Manual Add/Upload for Vision Analysis */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-700" />
                  <span>تصاویر محصول برای بررسی هوش مصنوعی (حداکثر ۳ تصویر)</span>
                </span>
                <label className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer inline-flex items-center gap-1 transition-colors">
                  <Upload className="w-3 h-3" />
                  <span>آپلود عکس</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleUploadImageFile}
                    className="hidden"
                  />
                </label>
              </div>

              {imageUrls.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5">
                  {imageUrls.map((imgSrc, idx) => (
                    <div
                      key={`${idx}-${imgSrc.slice(0, 32)}`}
                      className="relative group w-16 h-16 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 shrink-0"
                    >
                      <img
                        src={imgSrc}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        title="حذف تصویر"
                        className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-slate-900/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {imageUrls.length < 3 && (
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    value={newImageUrlInput}
                    onChange={(e) => setNewImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddImageUrl();
                      }
                    }}
                    placeholder="لینک مستقیم تصویر محصول (اختیاری — در خواندن لینک خودکار استخراج می‌شود)"
                    className="flex-1 px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600 text-left"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    افزودن عکس
                  </button>
                </div>
              )}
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
              {mergeMode === 'smart_merge'
                ? 'اطلاعات مفید متن قبلی با نکات جدید و تصویر محصول میکس شده و یک محتوای کاملاً تازه و بدون تکرار جایگزین متن قدیمی می‌شود.'
                : '۲ یا ۳ پاراگراف جدید و غیرتکراری بر اساس کلمات کلیدی تولید شده و همراه با ساختار بصری سئویی تیروژ به انتهای محتوای قبلی اضافه می‌شود.'}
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

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={analyzeImages}
                onChange={(e) => setAnalyzeImages(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="text-xs leading-5">
                <span className="font-semibold text-slate-900 block">
                  بررسی و تحلیل تصویر محصول با هوش مصنوعی هنگام نگارش (Vision)
                </span>
                <span className="text-slate-500">
                  افزونه عکس محصول (شاخص و گالری) را می‌بیند تا نوع بسته‌بندی، رنگ، بافت، حجم و نوشته‌های روی محصول را دقیق‌تر در متن و مشخصات بنویسد.
                </span>
              </span>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-700">پاراگراف‌های ابتدایی:</span>
              <div className="flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setParagraphCount(2)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    paragraphCount === 2
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ۲ پاراگراف (استاندارد سئو)
                </button>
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
                  <span>حذف کامل متن قدیمی و میکس با محتوای تازه و غیرتکراری (با حفظ تصاویر و نسخه پشتیبان ۱ کلیکی)</span>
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
                <span className="text-emerald-700 font-medium">
                  {result.noveltyScore}% خلوص عدم تکرار
                </span>
                {result.seoAudit && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700">
                      {(result.seoAudit.overusedWordsCount ?? 0) === 0
                        ? '۰ کلمه تکراری'
                        : `${result.seoAudit.overusedWordsCount} کلمه پرتکرار`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700">
                      هدینگ‌ها: {result.seoAudit.headingsClean ? 'سالم' : 'نیاز به بررسی'}
                    </span>
                  </>
                )}
                {result.visionUsed && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-700 font-medium inline-flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>بررسی تصویر ({result.analyzedImagesCount || 1} عکس)</span>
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
                    mergeMode !== 'smart_merge' &&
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

                  <div
                    className={
                      existingContent &&
                      mergeMode !== 'smart_merge' &&
                      !(result.outputMode === 'tiroojh_merged' && mergeMode === 'merge_styled')
                        ? 'pt-3 border-t border-dashed border-slate-300'
                        : ''
                    }
                  >
                    <div className="text-xs font-medium text-blue-700 mb-2">
                      {mergeMode === 'smart_merge'
                        ? `محتوای تازه میکس‌شده (حذف کامل متن قبلی + میکس اطلاعات قبلی و جدید در ${result.paragraphCount} پاراگراف بدون تکرار${
                            result.outputMode === 'tiroojh_merged' ? ' + قالب تیروژ' : ''
                          }):`
                        : `بخش جدید ادغام‌شده در ادامه محتوا (${result.paragraphCount} پاراگراف تکمیلی${
                            result.outputMode === 'tiroojh_merged' ? ' + قالب سئویی تیروژ' : ''
                          }):`}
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
              ۰۴. تنظیمات ادغام و آپلود در سایت وردپرسی مقصد
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-6">
              {isSiteConnected
                ? `متصل به «${syncConfig?.siteName || syncConfig?.siteUrl}» — تصاویر قبلی حفظ می‌شوند و پیش از هر تغییر نسخه پشتیبان ۱ کلیکی در وردپرس ذخیره می‌شود.`
                : 'برای آپلود مستقیم از این پنل یا کار مستقیم از داخل پیشخوان وردپرس، ابتدا در نوار بالای صفحه سایت خود را با کلید واحد متصل کنید.'}
            </p>
          </div>

          {!isSiteConnected && (
            <div className="p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg leading-6">
              هنوز سایتی در نوار اتصال واحد (بالای صفحه) متصل نشده است. پس از وارد کردن آدرس سایت و کلیک روی «اتصال و همگام‌سازی»، دکمه‌های انتشار و پیش‌نویس فعال می‌شوند.
            </div>
          )}

          {/* Merge Mode Selector (Always visible for both modes so user can pick Replace+Mix or Append) */}
          <div className="space-y-1.5 pb-3 border-b border-slate-100">
            <span className="block text-xs font-medium text-slate-700">
              نحوه برخورد با متن فعلی محصول یا مقاله (پیش‌فرض: حذف متن قدیمی + میکس تازه):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 p-1 bg-slate-100 rounded-lg gap-1">
              <button
                type="button"
                onClick={() => setMergeMode('smart_merge')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mergeMode === 'smart_merge'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                حذف متن قبلی + میکس تازه
              </button>
              <button
                type="button"
                onClick={() => setMergeMode('merge_styled')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mergeMode === 'merge_styled'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                قاب جدا + الحاق به انتها
              </button>
              <button
                type="button"
                onClick={() => setMergeMode('append_only')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mergeMode === 'append_only'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                فقط الحاق به انتها
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-5">
              {mergeMode === 'smart_merge'
                ? 'محتوای متنی قبلی کامل حذف می‌شود و اطلاعات واقعی آن با نکات جدید و تصویر محصول میکس شده و به‌صورت یک محتوای کاملاً تازه و غیرتکراری جایگزین می‌گردد (تصاویر قبلی حفظ و نسخه پشتیبان ۱ کلیکی در وردپرس ذخیره می‌شود).'
                : mergeMode === 'merge_styled'
                ? 'متن قبلی بدون تغییر داخل قاب تیروژ قرار می‌گیرد و بخش جدید در ادامه آن اضافه می‌شود.'
                : 'فقط محتوای جدید به انتهای متن قبلی اضافه می‌شود بدون تغییر در ساختار متن قبلی.'}
            </p>
          </div>

          {result && (
            <div className="space-y-3">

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

      {/* Step 5 (Full-Width 12 cols): Interactive Product/Article Cards Workspace */}
      <div className="lg:col-span-12">
        <WorkspaceProductCards
          items={
            catItems.length > 0
              ? catItems
              : urlInput.trim() && (title.trim() || result)
              ? [
                  {
                    id: 0,
                    title: title.trim() || urlInput.trim(),
                    url: urlInput.trim(),
                    status: 'publish',
                    contentType,
                    wordCount: existingWordCount,
                    thumb: imageUrls[0] || undefined,
                  },
                ]
              : []
          }
          selectedUrls={selectedUrls}
          rowStates={batchRowStates}
          isSiteConnected={isSiteConnected}
          batchRunning={batchRunning}
          onGenerateCard={handleGenerateCard}
          onUploadCard={handleUploadCard}
          onInspectInPreview={handlePreviewBatchItem}
        />
      </div>
    </div>
  );
};
