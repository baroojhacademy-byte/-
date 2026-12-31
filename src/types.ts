export type OutputMode = 'tiroojh_merged' | 'pure_paragraphs';
export type MergeMode = 'smart_merge' | 'merge_styled' | 'append_only';

export interface TiroojhSectionToggles {
  specs: boolean;
  compatibility: boolean;
  meters: boolean;
  properties: boolean;
  reviews: boolean;
  ingredients: boolean;
  usage: boolean;
  routine: boolean;
  faqs: boolean;
  closing: boolean;
}

export interface SeoAuditSummary {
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

export interface ExtractedContent {
  url: string;
  title: string;
  keywords: string[];
  contentType: 'product' | 'article';
  existingContent: string;
  wordCount: number;
  metaDescription?: string;
  sourceMethod?: string;
  imageUrl?: string;
  imageUrls?: string[];
}

export interface GeneratedResult {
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
  metaDescription?: string;
  englishName?: string;
  shortDescriptionHtml?: string;
  mainKeywords?: string[];
  secondaryKeywords?: string[];
  seoAudit?: SeoAuditSummary;
  visionUsed?: boolean;
  analyzedImagesCount?: number;
}

export interface PluginFileItem {
  path: string;
  title: string;
  description: string;
  language: 'php' | 'txt';
  content: string;
}

export interface ApiLogItem {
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

export interface SyncConfigState {
  unifiedKey: string;
  siteUrl: string;
  connected: boolean;
  siteName: string;
  pluginVersion: string;
  lastHeartbeat: string | null;
  lastError: string | null;
  processedJobsCount: number;
}

export interface WpCategoryTerm {
  id: number;
  name: string;
  slug: string;
  taxonomy: 'product_cat' | 'category';
  count: number;
  url: string;
}

export interface WpCategoriesMap {
  product_cat: WpCategoryTerm[];
  category: WpCategoryTerm[];
}

export interface CategoryItem {
  id: number;
  title: string;
  url: string;
  status: string;
  contentType: 'product' | 'article';
  wordCount: number;
  thumb?: string;
  editUrl?: string;
}

export type ActiveTab = 'studio' | 'install' | 'code' | 'logs';

