import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  Link2,
  Check,
  Copy,
  RefreshCw,
  Loader2,
  AlertCircle,
  Unplug,
  Download,
} from 'lucide-react';
import { SyncConfigState } from '../types';

interface UnifiedSyncBarProps {
  syncConfig: SyncConfigState | null;
  onSyncUpdated: (next: SyncConfigState) => void;
  onKeyChanged?: () => void;
}

export const UnifiedSyncBar: React.FC<UnifiedSyncBarProps> = ({
  syncConfig,
  onSyncUpdated,
  onKeyChanged,
}) => {
  const [siteUrlInput, setSiteUrlInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!syncConfig) return;
    setSiteUrlInput((prev) => (prev === '' && syncConfig.siteUrl ? syncConfig.siteUrl : prev));
    setKeyInput((prev) => (prev === '' && syncConfig.unifiedKey ? syncConfig.unifiedKey : prev));
  }, [syncConfig]);

  const handleCopyKey = async () => {
    const val = keyInput.trim() || syncConfig?.unifiedKey || '';
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleRegenerateKey = async () => {
    setRegenerating(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/sync/key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regenerate: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'خطا در ساخت کلید جدید');
      }
      setKeyInput(data.unifiedKey || '');
      onSyncUpdated(data as SyncConfigState);
      onKeyChanged?.();
      setFeedback({
        ok: true,
        msg: 'کلید اتصال واحد جدید ساخته شد. همین کلید را در تنظیمات افزونه وردپرس قرار دهید یا فایل ZIP را مجدد دانلود کنید.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'خطا در تغییر کلید',
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = siteUrlInput.trim();
    const cleanKey = keyInput.trim();

    if (!cleanUrl) {
      setFeedback({ ok: false, msg: 'آدرس سایت وردپرسی خود را وارد کنید (مثال: https://yoursite.ir).' });
      return;
    }
    if (cleanKey.length < 8) {
      setFeedback({ ok: false, msg: 'کلید اتصال واحد باید حداقل ۸ کاراکتر باشد.' });
      return;
    }

    setConnecting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/sync/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteUrl: cleanUrl,
          unifiedKey: cleanKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.config) {
          onSyncUpdated(data.config as SyncConfigState);
        }
        throw new Error(data.error || 'اتصال به افزونه وردپرس برقرار نشد.');
      }
      const nextCfg = data.config as SyncConfigState;
      setSiteUrlInput(nextCfg.siteUrl);
      setKeyInput(nextCfg.unifiedKey);
      onSyncUpdated(nextCfg);
      onKeyChanged?.();
      setFeedback({
        ok: true,
        msg: `اتصال دوطرفه با «${nextCfg.siteName || nextCfg.siteUrl}» برقرار شد. همگام‌سازی زنده پیشخوان وردپرس فعال است.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'خطا در اتصال به سایت وردپرس',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/sync/disconnect', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.config) {
        onSyncUpdated(data.config as SyncConfigState);
        setFeedback({ ok: true, msg: 'اتصال همگام‌سازی قطع شد.' });
      }
    } finally {
      setDisconnecting(false);
    }
  };

  const formatHeartbeat = (iso: string | null) => {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const isConnected = Boolean(syncConfig?.connected);
  const isOutdatedPlugin = (() => {
    if (!isConnected || !syncConfig?.pluginVersion) return false;
    const parts = syncConfig.pluginVersion
      .replace(/[^0-9.]/g, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
    const [maj = 0, min = 0] = parts;
    return maj < 2 || (maj === 2 && min < 1);
  })();

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            اتصال یکپارچه با کلید واحد (Unified Connection Key)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            همین یک کلید را در افزونه وردپرس و این پنل ست کنید؛ تمام درخواست‌های پیشخوان وردپرس و آپلود انتشار/پیش‌نویس بدون خطای ۴۰۳ همگام می‌شوند.
          </p>
        </div>

        {/* Unboxed typographic status metadata (zero pills, zero pulsing dots) */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums shrink-0">
          {isConnected ? (
            <>
              <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>متصل به {syncConfig?.siteName || syncConfig?.siteUrl}</span>
              </span>
              {syncConfig?.pluginVersion && (
                <>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-600">افزونه نسخه {syncConfig.pluginVersion}</span>
                </>
              )}
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600">
                آخرین همگام‌سازی: {formatHeartbeat(syncConfig?.lastHeartbeat ?? null)}
              </span>
              {typeof syncConfig?.processedJobsCount === 'number' && syncConfig.processedJobsCount > 0 && (
                <>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-600">
                    {syncConfig.processedJobsCount} درخواست پردازش‌شده
                  </span>
                </>
              )}
            </>
          ) : (
            <span className="text-slate-500">
              وضعیت: آماده اتصال · این کلید به‌صورت خودکار داخل فایل ZIP افزونه نیز قرار دارد
            </span>
          )}
        </div>
      </div>

      <form onSubmit={handleConnect} className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            آدرس سایت وردپرسی شما
          </label>
          <div className="relative">
            <Link2 className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              dir="ltr"
              value={siteUrlInput}
              onChange={(e) => setSiteUrlInput(e.target.value)}
              placeholder="https://yoursite.ir"
              className="w-full pr-9 pl-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-left focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        <div className="lg:col-span-5">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            کلید اتصال واحد افزونه (در تنظیمات افزونه وردپرس دقیقاً همین کلید باشد)
          </label>
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                dir="ltr"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="sca_..."
                className="w-full pr-9 pl-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-left focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <button
              type="button"
              onClick={handleCopyKey}
              title="کپی کلید واحد"
              className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'کپی شد' : 'کپی'}</span>
            </button>
            <button
              type="button"
              onClick={handleRegenerateKey}
              disabled={regenerating}
              title="ساخت کلید جدید"
              className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
              <span>جدید</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-3 flex items-center gap-2">
          <button
            type="submit"
            disabled={connecting}
            className="flex-1 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {connecting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>در حال اتصال...</span>
              </>
            ) : (
              <span>{isConnected ? 'بروزرسانی اتصال' : 'اتصال و همگام‌سازی'}</span>
            )}
          </button>

          {isConnected && (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              title="قطع همگام‌سازی"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>قطع</span>
            </button>
          )}
        </div>
      </form>

      {(feedback || (!feedback && syncConfig?.lastError)) && (
        <div
          className={`mt-3 p-2.5 text-xs rounded-lg border flex items-start gap-2 ${
            feedback?.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback?.ok ? (
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback ? feedback.msg : syncConfig?.lastError}</span>
        </div>
      )}

      {isOutdatedPlugin && (
        <div className="mt-3 p-3 text-xs rounded-lg border bg-amber-50 border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 leading-6">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              نسخه افزونه نصب‌شده روی سایت شما ({syncConfig?.pluginVersion}) قدیمی است و هنگام آپلود، باکس‌ها و جداول قالب تیروژ را حذف می‌کند. برای نمایش دقیق قالب جدید و ادغام بدون حذف متن قبلی، فایل ZIP نسخه ۲.۱.۰ را دانلود و روی وردپرس جایگزین کنید.
            </span>
          </div>
          <a
            href="/api/plugin/download"
            download="seo-content-appender.zip"
            className="px-3 py-1.5 text-xs font-medium text-white bg-amber-800 hover:bg-amber-900 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود نسخه ۲.۱.۰</span>
          </a>
        </div>
      )}
    </section>
  );
};
