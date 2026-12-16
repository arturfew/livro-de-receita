# Frontend — Livro de Receitas (React + Vite)

Cliente web em React (JavaScript) que consome a API REST do projeto **Livro de Receitas**, implementado conforme [`docs/livro-de-receitas.md`](../docs/livro-de-receitas.md) e [`README.md`](../README.md).

## Como rodar localmente

```bash
cd frontend
cp .env.example .env
# Para testar com o backend local, ajuste no .env:
# VITE_API_URL=http://localhost:8000/api
npm install
npm run dev
```

Acesse `http://localhost:5173`.

## Build de produção

```bash
npm run build
npm run preview
```

## Deploy na Vercel

1. Importe o repositório na Vercel e configure **Root Directory** como `frontend`.
2. Adicione a variável de ambiente:
   - `VITE_API_URL=https://livrodereceita.duckdns.org/api`
3. O arquivo `vercel.json` já redireciona todas as rotas do React Router para `/index.html`.
4. No servidor backend (`.env`), inclua a URL gerada pela Vercel em `CORS_ALLOWED_ORIGINS`.
