import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import { ActiveTab, ApiLogItem, PluginFileItem, SyncConfigState } from './types';
import { UnifiedSyncBar } from './components/UnifiedSyncBar';
import { LiveStudio } from './components/LiveStudio';
import { InstallGuide } from './components/InstallGuide';
import { PluginCodeViewer } from './components/PluginCodeViewer';
import { ApiLogsView } from './components/ApiLogsView';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [pluginFiles, setPluginFiles] = useState<PluginFileItem[]>([]);
  const [apiEndpoint, setApiEndpoint] = useState<string>('');
  const [logs, setLogs] = useState<ApiLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [syncConfig, setSyncConfig] = useState<SyncConfigState | null>(null);

  const fetchSyncConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/sync/config');
      if (!res.ok) return;
      const data = (await res.json()) as SyncConfigState;
      setSyncConfig(data);
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const fetchPluginMetadata = useCallback(async () => {
    try {
      const res = await fetch('/api/plugin/files');
      if (!res.ok) return;
      const data = await res.json();
      setPluginFiles(Array.isArray(data.files) ? data.files : []);
      setApiEndpoint(data.apiEndpoint || `${window.location.origin}/api/wp-plugin/generate`);
    } catch {
      setApiEndpoint(`${window.location.origin}/api/wp-plugin/generate`);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetch('/api/wp-plugin/logs');
      if (!res.ok) return;
      const data = await res.json();
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSyncConfig();
    fetchPluginMetadata();
    fetchLogs();
  }, [fetchSyncConfig, fetchPluginMetadata, fetchLogs]);

  // Keep heartbeat status & WordPress Admin job logs updated while connected
  useEffect(() => {
    if (!syncConfig?.connected) return;
    const timer = setInterval(() => {
      fetchSyncConfig();
      fetchLogs();
    }, 6000);
    return () => clearInterval(timer);
  }, [syncConfig?.connected, fetchSyncConfig, fetchLogs]);

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'studio', label: 'تست زنده لینک' },
    { id: 'install', label: 'نصب در وردپرس' },
    { id: 'code', label: 'کدهای افزونه' },
    { id: 'logs', label: 'گزارش API' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('studio');
            }}
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            افزونه تکمیل محتوای سئو وردپرس
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-blue-700 text-slate-900 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <a
              href="/api/plugin/download"
              download="seo-content-appender.zip"
              className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دانلود افزونه (.zip)</span>
            </a>
          </div>
        </div>

        {/* Compact Nav Row for Split Preview & Mobile */}
        <div className="lg:hidden border-t border-slate-100 px-4 sm:px-6 py-2 flex items-center gap-5 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`text-xs py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 py-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 text-balance">
              {activeTab === 'studio' && 'تکمیل محتوای سئو + تحلیل تصویر محصول + قالب تیروژ (نسخه ۲.۴.۱)'}
              {activeTab === 'install' && 'نصب نسخه ۲.۴.۱ افزونه و اتصال یکپارچه با کلید واحد'}
              {activeTab === 'code' && 'بررسی سورس‌کد PHP افزونه وردپرس (نسخه ۲.۴.۱)'}
              {activeTab === 'logs' && 'مانیتورینگ و تاریخچه درخواست‌های API'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {activeTab === 'studio' &&
                'حذف کامل متن قدیمی محصول/مقاله و میکس با محتوای تازه و بدون تکرار + بررسی خودکار تصویر محصول (Vision) و قالب یکپارچه تیروژ.'}
              {activeTab === 'install' &&
                'بسته نصبی نسخه ۲.۴.۱ شامل جایگزینی کامل متن قبلی با محتوای میکس‌شده تازه و بدون تکرار، تحلیل بصری تصویر محصول، لینک دسته‌بندی و کلید اتصال واحد است.'}
              {activeTab === 'code' &&
                'کدهای کامل پلاگین نسخه ۲.۴.۱ شامل حذف متن قدیمی و میکس تازه بدون تکرار (با حفظ تصاویر)، استخراج تصاویر و گالری محصول و گزینه تحلیل تصویری (Vision).'}
              {activeTab === 'logs' &&
                'گزارش زنده تمام درخواست‌های ارسال‌شده از سمت پیشخوان وردپرس یا پنل وب.'}
            </p>
          </div>
        </div>

        <UnifiedSyncBar
          syncConfig={syncConfig}
          onSyncUpdated={setSyncConfig}
          onKeyChanged={fetchPluginMetadata}
        />

        {activeTab === 'studio' && <LiveStudio syncConfig={syncConfig} onGenerated={fetchLogs} />}
        {activeTab === 'install' && (
          <InstallGuide apiEndpoint={apiEndpoint} syncConfig={syncConfig} />
        )}
        {activeTab === 'code' && <PluginCodeViewer files={pluginFiles} />}
        {activeTab === 'logs' && (
          <ApiLogsView
            logs={logs}
            loading={logsLoading}
            onRefresh={fetchLogs}
            onGoToStudio={() => setActiveTab('studio')}
          />
        )}
      </main>
    </div>
  );
}
