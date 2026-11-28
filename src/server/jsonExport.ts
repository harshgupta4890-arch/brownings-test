import fs from 'fs';
import path from 'path';
import { DatabaseSchema } from './db/schema.ts';

const ROOT_DIR = process.cwd();
const DATA_COLLECTIONS_DIR = path.resolve(ROOT_DIR, 'data', 'collections');
const PROJECT_BUNDLE_FILE = path.resolve(ROOT_DIR, 'project-files.json');

export const EXPORTABLE_COLLECTION_KEYS = [
  'categories',
  'dietaryCategories',
  'products',
  'variants',
  'nutrition',
  'ingredients',
  'suppliers',
  'orders',
  'orderItems',
  'reviews',
  'customCakes',
  'coupons',
  'productIdeas',
  'competitors',
  'recipes',
  'recipeVersions',
  'batchCostings',
  'prototypes',
  'sensoryFeedback',
  'packagingConcepts',
  'customerSurveys',
  'newsletterSubscribers',
  'users',
] as const;

export type ExportableCollectionKey = (typeof EXPORTABLE_COLLECTION_KEYS)[number];

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.json',
  '.html',
  '.css',
  '.md',
  '.txt',
  '.example',
]);

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', '.aistudio', 'data']);
const IGNORED_FILES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.env.development',
  'bun.lock',
  'package-lock.json',
  'project-files.json',
]);

export function sanitizeCollectionData(db: DatabaseSchema, key: ExportableCollectionKey): unknown[] {
  if (key === 'users') {
    return db.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      rewardPoints: u.rewardPoints,
      loyaltyTier: u.loyaltyTier,
      referralCode: u.referralCode,
      createdAt: u.createdAt,
    }));
  }
  const value = db[key];
  return Array.isArray(value) ? value : [];
}

export function buildSanitizedDatabaseExport(db: DatabaseSchema): Record<string, unknown> {
  const collections: Record<string, unknown[]> = {};
  for (const key of EXPORTABLE_COLLECTION_KEYS) {
    collections[key] = sanitizeCollectionData(db, key);
  }
  return {
    exportedAt: new Date().toISOString(),
    application: 'Brownings Artisan Patisserie',
    collections,
  };
}

export function syncSplitJsonCollections(db: DatabaseSchema): {
  directory: string;
  files: { key: ExportableCollectionKey; fileName: string; count: number }[];
} {
  if (!fs.existsSync(DATA_COLLECTIONS_DIR)) {
    fs.mkdirSync(DATA_COLLECTIONS_DIR, { recursive: true });
  }

  const manifestFiles: { key: ExportableCollectionKey; fileName: string; count: number }[] = [];

  for (const key of EXPORTABLE_COLLECTION_KEYS) {
    const records = sanitizeCollectionData(db, key);
    const fileName = `${key}.json`;
    const targetPath = path.join(DATA_COLLECTIONS_DIR, fileName);
    const tmpPath = `${targetPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(records, null, 2), 'utf8');
    fs.renameSync(tmpPath, targetPath);
    manifestFiles.push({ key, fileName, count: records.length });
  }

  const manifestPath = path.join(DATA_COLLECTIONS_DIR, 'manifest.json');
  const tmpManifestPath = `${manifestPath}.tmp`;
  fs.writeFileSync(
    tmpManifestPath,
    JSON.stringify(
      {
        updatedAt: new Date().toISOString(),
        collections: manifestFiles,
      },
      null,
      2
    ),
    'utf8'
  );
  fs.renameSync(tmpManifestPath, manifestPath);

  return {
    directory: 'data/collections',
    files: manifestFiles,
  };
}

export interface BundledProjectFile {
  path: string;
  extension: string;
  sizeBytes: number;
  content: string;
}

export interface ProjectJsonBundle {
  generatedAt: string;
  application: string;
  fileCount: number;
  files: BundledProjectFile[];
}

function walkWorkspaceFiles(dirPath: string, collected: BundledProjectFile[]): void {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.env') && entry.name !== '.env.example') {
      continue;
    }

    const absPath = path.join(dirPath, entry.name);
    if (!absPath.startsWith(ROOT_DIR)) continue;

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      walkWorkspaceFiles(absPath, collected);
    } else if (entry.isFile()) {
      if (IGNORED_FILES.has(entry.name)) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!TEXT_EXTENSIONS.has(ext) && entry.name !== '.env.example') continue;

      const stat = fs.statSync(absPath);
      if (stat.size > 512 * 1024) continue;

      const relPath = path.relative(ROOT_DIR, absPath).split(path.sep).join('/');
      const content = fs.readFileSync(absPath, 'utf8');
      collected.push({
        path: relPath,
        extension: ext || 'text',
        sizeBytes: Buffer.byteLength(content, 'utf8'),
        content,
      });
    }
  }
}

export function generateProjectJsonBundle(writeToDisk = true): ProjectJsonBundle {
  const files: BundledProjectFile[] = [];
  walkWorkspaceFiles(ROOT_DIR, files);
  files.sort((a, b) => a.path.localeCompare(b.path));

  const bundle: ProjectJsonBundle = {
    generatedAt: new Date().toISOString(),
    application: 'Brownings Artisan Patisserie',
    fileCount: files.length,
    files,
  };

  if (writeToDisk) {
    const tmpFile = `${PROJECT_BUNDLE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(bundle, null, 2), 'utf8');
    fs.renameSync(tmpFile, PROJECT_BUNDLE_FILE);
  }

  return bundle;
}
