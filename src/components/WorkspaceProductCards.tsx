import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  UploadCloud,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { CategoryItem, GeneratedResult } from '../types';

export interface WorkspaceCardState {
  status: 'idle' | 'extracting' | 'generating' | 'pushing' | 'done' | 'error';
  message?: string;
  uploadMessage?: string;
  permalink?: string;
  editLink?: string;
  result?: GeneratedResult;
  extractedTitle?: string;
  extractedExisting?: string;
  extractedKeywords?: string[];
  extractedType?: 'product' | 'article';
  pushingStatus?: 'draft' | 'publish' | 'keep' | null;
}

interface WorkspaceProductCardsProps {
  items: CategoryItem[];
  selectedUrls: string[];
  rowStates: Record<string, WorkspaceCardState>;
  isSiteConnected: boolean;
  batchRunning: boolean;
  onGenerateCard: (item: CategoryItem) => Promise<void>;
  onUploadCard: (item: CategoryItem, targetStatus: 'draft' | 'publish' | 'keep') => Promise<void>;
  onInspectInPreview: (item: CategoryItem) => void;
}

export const WorkspaceProductCards: React.FC<WorkspaceProductCardsProps> = ({
  items,
  selectedUrls,
  rowStates,
  isSiteConnected,
  batchRunning,
  onGenerateCard,
  onUploadCard,
  onInspectInPreview,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'selected' | 'generated'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [cardViewTab, setCardViewTab] = useState<Record<string, 'preview' | 'source'>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generatedCount = useMemo(
    () => items.filter((it) => Boolean(rowStates[it.url]?.result)).length,
    [items, rowStates]
  );

  const filteredItems = useMemo(() => {
    let list = items;
    if (filterMode === 'selected' && selectedUrls.length > 0) {
      const selSet = new Set(selectedUrls);
      list = list.filter((it) => selSet.has(it.url));
    } else if (filterMode === 'generated') {
      list = list.filter((it) => Boolean(rowStates[it.url]?.result));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.url.toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, filterMode, selectedUrls, rowStates, searchQuery]);

  const displayedItems = filteredItems.slice(0, visibleLimit);

  const copyText = async (key: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const downloadHtmlFile = (item: CategoryItem, html: string) => {
    const safeSlug = item.title
      .trim()
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'seo-content';
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const toggleExpand = (url: string, currentlyOpen: boolean) => {
    setExpandedCards((prev) => ({ ...prev, [url]: !currentlyOpen }));
  };

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            ۰۵. میز کار کارت‌های محصول / مقاله (تولید، پیش‌نمایش و آپلود مستقیم)
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-6">
            برای هر محصول با یک کلیک محتوای قبلی خوانده و به‌صورت هوشمند بدون تکرار با قالب تیروژ ادغام می‌شود؛ سپس نام انگلیسی، توضیح کوتاه ووکامرس و محتوای کامل را مستقیماً به‌عنوان پیش‌نویس یا انتشار آپلود کنید.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setVisibleLimit(20);
              }}
              className={`px-2.5 py-1 font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              همه ({items.length})
            </button>
            {selectedUrls.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterMode('selected');
                  setVisibleLimit(20);
                }}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                  filterMode === 'selected'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                انتخاب‌شده ({selectedUrls.length})
              </button>
            )}
            {generatedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterMode('generated');
                  setVisibleLimit(20);
                }}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                  filterMode === 'generated'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تولیدشده ({generatedCount})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Search for large lists */}
      {items.length > 5 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(20);
            }}
            placeholder="جستجو در نام یا لینک محصولات در میز کار..."
            className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
          />
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            نمایش {displayedItems.length} از {filteredItems.length} مورد
          </span>
        </div>
      )}

      {/* Interactive Product Cards List */}
      <div className="space-y-4">
        {displayedItems.map((item) => {
          const state = rowStates[item.url];
          const gen = state?.result;
          const isWorking =
            state?.status === 'extracting' ||
            state?.status === 'generating' ||
            state?.status === 'pushing';
          const isPushing = Boolean(state?.pushingStatus);
          const isExpanded =
            expandedCards[item.url] !== undefined ? expandedCards[item.url] : Boolean(gen);
          const activeSubTab = cardViewTab[item.url] || 'preview';

          return (
            <article
              key={item.url}
              className="border border-slate-200 rounded-xl bg-white overflow-hidden transition-colors"
            >
              {/* Card Top Header (Exact Visual Ergonomics from Screenshot 1) */}
              <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Product Identity (Right side in RTL) */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {item.thumb ? (
                    <img
                      src={item.thumb}
                      loading="lazy"
                      alt=""
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-6">
                      {state?.extractedTitle || item.title}
                    </h3>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      dir="ltr"
                      className="block text-xs font-mono text-emerald-700 hover:text-emerald-900 truncate text-right"
                      title={item.url}
                    >
                      {item.url}
                    </a>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                      <span>{item.contentType === 'product' ? 'محصول ووکامرس' : 'مقاله وبلاگ'}</span>
                      {item.wordCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>محتوای فعلی: {item.wordCount} کلمه</span>
                        </>
                      )}
                      {gen && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-medium">
                            آماده آپلود ({gen.wordCount} کلمه · {gen.zwnjCount} نیم‌فاصله
                            {gen.visionUsed ? ` · تحلیل ${gen.analyzedImagesCount || 1} تصویر` : ''})
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Toolbar (Left side in RTL) */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {gen ? (
                    <>
                      <button
                        type="button"
                        disabled={!isSiteConnected || isWorking || isPushing || batchRunning}
                        onClick={() => onUploadCard(item, 'draft')}
                        className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {state?.pushingStatus === 'draft' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UploadCloud className="w-3.5 h-3.5" />
                        )}
                        <span>آپلود پیش‌نویس</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isSiteConnected || isWorking || isPushing || batchRunning}
                        onClick={() => onUploadCard(item, 'publish')}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {state?.pushingStatus === 'publish' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UploadCloud className="w-3.5 h-3.5" />
                        )}
                        <span>انتشار</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => copyText(`html-${item.url}`, gen.html)}
                        title="کپی سورس HTML"
                        className="p-2 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                      >
                        {copiedKey === `html-${item.url}` ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadHtmlFile(item, gen.html)}
                        title="دانلود فایل HTML"
                        className="p-2 text-emerald-700 hover:text-emerald-900 bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={isWorking || batchRunning}
                        onClick={() => onGenerateCard(item)}
                        className="px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50/60 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {isWorking ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>تولید مجدد</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleExpand(item.url, isExpanded)}
                        title={isExpanded ? 'بستن جزئیات' : 'نمایش جزئیات'}
                        className="p-2 text-slate-500 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isWorking || batchRunning}
                      onClick={() => onGenerateCard(item)}
                      className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {isWorking ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                          <span>{state?.message || 'در حال خواندن و تولید...'}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-slate-600" />
                          <span>تولید محتوا</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Error Bar */}
              {state?.status === 'error' && state.message && (
                <div className="mx-4 mb-4 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{state.message}</span>
                </div>
              )}

              {/* Upload Success Banner (Exact Screenshot 2 Style) */}
              {state?.uploadMessage && (
                <div className="mx-4 mb-4 p-3.5 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg space-y-2">
                  <div className="flex items-start gap-2 font-medium">
                    <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{state.uploadMessage}</span>
                  </div>
                  {(state.permalink || state.editLink) && (
                    <div className="flex flex-wrap items-center gap-4 pr-6">
                      {state.permalink && (
                        <a
                          href={state.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-emerald-800 underline inline-flex items-center gap-1"
                        >
                          <span>مشاهده در سایت</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {state.editLink && (
                        <a
                          href={state.editLink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-emerald-800 underline inline-flex items-center gap-1"
                        >
                          <span>ویرایش در پیشخوان وردپرس</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Expanded SEO Package + Short Description + Full Preview (Screenshot 1 Body) */}
              {gen && isExpanded && (
                <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-100 space-y-4 bg-slate-50/40">
                  {/* Side-by-side SEO Title (H1) & English Name (Custom Field) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg">
                      <div className="text-[11px] font-medium text-slate-500 mb-1">
                        عنوان سئو (H1)
                      </div>
                      <div className="text-sm font-bold text-slate-900">
                        {state?.extractedTitle || item.title}
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          نام انگلیسی (ارسال خودکار به product_en_name)
                        </span>
                        {gen.englishName && (
                          <button
                            type="button"
                            onClick={() => copyText(`eng-${item.url}`, gen.englishName || '')}
                            className="text-[11px] text-blue-700 hover:text-blue-900 inline-flex items-center gap-1"
                          >
                            {copiedKey === `eng-${item.url}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedKey === `eng-${item.url}` ? 'کپی شد' : 'کپی'}</span>
                          </button>
                        )}
                      </div>
                      <div
                        dir="ltr"
                        className="text-xs sm:text-sm font-mono text-slate-800 text-left break-words"
                      >
                        {gen.englishName || '—'}
                      </div>
                    </div>
                  </div>

                  {/* Meta Description Strip */}
                  {gen.metaDescription && (
                    <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-700 tabular-nums">
                          متادیسکریپشن سئو ({gen.metaDescription.length} کاراکتر — ارسال خودکار به Yoast/RankMath)
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(`meta-${item.url}`, gen.metaDescription || '')}
                          className="text-xs text-blue-700 hover:text-blue-900 inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          {copiedKey === `meta-${item.url}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === `meta-${item.url}` ? 'کپی شد' : 'کپی'}</span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-700 leading-6">{gen.metaDescription}</p>
                    </div>
                  )}

                  {/* WooCommerce Short Description Card (Exact Screenshot 1 Design) */}
                  {gen.shortDescriptionHtml && (
                    <div className="p-4 bg-white border border-blue-200 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                          <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
                          <span>توضیح کوتاه (ارسال خودکار در پیش‌نویس ووکامرس)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(`short-${item.url}`, gen.shortDescriptionHtml || '')
                          }
                          className="text-xs font-medium text-blue-700 hover:text-blue-900 inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          {copiedKey === `short-${item.url}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === `short-${item.url}` ? 'کپی شد' : 'کپی'}</span>
                        </button>
                      </div>
                      <div
                        dir="rtl"
                        className="text-sm text-slate-900"
                        dangerouslySetInnerHTML={{ __html: gen.shortDescriptionHtml }}
                      />
                    </div>
                  )}

                  {/* Full Merged Tiroojh Content Preview / HTML Source */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center p-0.5 bg-slate-200/70 rounded-lg text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setCardViewTab((prev) => ({ ...prev, [item.url]: 'preview' }))
                          }
                          className={`px-2.5 py-1 font-medium rounded-md inline-flex items-center gap-1 transition-colors ${
                            activeSubTab === 'preview'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>پیش‌نمایش قالب یکپارچه</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCardViewTab((prev) => ({ ...prev, [item.url]: 'source' }))
                          }
                          className={`px-2.5 py-1 font-medium rounded-md inline-flex items-center gap-1 transition-colors ${
                            activeSubTab === 'source'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>سورس HTML</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectInPreview(item)}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900 underline whitespace-nowrap"
                        >
                          ارسال به بخش ۰۳ و ۰۴
                        </button>
                      </div>
                    </div>

                    {activeSubTab === 'source' ? (
                      <pre
                        dir="ltr"
                        className="p-4 bg-slate-900 text-slate-100 text-xs font-mono leading-6 overflow-x-auto max-h-[380px] whitespace-pre-wrap text-left"
                      >
                        {gen.html}
                      </pre>
                    ) : (
                      <div
                        dir="rtl"
                        className="p-4 max-h-[420px] overflow-y-auto text-sm text-slate-900"
                        dangerouslySetInnerHTML={{ __html: gen.html }}
                      />
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Load More Pagination for Large Categories (383+ items) */}
      {filteredItems.length > visibleLimit && (
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 20)}
            className="px-5 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors tabular-nums"
          >
            نمایش ۲۰ مورد بعدی ({filteredItems.length - visibleLimit} مورد باقی‌مانده)
          </button>
        </div>
      )}
    </section>
  );
};
