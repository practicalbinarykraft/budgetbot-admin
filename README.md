# BudgetBot Admin Panel

Отдельный сервер для админ-панели BudgetBot.

## 🎯 Описание

Этот проект содержит админ-панель, которая работает на отдельном сервере (порт 3001), независимо от основного приложения BudgetBot-Improved.

## 🚀 Быстрый старт

### 1. Установка зависимостей

```bash
npm install
```

### 2. Настройка переменных окружения

Скопируйте `.env.example` в `.env` и заполните:

```bash
cp .env.example .env
```

Обязательные переменные:
- `DATABASE_URL` - URL базы данных (та же БД, что и в основном проекте)
- `SESSION_SECRET` - секрет для сессий (минимум 32 символа)
- `PORT` - порт сервера (по умолчанию 3001)
- `ADMIN_FRONTEND_URL` - URL фронтенда (для CORS)
- `VITE_ADMIN_API_URL` - URL API для фронтенда

### 3. Запуск

**Backend (сервер):**
```bash
npm run dev
```

**Frontend (клиент):**
```bash
npm run dev:client
```

Сервер будет доступен на `http://localhost:3001`
Фронтенд будет доступен на `http://localhost:5174`

## 📁 Структура проекта

```
BudgetBot-Admin/
├── client/              # React фронтенд
│   └── src/
│       ├── components/  # Компоненты админ-панели
│       ├── pages/       # Страницы
│       └── lib/         # Утилиты и API клиент
├── server/              # Express backend
│   ├── routes/          # API роуты
│   ├── services/        # Бизнес-логика
│   └── middleware/      # Middleware
└── shared/              # Общие типы (ссылка на основной проект)
```

## 🔐 API Endpoints

Все эндпоинты без префикса `/api/admin` (в отличие от основного проекта):

- `POST /api/auth/login` - вход админа
- `POST /api/auth/logout` - выход
- `GET /api/auth/me` - текущий админ
- `GET /api/users` - список пользователей
- `GET /api/users/:id` - детали пользователя
- `GET /api/metrics/hero` - основные метрики
- `GET /api/analytics/funnel` - воронка конверсии
- И т.д.

## 🛠️ Разработка

### Сборка

```bash
# Сборка всего проекта
npm run build

# Только фронтенд
npm run build:client

# Только бэкенд
npm run build
```

### Тестирование

```bash
npm test
```

## 📝 Примечания

- Админ-панель использует **ту же базу данных**, что и основное приложение
- Сессии админов хранятся в таблице `session` (поле `adminId`)
- CORS настроен только для `ADMIN_FRONTEND_URL`
- В продакшене используйте HTTPS и установите `SECURE_COOKIES=true`

## 🔗 Связанные проекты

- [BudgetBot-Improved](../BudgetBot-Improved) - основное приложение
