import React, { useState } from 'react';
import { Download, Copy, Check, Activity, AlertCircle } from 'lucide-react';
import { SyncConfigState } from '../types';

interface InstallGuideProps {
  apiEndpoint: string;
  syncConfig: SyncConfigState | null;
}

const REQUIREMENTS_CHECKLIST = [
  {
    index: '۰۱',
    title: 'ادغام کامل با قالب بصری و سئویی تیروژ',
    detail:
      'کارت‌های شناسنامه سریع، سازگاری با انواع مخاطب، شاخص‌های بصری عملکرد، خواص و نتایج، تجربه خریداران، ترکیبات و هشدارها، مراحل استفاده، روتین، FAQ و باکس جمع‌بندی برند با آیکون‌های SVG خالص.',
  },
  {
    index: '۰۲',
    title: 'حذف متن قدیمی + میکس تازه (با حفظ تصاویر و بکاپ ۱ کلیکی)',
    detail:
      'در حالت پیش‌فرض، متن قبلی محصول یا مقاله کامل حذف می‌شود، اطلاعات واقعی آن با محتوای جدید میکس و به‌صورت کاملاً تازه و بدون تکرار بازنویسی می‌گردد (تصاویر قبلی و نسخه پشتیبان ۱ کلیکی حفظ می‌شوند).',
  },
  {
    index: '۰۳',
    title: 'اتصال با یک کلید واحد (بدون خطای ۴۰۳)',
    detail:
      'افزونه هنگام دانلود به‌طور خودکار با کلید واحد همین پنل جفت شده است. با یکبار اتصال، هم از داخل پیشخوان وردپرس و هم از پنل وب بدون خطای ۴۰۳ کار می‌کند.',
  },
  {
    index: '۰۴',
    title: 'متادیسکریپشن استاندارد، کلمات کلیدی و توضیح کوتاه',
    detail:
      'تولید خودکار متادیسکریپشن حداکثر ۱۵۵ کاراکتر با الگوی عبارت‌های کلیدی جداشده با | (۲ بار کلمه کلیدی اصلی + خرید با بهترین قیمت + ترکیب کلمات فرعی)، نام انگلیسی محصول، همگام‌سازی با Yoast/RankMath و کارت توضیح کوتاه ووکامرس.',
  },
  {
    index: '۰۵',
    title: 'تحلیل بصری تصویر محصول و لینک دسته‌بندی (جدید در ۲.۴.۰)',
    detail:
      'افزونه به‌صورت خودکار تصویر شاخص و گالری محصول را دیده و ویژگی‌های ظاهری، بسته‌بندی، رنگ، بافت و متن روی محصول را تحلیل می‌کند تا محتوای دقیق‌تری بنویسد (همراه با لینک دسته‌بندی، پردازش گروهی و لینک تکی).',
  },
  {
    index: '۰۶',
    title: 'سورس خالص بدون نیم‌فاصله و کلیشه ماشینی',
    detail:
      'حذف قطعی تمام نیم‌فاصله‌ها (U+200C)، حذف کلیشه‌های هوش مصنوعی، حفظ کامل ساختار هدینگ‌های H2/H3 بدون تگ strong تودرتو و آپلود با وضعیت انتشار (Publish) یا پیش‌نویس (Draft).',
  },
];

