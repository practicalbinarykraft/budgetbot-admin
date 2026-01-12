# Настройка Git для админ-проекта

## 1. Создайте новый репозиторий на GitHub

1. Перейдите на https://github.com/new
2. Название: `BudgetBot-Admin`
3. Описание: "Admin panel for BudgetBot - separate server"
4. Выберите Private или Public
5. НЕ добавляйте README, .gitignore, лицензию (они уже есть)
6. Нажмите "Create repository"

## 2. Инициализируйте git в админ-проекте

```bash
cd ~/Downloads/BudgetBot-Admin

# Инициализация git
git init

# Добавление всех файлов
git add .

# Первый коммит
git commit -m "Initial commit: Admin panel separated from main project"

# Добавление remote (замените YOUR_USERNAME на ваш GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/BudgetBot-Admin.git

# Или если используете SSH:
# git remote add origin git@github.com:YOUR_USERNAME/BudgetBot-Admin.git

# Отправка в репозиторий
git branch -M main
git push -u origin main
```

## 3. Проверка

После этого ваш админ-проект будет в отдельном репозитории на GitHub!

## Примечания

- Основной проект (BudgetBot-Improved) остается в своем репозитории
- Админ-проект (BudgetBot-Admin) теперь в отдельном репозитории
- Оба проекта независимы друг от друга
