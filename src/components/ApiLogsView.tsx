import React from 'react';
import { RefreshCw, Check } from 'lucide-react';
import { ApiLogItem } from '../types';

interface ApiLogsViewProps {
  logs: ApiLogItem[];
  loading: boolean;
  onRefresh: () => void;
  onGoToStudio: () => void;
}

export const ApiLogsView: React.FC<ApiLogsViewProps> = ({
  logs,
  loading,
  onRefresh,
  onGoToStudio,
}) => {
  const formatDate = (iso: string) => {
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

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            گزارش درخواست‌های API تولید محتوا
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            درخواست‌های ارسالی از افزونه نصب‌شده روی وردپرس و آزمایشگاه زنده وب در این جدول ثبت می‌شوند.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>بروزرسانی</span>
        </button>
      </div>

      {loading && logs.length === 0 ? (
        <div className="p-6 space-y-3">
          <div className="h-9 bg-slate-100 rounded animate-pulse" />
          <div className="h-9 bg-slate-100 rounded animate-pulse" />
          <div className="h-9 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : logs.length === 0 ? (
        <div className="p-12 text-center space-y-3">
          <p className="text-sm text-slate-600">
            هنوز درخواستی از سمت افزونه وردپرس یا شبیه‌ساز ثبت نشده است.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            اجرای اولین تست در شبیه‌ساز
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-medium">زمان</th>
                <th className="py-3 px-4 font-medium">منبع اتصال</th>
                <th className="py-3 px-4 font-medium">عنوان صفحه</th>
                <th className="py-3 px-4 font-medium">نوع</th>
                <th className="py-3 px-4 font-medium">وضعیت مقصد</th>
                <th className="py-3 px-4 font-medium text-left">پاراگراف / کلمه</th>
                <th className="py-3 px-4 font-medium text-left">عدم تکرار</th>
                <th className="py-3 px-4 font-medium text-left">سلامت سورس</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 tabular-nums">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                    {formatDate(row.timestamp)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {row.source === 'wordpress_plugin' ? 'افزونه وردپرس' : 'شبیه‌ساز وب'}
                  </td>
                  <td className="py-3 px-4 max-w-xs truncate font-medium text-slate-900">
                    {row.title}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {row.contentType === 'product' ? 'محصول' : 'مقاله'}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {row.pushedStatus === 'publish'
                      ? 'منتشرشده'
                      : row.pushedStatus === 'draft'
                      ? 'پیش‌نویس'
                      : row.pushedStatus === 'keep'
                      ? 'وضعیت قبلی'
                      : 'پیش‌نمایش'}
                  </td>
                  <td className="py-3 px-4 text-left whitespace-nowrap">
                    {row.paragraphCount} پاراگراف · {row.wordCount} کلمه
                  </td>
                  <td className="py-3 px-4 text-left whitespace-nowrap">
                    {row.noveltyScore}%
                  </td>
                  <td className="py-3 px-4 text-left whitespace-nowrap text-emerald-700">
                    <span className="inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>{row.zwnjCount} نیم‌فاصله</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