export const InstallGuide: React.FC<InstallGuideProps> = ({ apiEndpoint, syncConfig }) => {
  const [copiedKey, setCopiedKey] = useState(false);
  const [testingHealth, setTestingHealth] = useState(false);
  const [healthStatus, setHealthStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const unifiedKey = syncConfig?.unifiedKey || '';

  const handleCopyKey = async () => {
    if (!unifiedKey) return;
    try {
      await navigator.clipboard.writeText(unifiedKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTestHealth = async () => {
    setTestingHealth(true);
    setHealthStatus(null);
    try {
      const res = await fetch('/api/wp-plugin/health');
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error('پاسخ نامعتبر از سرور API');
      }
      setHealthStatus({
        ok: true,
        message: syncConfig?.connected
          ? `سرور نسخه ${data.version || '2.4.0'} فعال است و همگام‌سازی زنده با «${syncConfig.siteName || syncConfig.siteUrl}» برقرار می‌باشد.`
          : `سرور نسخه ${data.version || '2.4.0'} فعال است. پس از نصب افزونه، آدرس سایت خود را در نوار بالای صفحه وارد کرده و روی «اتصال و همگام‌سازی» بزنید.`,
      });
    } catch (err) {
      setHealthStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'خطا در بررسی وضعیت سرور',
      });
    } finally {
      setTestingHealth(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary Release & Connection Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs text-slate-500 tabular-nums">
              نسخه ۲.۴.۱ · حذف متن قدیمی و میکس تازه بدون تکرار · بررسی تصویر محصول (Vision) · قالب یکپارچه تیروژ
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              بسته نصبی نسخه ۲.۴.۱ (میکس و بازنویسی تازه بدون تکرار + تحلیل تصویر محصول)
            </h2>
            <p className="text-sm text-slate-600 leading-7">
              کلید اتصال واحد شما به‌صورت خودکار داخل فایل ZIP قرار می‌گیرد. با نصب نسخه ۲.۴.۱، برای محصولاتی که از قبل متن دارند، متن قدیمی به‌طور کامل حذف شده و اطلاعات مفید آن با محتوای جدید و تحلیل تصویر (Vision) میکس می‌شود تا یک محتوای کاملاً تازه و بدون تکرار ثبت گردد (تصاویر قبلی محفوظ می‌مانند).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="/api/plugin/download"
              download="seo-content-appender.zip"
              className="px-5 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>دانلود نسخه ۲.۴.۱ (.zip)</span>
            </a>
            <button
              type="button"
              onClick={handleTestHealth}
              disabled={testingHealth}
              className="px-4 py-3 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Activity className="w-4 h-4" />
              <span>{testingHealth ? 'در حال بررسی...' : 'بررسی وضعیت سرویس'}</span>
            </button>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            کلید اتصال واحد قرارگرفته داخل بسته ZIP:
          </div>
          <div className="flex items-center gap-2">
            <code
              dir="ltr"
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-800 truncate max-w-md"
            >
              {unifiedKey || 'در حال بارگذاری...'}
            </code>
            <button
              type="button"
              onClick={handleCopyKey}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedKey ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey ? 'کپی شد' : 'کپی کلید واحد'}</span>
            </button>
          </div>
        </div>

        <div className="mt-2 text-xs text-slate-400 font-mono text-left" dir="ltr">
          Bridge URL: {apiEndpoint}
        </div>

        {healthStatus && (
          <div
            className={`mt-4 p-3 text-xs rounded-lg border flex items-center gap-2 ${
              healthStatus.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {healthStatus.ok ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{healthStatus.message}</span>
          </div>
        )}
      </section>

      {/* 3-Step Unified Pairing Guide + Requirements Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            مراحل نصب و آپدیت به نسخه ۲.۴.۱
          </h3>
          <ol className="space-y-5 text-sm">
            <li className="pb-4 border-b border-slate-100">
              <div className="font-semibold text-slate-900 mb-1">
                ۰۱. دانلود و جایگزینی نسخه ۲.۴.۱ روی وردپرس
              </div>
              <p className="text-xs text-slate-600 leading-6">
                فایل <span className="font-mono">seo-content-appender.zip</span> را دانلود کرده و از مسیر «افزونه‌ها ← افزودن ← بارگذاری افزونه» نصب و جایگزین نسخه قبلی کنید.
              </p>
            </li>
            <li className="pb-4 border-b border-slate-100">
              <div className="font-semibold text-slate-900 mb-1">
                ۰۲. اتصال یک‌باره با کلید واحد در نوار بالای همین صفحه
              </div>
              <p className="text-xs text-slate-600 leading-6">
                آدرس سایت وردپرسی خود را در نوار بالای صفحه وارد کرده و روی «اتصال و همگام‌سازی» بزنید. کلید واحد به‌طور خودکار در بسته نصبی هماهنگ شده است.
              </p>
            </li>
            <li>
              <div className="font-semibold text-slate-900 mb-1">
                ۰۳. انتخاب از لینک دسته‌بندی، لیست دسته‌ها یا لینک تکی
              </div>
              <p className="text-xs text-slate-600 leading-6">
                می‌توانید کل یک دسته‌بندی محصولات یا بلاگ را یکجا بخوانید و چند مورد را همزمان تکمیل کنید، یا مثل قبل از لینک تکی و متاباکس صفحه محصول استفاده نمایید.
              </p>
            </li>
          </ol>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            قابلیت‌های یکپارچه‌شده در نسخه ۲.۴.۱
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            {REQUIREMENTS_CHECKLIST.map((item) => (
              <div key={item.index} className="pb-4 border-b border-slate-100 last:border-b-0">
                <div className="text-xs font-semibold text-blue-700 mb-1 tabular-nums">
                  {item.index}. {item.title}
                </div>
                <p className="text-xs text-slate-600 leading-6">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
