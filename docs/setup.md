# Подключение Google Classroom

Для локального запуска нужны Docker с Compose и OAuth-клиент Google. Приложение и PostgreSQL запускаются в отдельных контейнерах. Порт базы данных остаётся внутри сети Compose.

## 1. Настроить проект Google

1. Создайте проект в [Google Cloud](https://console.cloud.google.com/) и включите [Google Classroom API](https://console.cloud.google.com/apis/library/classroom.googleapis.com).
2. В Google Auth Platform заполните Branding и Audience. Для тестового приложения с внешними пользователями выберите External и добавьте свой учебный адрес в Test users.
3. В Data Access добавьте разрешения из таблицы.
4. В Clients создайте клиент типа **Web application**. В Authorized redirect URIs укажите `http://localhost:8787/auth/callback`. Важны схема, порт и отсутствие слеша в конце.

| Разрешение | Что получает приложение |
| --- | --- |
| `openid`, `profile` | Идентификатор аккаунта и имя для профиля |
| `https://www.googleapis.com/auth/classroom.courses.readonly` | Активные курсы студента |
| `https://www.googleapis.com/auth/classroom.coursework.me.readonly` | Задания, материалы и собственные ответы |
| `https://www.googleapis.com/auth/classroom.rosters.readonly` | Имена преподавателей |

## 2. Запустить сервер

Скопируйте [шаблон](../.env.example) в `.env` в корне проекта. Заполните его локально. Файл исключён из Git и контекста сборки Docker.

| Переменная | Значение |
| --- | --- |
| `APP_URL` | `http://localhost:8787` |
| `GOOGLE_CLIENT_ID` | Client ID веб-клиента из шага 1 |
| `GOOGLE_CLIENT_SECRET` | Client secret того же клиента |
| `DB_PASSWORD` | Отдельный случайный пароль для новой БД. Используйте минимум 32 латинские буквы и цифры, поскольку пароль подставляется в строку подключения |

Если запущено локальное демо, сначала остановите его. В каталоге проекта выполните

```sh
docker compose up -d --build
docker compose ps
```

Откройте [localhost:8787](http://localhost:8787), нажмите «Войти через Google» и выберите аккаунт студента. До входа на странице показаны примеры. Демо и данные аккаунта хранятся отдельно.

Остановка через `docker compose down` сохраняет том `pgdata`. После перезапуска потребуется войти снова. Изменение пароля в `.env` не меняет пароль уже созданной базы.

## Если что-то пошло не так

| Симптом | Что проверить |
| --- | --- |
| Видно только «Демо» | Убедитесь, что порт 8787 не занят процессом локальной версии. В `docker compose ps` у сервиса app должно быть `127.0.0.1:8787->8787/tcp`. Освободите порт и выполните `docker compose restart app`. |
| `redirect_uri_mismatch` | Сравните адрес возврата в Google и значение `APP_URL` с добавленным путём `/auth/callback`. |
| `access_denied` | Проверьте тестовых пользователей и разрешения приложений в учебной организации. |
| Не видно имени преподавателя | Доступ к списку преподавателей может быть ограничен. Остальные данные курса продолжат загружаться. |

## Развёртывание

Для доступа с нескольких устройств используйте HTTPS с обратным прокси. Укажите публичный адрес сайта в `APP_URL`, а полный путь `/auth/callback` на том же домене добавьте в Google. Отключите буферизацию для `/api/classroom`, чтобы карточки появлялись по мере загрузки. Сессии живут в памяти одного экземпляра сервера. Для нескольких реплик потребуется общий механизм хранения сессий или привязка клиента к экземпляру.

[Инструкция Google по OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Ограничения сдачи работ через API](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn) · [Вернуться к проекту](../README.md)
