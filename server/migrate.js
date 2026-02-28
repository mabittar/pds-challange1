import { pool } from './db.js';

// Este script cria a extensão pgvector, as tabelas e o índice HNSW.
// Deve ser executado uma única vez antes de iniciar o servidor.
// Uso: node migrate.js

async function migrate() {
    const client = await pool.connect();
    try {
        console.log('   Conectado ao banco. Iniciando migração...');

        // 1. Habilitar a extensão pgvector
        await client.query('CREATE EXTENSION IF NOT EXISTS vector;');
        console.log('   Extensão vector habilitada.');

        // 2. Tabela de vetores de produtos
        //    As dimensões do vetor são: price + age + numCategories + numColors
        //    Para o dataset atual (4 categorias, 6 cores): 2 + 4 + 6 = 12 dimensões
        //    Usamos vector(64) com zero-padding para flexibilidade
        await client.query(`
            CREATE TABLE IF NOT EXISTS product_vectors (
                id     SERIAL PRIMARY KEY,
                name   TEXT NOT NULL UNIQUE,
                meta   JSONB,
                vector vector(64)
            );
        `);
        console.log('   Tabela product_vectors criada.');

        // 3. Tabela de vetores de clientes
        await client.query(`
            CREATE TABLE IF NOT EXISTS client_vectors (
                id     TEXT PRIMARY KEY,
                meta   JSONB,
                vector vector(64)
            );
        `);
        console.log('   Tabela client_vectors criada.');

        // 4. Índice HNSW na coluna vector de clientes (distância L2)
        //    Permite buscas KNN muito eficientes em grandes volumes
        await client.query(`
            CREATE INDEX IF NOT EXISTS client_vectors_hnsw_idx
            ON client_vectors USING hnsw (vector vector_l2_ops);
        `);
        console.log('   Índice HNSW criado em client_vectors.');

        // 5. Índice HNSW na tabela de produtos também
        await client.query(`
            CREATE INDEX IF NOT EXISTS product_vectors_hnsw_idx
            ON product_vectors USING hnsw (vector vector_l2_ops);
        `);
        console.log('   Índice HNSW criado em product_vectors.');

        console.log('\n   Migração concluída com sucesso!');
    } catch (err) {
        console.error('   Erro durante a migração:', err.message);
        throw err;
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
