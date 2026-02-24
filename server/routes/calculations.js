import { Router } from 'express';
import pool from '../db.js';

const router = Router();

// GET /api/calculations — List all calculations (most recent first)
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM calculations ORDER BY created_at DESC LIMIT 100'
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching calculations:', err.message);
        res.status(500).json({ error: 'Failed to fetch calculations' });
    }
});

// GET /api/calculations/:id — Get single calculation
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            'SELECT * FROM calculations WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Calculation not found' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error fetching calculation:', err.message);
        res.status(500).json({ error: 'Failed to fetch calculation' });
    }
});

// POST /api/calculations — Create new calculation
router.post('/', async (req, res) => {
    try {
        const {
            customer,
            model,
            qty,
            remark,
            calc_date,
            rev,
            loss_percent,
            materials,
            parts,
            additional_items,
            part_image_url,
            result_summary
        } = req.body;

        const result = await pool.query(
            `INSERT INTO calculations 
        (customer, model, qty, remark, calc_date, rev, loss_percent, materials, parts, additional_items, part_image_url, result_summary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
            [
                customer,
                model,
                qty || 0,
                remark,
                calc_date || new Date().toISOString().split('T')[0],
                rev || '0',
                loss_percent || 3,
                JSON.stringify(materials || []),
                JSON.stringify(parts || []),
                JSON.stringify(additional_items || []),
                part_image_url,
                JSON.stringify(result_summary || {})
            ]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Error creating calculation:', err.message);
        res.status(500).json({ error: 'Failed to save calculation' });
    }
});

// PUT /api/calculations/:id — Update calculation
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const {
            customer,
            model,
            qty,
            remark,
            calc_date,
            rev,
            loss_percent,
            materials,
            parts,
            additional_items,
            part_image_url,
            result_summary
        } = req.body;

        const result = await pool.query(
            `UPDATE calculations SET
        customer = $1, model = $2, qty = $3, remark = $4,
        calc_date = $5, rev = $6, loss_percent = $7,
        materials = $8, parts = $9, additional_items = $10,
        part_image_url = $11, result_summary = $12
       WHERE id = $13
       RETURNING *`,
            [
                customer,
                model,
                qty,
                remark,
                calc_date,
                rev,
                loss_percent,
                JSON.stringify(materials || []),
                JSON.stringify(parts || []),
                JSON.stringify(additional_items || []),
                part_image_url,
                JSON.stringify(result_summary || {}),
                id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Calculation not found' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error updating calculation:', err.message);
        res.status(500).json({ error: 'Failed to update calculation' });
    }
});

// DELETE /api/calculations/:id — Delete calculation
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            'DELETE FROM calculations WHERE id = $1 RETURNING id',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Calculation not found' });
        }

        res.json({ message: 'Deleted successfully', id: result.rows[0].id });
    } catch (err) {
        console.error('Error deleting calculation:', err.message);
        res.status(500).json({ error: 'Failed to delete calculation' });
    }
});

export default router;
