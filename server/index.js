import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import calculationsRouter from './routes/calculations.js';
import uploadRouter from './routes/upload.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Trust reverse proxy if specified in env
if (process.env.TRUST_PROXY === '1') {
    app.set('trust proxy', 1);
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// API Routes
app.use('/api/calculations', calculationsRouter);
app.use('/api/upload', uploadRouter);

// Serve static frontend (production)
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

// SPA fallback — serve index.html for any non-API route
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
        const indexPath = path.join(distPath, 'index.html');
        if (fs.existsSync(indexPath)) {
            res.sendFile(indexPath);
        } else {
            res.status(404).send('Frontend not built yet. During development, please run "npm run dev" and visit http://localhost:5173 instead of accessing the server port directly. To test production, run "npm run build" first.');
        }
    }
});

app.listen(PORT, () => {
    console.log(`✓ Material Calculator Pro server running on port ${PORT}`);
    console.log(`  → http://localhost:${PORT}`);
});

export default app;
