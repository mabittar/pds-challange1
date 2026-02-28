import express from 'express';
import cors from 'cors';
import vectorsRouter from './routes/vectors.js';

const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/vectors', vectorsRouter);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
    console.log(`   Vector API rodando em http://localhost:${PORT}`);
    console.log(`   POST /api/vectors/products   — persistir vetores de produtos`);
    console.log(`   POST /api/vectors/clients    — persistir vetor de um cliente`);
    console.log(`   GET  /api/vectors/clients/nearest — KNN search`);
});
