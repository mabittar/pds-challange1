# 🛍️ Sistema de Recomendação para E-commerce

Aplicação web de exemplo didático que demonstra um sistema de recomendação de produtos usando **TensorFlow.js** no browser, com persistência de vetores em **PostgreSQL + pgvector** e busca por vizinhos mais próximos (KNN) antes da predição.

![Demo](./demo.png)

---

## 🧠 Como funciona

```
Browser (Web Worker)              Backend (Express)           pgvector (Docker)
        │                                │                           │
  Treina modelo TF.js                    │                           │
        │                                │                           │
        │── POST /api/vectors/products ─>│── INSERT product_vectors ─>│
        │── POST /api/vectors/clients  ─>│── INSERT client_vectors  ─>│
        │                                │                           │
  Usuário pede recomendação              │                           │
        │                                │                           │
        │── GET /api/vectors/nearest ───>│── SELECT ... ORDER BY <-> >│
        │<── top 100 vizinhos ───────────│<── 100 clientes similares ─│
        │                                │                           │
  _model.predict() com os produtos       │                           │
        │                                │                           │
   Exibe recomendações na UI             │                           │
```

1. **Treino** — A rede neural é treinada no browser com TensorFlow.js usando dados de usuários e produtos (codificados como vetores numéricos).
2. **Persistência** — Após o treino, os vetores de produtos e clientes são enviados ao backend e armazenados no pgvector.
3. **KNN** — Na hora de recomendar, o vetor do cliente atual é usado para buscar os **100 clientes mais próximos** no banco via distância L2 (índice HNSW).
4. **Predição** — O modelo TensorFlow.js roda `predict()` nos produtos do catálogo e retorna os mais relevantes para o usuário.

---

## 🗂️ Estrutura do Projeto

```
challenge1/
├── index.html                  # Interface principal
├── style.css                   # Estilos
├── data/
│   ├── products.json           # Catálogo de produtos
│   └── users.json              # Usuários de exemplo
├── src/
│   ├── index.js                # Bootstrap da aplicação
│   ├── controller/             # Controladores (MVC)
│   ├── service/                # Serviços de dados (sessionStorage)
│   ├── view/                   # Gerenciamento de DOM
│   ├── events/                 # Barramento de eventos
│   └── workers/
│       └── modelTrainingWorker.js  # Web Worker: treino + KNN + predição
└── server/                     # Backend Node.js/Express
    ├── index.js                # Entry point (porta 3002)
    ├── db.js                   # Pool de conexão com pgvector
    ├── migrate.js              # Migração: tabelas + índices HNSW
    └── routes/
        └── vectors.js          # Rotas REST para vetores
```

---

## 🐳 Pré-requisito: pgvector (Docker)

O banco já deve estar rodando:

```bash
# Verificar se o container está ativo
docker ps --filter name=pgvector
```

Caso precise subir manualmente:

```bash
docker run -d \
  --name pgvector-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=mysecretpassword \
  -e POSTGRES_DB=vectordb \
  -p 5432:5432 \
  pgvector/pgvector:pg17
```

---

## ⚙️ Instalação e Execução

### 1. Instalar dependências

```bash
# Raiz do projeto (frontend)
pnpm install

# Backend
cd server && pnpm install
```

### 2. Migrar o banco (executar uma única vez)

```bash
cd server
node migrate.js
```

Esperado:
```
✅ Extensão vector habilitada.
✅ Tabela product_vectors criada.
✅ Tabela client_vectors criada.
✅ Índice HNSW criado em client_vectors.
✅ Índice HNSW criado em product_vectors.
🎉 Migração concluída com sucesso!
```

### 3. Subir o servidor backend

```bash
cd server
node index.js
# 🚀 Vector API rodando em http://localhost:3002
```

### 4. Subir o frontend

```bash
# Na raiz do projeto
pnpm start
# http://localhost:3000
```

---

## 🔌 API REST (Backend)

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/health` | Status do servidor |
| `POST` | `/api/vectors/products` | Persiste vetores de produtos (batch) |
| `POST` | `/api/vectors/clients` | Upsert do vetor de um cliente |
| `GET` | `/api/vectors/clients/nearest` | KNN: top-K clientes mais próximos |

### Exemplo — Busca KNN

```bash
curl "http://localhost:3002/api/vectors/clients/nearest?vector=[0.1,0.2,0.3]&limit=10"
# → {"neighbors":[{"id":"1","meta":{...},"distance":0.04},...]}
```

---

## 🏗️ Tecnologias

| Camada | Tecnologia |
|--------|-----------|
| Frontend | HTML, CSS, JavaScript (ES Modules) |
| Machine Learning | TensorFlow.js 4.22 (Web Worker) |
| Backend | Node.js + Express |
| Banco de dados | PostgreSQL 17 + pgvector |
| Busca vetorial | HNSW index (distância L2) |
| Dev server | browser-sync |

---

## 📖 Conceitos aplicados

- **One-hot encoding** para categorias e cores de produtos
- **Normalização** de preço e idade (min-max)
- **Pesos por feature** (`category: 0.4`, `color: 0.3`, `price: 0.2`, `age: 0.1`)
- **Rede neural** com camadas `128 → 64 → 32 → 1 (sigmoid)`
- **Binary cross-entropy loss** e otimizador Adam
- **Zero-padding** dos vetores para 64 dimensões (compatibilidade com o schema fixo do pgvector)
- **HNSW** (Hierarchical Navigable Small World) — índice para busca aproximada de vizinhos mais próximos em alta dimensão
