import React, { useState } from 'react';
import { Copy, Check, FileCode2, Download } from 'lucide-react';
import { PluginFileItem } from '../types';

interface PluginCodeViewerProps {
  files: PluginFileItem[];
}

export const PluginCodeViewer: React.FC<PluginCodeViewerProps> = ({ files }) => {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path || '');
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (files.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        در حال بارگذاری ساختار فایل‌های افزونه...
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* File Sidebar */}
      <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-slate-200 bg-slate-50 p-4 space-y-2">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <span className="text-xs font-semibold text-slate-700">ساختار فایل‌های افزونه</span>
          <a
            href="/api/plugin/download"
            download="seo-content-appender.zip"
            className="text-xs font-medium text-blue-700 hover:underline flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود ZIP</span>
          </a>
        </div>

        <nav className="space-y-1">
          {files.map((file) => {
            const isActive = activeFile?.path === file.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-right px-3 py-2.5 rounded-lg transition-colors flex items-start gap-2.5 ${
                  isActive
                    ? 'bg-white border border-slate-200 text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <FileCode2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div dir="ltr" className="text-xs font-mono font-medium truncate text-left">
                    {file.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 line-clamp-2 leading-5">
                    {file.description}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Code Pane */}
      <div className="lg:col-span-8 flex flex-col min-w-0">
        {activeFile && (
          <>
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-white">
              <div className="min-w-0">
                <div dir="ltr" className="text-xs font-mono font-semibold text-slate-900 truncate text-left">
                  {activeFile.path}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">{activeFile.description}</div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'کپی شد' : 'کپی کد'}</span>
              </button>
            </div>
            <div className="bg-slate-950 text-slate-100 p-5 overflow-auto max-h-[640px]">
              <pre dir="ltr" className="text-xs font-mono leading-6 text-left whitespace-pre">
                {activeFile.content}
              </pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
