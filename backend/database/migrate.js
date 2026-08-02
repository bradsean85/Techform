const fs = require('fs');
const path = require('path');
const database = require('../config/database');

// Columns added after the initial schema shipped. SQLite has no
// "ADD COLUMN IF NOT EXISTS", so each one is checked before being applied.
const INCREMENTAL_COLUMNS = [
  { table: 'products', column: 'merchant_id', definition: 'INTEGER' }
];

async function applyIncrementalColumns() {
  for (const { table, column, definition } of INCREMENTAL_COLUMNS) {
    const columns = await database.all(`PRAGMA table_info(${table})`);
    if (columns.some(c => c.name === column)) {
      continue;
    }
    await database.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`✓ Added column ${table}.${column}`);
  }
}

async function runMigrations() {
  try {
    console.log('Starting database migration...');
    
    // Connect to database
    await database.connect();
    
    // Read and execute schema
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Split schema into individual statements
    const statements = schema
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0);
    
    console.log(`Executing ${statements.length} migration statements...`);
    
    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      try {
        await database.run(statement);
        console.log(`✓ Statement ${i + 1}/${statements.length} executed successfully`);
      } catch (error) {
        console.error(`✗ Statement ${i + 1}/${statements.length} failed:`, error.message);
        throw error;
      }
    }
    
    // Apply column additions that post-date the base schema
    await applyIncrementalColumns();

    // Verify tables were created
    const tables = await database.all(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `);
    
    console.log('Created tables:', tables.map(t => t.name).join(', '));
    console.log('Database migration completed successfully!');
    
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await database.close();
  }
}

// Run migrations if this file is executed directly
if (require.main === module) {
  runMigrations();
}

module.exports = { runMigrations, applyIncrementalColumns };