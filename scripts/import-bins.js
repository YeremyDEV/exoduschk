import fs from 'fs';
import readline from 'readline';
import { createClient } from '@supabase/supabase-js';
import path from 'path';

// Usage: node scripts/import-bins.js <SUPABASE_URL> <SUPABASE_SERVICE_ROLE_KEY>

const SUPABASE_URL = process.argv[2];
const SUPABASE_KEY = process.argv[3];

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Usage: node import-bins.js <SUPABASE_URL> <SUPABASE_SERVICE_ROLE_KEY>');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false }
});

const CSV_PATH = path.join(process.cwd(), 'cHECKER', 'assets', 'bin_database.csv');

async function processFile() {
  console.log(`Starting import from ${CSV_PATH}...`);
  
  const fileStream = fs.createReadStream(CSV_PATH);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let isFirstLine = true;
  let batch = [];
  const BATCH_SIZE = 1000;
  let totalInserted = 0;

  for await (const line of rl) {
    if (isFirstLine) {
      isFirstLine = false;
      continue; // Skip header
    }

    // CSV format: BIN,Brand,Type,Category,Issuer,IssuerPhone,IssuerUrl,isoCode2,isoCode3,CountryName
    // We need to handle quotes. A simple split by comma won't work perfectly if there are commas inside quotes.
    // Regex for CSV split handling quotes:
    const regex = /(?:^|,)(?:"([^"]*)"|([^,]*))/g;
    let matches = [];
    let match;
    while (match = regex.exec(line)) {
      matches.push(match[1] !== undefined ? match[1] : match[2]);
    }
    
    // Some lines might be empty
    if (matches.length < 10) continue;

    const binRow = {
      bin: matches[0],
      brand: matches[1] || null,
      type: matches[2] || null,
      category: matches[3] || null,
      issuer: matches[4] || null,
      issuer_phone: matches[5] || null,
      issuer_url: matches[6] || null,
      iso_code2: matches[7] || null,
      iso_code3: matches[8] || null,
      country_name: matches[9] || null,
    };

    batch.push(binRow);

    if (batch.length >= BATCH_SIZE) {
      await insertBatch(batch);
      totalInserted += batch.length;
      console.log(`Inserted ${totalInserted} rows...`);
      batch = [];
    }
  }

  if (batch.length > 0) {
    await insertBatch(batch);
    totalInserted += batch.length;
    console.log(`Inserted ${totalInserted} rows...`);
  }

  console.log('Import completed successfully!');
}

async function insertBatch(batch) {
  const { error } = await supabase.from('bins').upsert(batch, { onConflict: 'bin' });
  if (error) {
    console.error('Error inserting batch:', error.message);
  }
}

processFile().catch(console.error);
