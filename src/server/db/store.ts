import fs from 'fs';
import path from 'path';
import { DatabaseSchema } from './schema.ts';
import { INITIAL_DB_SEED } from './seed.ts';
import { syncSplitJsonCollections } from '../jsonExport.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'brownings-db.json');
const COLLECTIONS_MANIFEST = path.join(DATA_DIR, 'collections', 'manifest.json');

let memoryDb: DatabaseSchema | null = null;

function cloneSeed(): DatabaseSchema {
  return JSON.parse(JSON.stringify(INITIAL_DB_SEED)) as DatabaseSchema;
}

function loadFromDisk(): DatabaseSchema {
  if (memoryDb) return memoryDb;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      const base = cloneSeed();
      const mergedProducts = [...(parsed.products || base.products)];
      for (const seedProd of base.products) {
        const existingIdx = mergedProducts.findIndex((p) => p.id === seedProd.id);
        if (existingIdx === -1) {
          mergedProducts.push(seedProd);
        } else if (!mergedProducts[existingIdx].dietaryTags && seedProd.dietaryTags) {
          mergedProducts[existingIdx] = {
            ...mergedProducts[existingIdx],
            dietaryTags: seedProd.dietaryTags,
          };
        }
      }

      const mergedVariants = [...(parsed.variants || base.variants)];
      for (const seedVar of base.variants) {
        if (!mergedVariants.some((v) => v.id === seedVar.id)) {
          mergedVariants.push(seedVar);
        }
      }

      const mergedNutrition = [...(parsed.nutrition || base.nutrition)];
      for (const seedNut of base.nutrition) {
        if (!mergedNutrition.some((n) => n.id === seedNut.id)) {
          mergedNutrition.push(seedNut);
        }
      }

      memoryDb = {
        ...base,
        ...parsed,
        dietaryCategories:
          parsed.dietaryCategories && parsed.dietaryCategories.length > 0
            ? parsed.dietaryCategories
            : base.dietaryCategories,
        products: mergedProducts,
        variants: mergedVariants,
        nutrition: mergedNutrition,
      };
      if (!fs.existsSync(COLLECTIONS_MANIFEST)) {
        syncSplitJsonCollections(memoryDb);
      }
      return memoryDb;
    }
  } catch (err) {
    console.error('Failed to read database file, initializing fresh store:', err);
  }

  memoryDb = cloneSeed();
  persistToDisk(memoryDb);
  return memoryDb;
}

function persistToDisk(db: DatabaseSchema): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
    syncSplitJsonCollections(db);
  } catch (err) {
    console.error('Failed to persist database state:', err);
  }
}

export function readDb(): DatabaseSchema {
  return loadFromDisk();
}

export function mutateDb<T>(mutator: (db: DatabaseSchema) => T): T {
  const db = loadFromDisk();
  const result = mutator(db);
  persistToDisk(db);
  return result;
}
