import pool from '../db.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
    try {
        const schemaPath = path.join(__dirname, '..', 'schema.sql');
        const sql = fs.readFileSync(schemaPath, 'utf-8');

        await pool.query(sql);
        console.log('✓ Database schema initialized successfully');

        // Check if table exists
        const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'calculations'
      ORDER BY ordinal_position
    `);

        console.log('✓ Table "calculations" columns:');
        result.rows.forEach(row => {
            console.log(`  - ${row.column_name} (${row.data_type})`);
        });

        process.exit(0);
    } catch (err) {
        console.error('✗ Database initialization failed:', err.message);
        process.exit(1);
    }
}

initDatabase();
