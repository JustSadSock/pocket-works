# ШЛЮЗ — Встречный курс

Шесть конечных логистических задач. Суда идут только в своём направлении, переходят в соседнюю незанятую зону только при равной воде. Наполнение расходует единицу запаса, спуск бесплатен. Модель дискретная: постоянные уровни бьефов, условные единицы воды, не инженерный расчёт. BFS подсказка вычисляет кратчайший путь в текущем бюджете, отмена восстанавливает точное состояние. Ход и рекорды сохраняются локально; новый контракт начинает новую задачу.

Сравнение: Trafficity — курьерская дуэль на карте; Flotiliya — бой; Pelagos — управление 3D судном; Echolot — разведка. Здесь система встречных очередей и вертикальных уровней. Геометрия и код оригинальны. Источники принципов шлюзования — Canal & River Trust и American Canal Society, ссылки в Art Bible; внешние изображения не используются.

Тесты: node --test apps/shlyuz-flight/core.test.mjs; Universal QA regression, visual, journey. Native origin outage checks a real stopped HTTP server; public production suite checks the registry, deployed source and two browser journeys. Visual review and production status must be confirmed independently.
