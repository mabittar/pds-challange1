import express from 'express';
import { pool } from '../db.js';

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────────────
// Utilitário: zero-padding de vetores para 64 dimensões
// Necessário porque o pgvector exige que todos os vetores tenham a mesma
// dimensão que foi definida na criação da tabela (64).
// ─────────────────────────────────────────────────────────────────────────────
function pad64(vector) {
    const padded = new Array(64).fill(0);
    vector.forEach((v, i) => { padded[i] = v; });
    return padded;
}

function formatVector(arr) {
    return `[${arr.join(',')}]`;
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/vectors/products
// Recebe um array de objetos { name, meta, vector[] } e faz upsert em lote.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/products', async (req, res) => {
    const products = req.body; // Array de { name, meta, vector }

    if (!Array.isArray(products) || products.length === 0) {
        return res.status(400).json({ error: 'Body deve ser um array de produtos.' });
    }

    try {
        const client = await pool.connect();
        let inserted = 0;

        for (const { name, meta, vector } of products) {
            const paddedVector = formatVector(pad64(vector));
            await client.query(
                `INSERT INTO product_vectors (name, meta, vector)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (name) DO UPDATE
                 SET meta = EXCLUDED.meta, vector = EXCLUDED.vector`,
                [name, JSON.stringify(meta), paddedVector]
            );
            inserted++;
        }

        client.release();
        console.log(`[products] ${inserted} vetores persistidos.`);
        res.json({ inserted });
    } catch (err) {
        console.error('[products] Erro:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/vectors/clients
// Recebe { id, meta, vector[] } e faz upsert do vetor de um cliente.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/clients', async (req, res) => {
    const { id, meta, vector } = req.body;

    if (!id || !vector) {
        return res.status(400).json({ error: 'id e vector são obrigatórios.' });
    }

    try {
        const paddedVector = formatVector(pad64(vector));
        await pool.query(
            `INSERT INTO client_vectors (id, meta, vector)
             VALUES ($1, $2, $3)
             ON CONFLICT (id) DO UPDATE
             SET meta = EXCLUDED.meta, vector = EXCLUDED.vector`,
            [String(id), JSON.stringify(meta), paddedVector]
        );
        console.log(`[clients] Vetor do cliente ${id} persistido.`);
        res.json({ ok: true });
    } catch (err) {
        console.error('[clients] Erro:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/vectors/clients/nearest?vector=[...]&limit=100
// Busca os K clientes mais próximos usando distância L2 (operador <->).
// O índice HNSW criado no migrate.js torna essa operação muito eficiente.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/clients/nearest', async (req, res) => {
    const { vector, limit = 100 } = req.query;

    if (!vector) {
        return res.status(400).json({ error: 'Parâmetro vector é obrigatório.' });
    }

    try {
        const parsedVector = JSON.parse(vector);
        const paddedVector = formatVector(pad64(parsedVector));
        const k = parseInt(limit, 10);

        // Operador <-> = distância Euclidiana (L2)
        // O pgvector usa o índice HNSW automaticamente aqui
        const result = await pool.query(
            `SELECT id, meta, vector, (vector <-> $1::vector) AS distance
             FROM client_vectors
             ORDER BY vector <-> $1::vector
             LIMIT $2`,
            [paddedVector, k]
        );

        const neighbors = result.rows.map(row => ({
            id: row.id,
            meta: row.meta,
            distance: parseFloat(row.distance),
        }));

        console.log(`[nearest] ${neighbors.length} vizinhos encontrados (limit=${k}).`);
        res.json({ neighbors });
    } catch (err) {
        console.error('[nearest] Erro:', err.message);
        res.status(500).json({ error: err.message });
    }
});

export default router;
