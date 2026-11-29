# ЛИТЕРА / 57

Карманная типографская матрица. 36 оригинальных монохромных знаков латиницы и цифр, редактирование 5×7, зеркало/сдвиг/очистка/восстановление, история 100 изменений. Текст до 48 знаков из A–Z, 0–9 и пробелов. Все изменения сразу отражаются в набранной строке. Проект хранится локально; импорт заменяет текущий проект, рекомендуется предварительно сохранить JSON.

Экспорт: BDF 2.1, 37 знаков включая пробел, шаг 6 пикселей; SVG набранной строки; редактируемый JSON. BDF — растровый формат, не TTF/OTF; подходит для инструментов, поддерживающих BDF.

Тесты: node --test apps/litera-matrix/core.test.mjs; Universal QA regression, visual, journey. Оригинальные матрицы и иконка, без внешнего кода, сетевых зависимостей и звука. Визуальные референсы исследованы по описаниям источников, не скопированы. CI и приёмка проверяются отдельно.

First hosted portrait review (run 46252830213, artifact 15306722951): glyph edits were visible in the specimen; switching glyphs was unnecessarily scroll-heavy. Compact glyph picker and shorter mobile specimen added for requalification.

Independent native compatibility: original core blob 6b020a3 was reconstructed and used to export a BDF; bdftopcf conversion succeeded but FreeType returned the default glyph for unlabelled Unicode encodings. Added explicit CHARSET_REGISTRY/CHARSET_ENCODING and FAMILY_NAME; native PCF conversion and bitmap comparison then matched 36/36 glyphs. CI tests require these properties. Added actual service worker offline journey.

Production: after merge, launch Universal QA deep suite production. It checks the Cloudflare public app, release fingerprint, launcher registry and normalized source, then runs live Chromium and WebKit editing/export/offline journeys. Do not count a passing PR smoke as publication.
