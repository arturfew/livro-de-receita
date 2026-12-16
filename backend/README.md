# Backend — API Livro de Receitas

API REST desenvolvida com Django + Django REST Framework seguindo a especificação em [`docs/livro-de-receitas.md`](../docs/livro-de-receitas.md) e [`README.md`](../README.md).

## Como rodar localmente

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py popular_dados
python manage.py runserver
```

- **API:** `http://localhost:8000/api/`
- **Documentação Swagger:** `http://localhost:8000/api/docs/`
- **Schema OpenAPI:** `http://localhost:8000/api/schema/`
- **Admin Django:** `http://localhost:8000/admin/`

## Logins de teste (`popular_dados`)

| Perfil | E-mail (`username`) | Senha |
|--------|---------------------|-------|
| Administrador | `admin@receitas.com` | `Admin@2026` |
| Cozinheiro 1 | `ana@receitas.com` | `Cozinha@2026` |
| Cozinheiro 2 | `bruno@receitas.com` | `Cozinha@2026` |
| Cozinheiro 3 | `carla@receitas.com` | `Cozinha@2026` |

## Testes

```bash
python manage.py test
```
