# Banners of War — архив визуальных исходников (9 декабря 2026)

Архив для редактирования и восстановления, **не интеграция в игру**. Папки здесь не являются runtime assets и не заменяют уже опубликованную сборку.

## Канон: обычное выбывание пешего бойца

- [Редактируемые исходники](foot/spearman-combined-exit.zip) и [исходное видео](foot/spearman-exit-reference.mp4).
- Последовательность: боец оседает на колено, щит выпадает из руки, боец затухает, на земле остаётся неровный красный след. Полноразмерной лежащей модели нет.
- [Три обновлённых приземления](foot/spearman-exit-variants3.zip) и [отдельная библиотека десяти приземлений](foot/spearman-exit-variants10.zip) меняют щит/след, а не основной жест. Новая проба «обычное выбывание спешившегося всадника» от 9 декабря не была принята и не входит в канон.

## Как брать исходники

`canonical` — исходная версия, на которую опираемся; `approved` — принятая часть; `approved_partial` — принят только указанный модуль, не весь архив; `bundle` — оригинальный пакет с несколькими вариантами, выбирайте именованный вариант; `mixed` — зависимости/материалы для сверки, не заменяют принятые файлы. Для свиты используйте актуальную защиту сбоку и спереди; для пешего лучника — компактный поясной колчан, для арбалетчика — укладку сверху и отдельный банк движений. Публикацию или перенос в движок проверять отдельно.

Проверка исходников: `sha256sum -c SHA256SUMS`. Пофайловый [индекс](INDEX.json) указывает оригинальные имена и контрольные суммы. Если понадобятся изменения, разбирайте соответствующий пакет, не экспортируйте ассеты из видео.

## Реестр

| Материал | Статус | Что в нём брать |
| --- | --- | --- |
| [foot/archer-foot-canon.zip](foot/archer-foot-canon.zip) | canonical | Компактный поясной колчан, банк пешего лучника |
| [foot/crossbow-load.zip](foot/crossbow-load.zip) | canonical | Финальная укладка болта сверху |
| [foot/crossbow-movement.zip](foot/crossbow-movement.zip) | approved | 18 движений |
| [foot/formation-allied.zip](foot/formation-allied.zip) | approved_partial | Только проход через союзников утверждён, не боевой движок |
| [foot/militia-twohand.zip](foot/militia-twohand.zip) | approved | Двуручный мах и одежда |
| [foot/reference/infantry-core.zip](foot/reference/infantry-core.zip) | mixed | Первичный банк мечника, пикинёра, лучника; заменённые клипы брать из точечных правок |
| [foot/reference/infantry-first-source.zip](foot/reference/infantry-first-source.zip) | mixed | Первый исходный контрольный пакет раздельных моделей; не использовать вместо позднейших версий |
| [foot/reference/infantry-six-scale.zip](foot/reference/infantry-six-scale.zip) | mixed | Сцена шести полков, только для сверки масштаба и зависимостей |
| [foot/reference/militia-base.zip](foot/reference/militia-base.zip) | mixed | Базовый банк; обновлённые топор и бег отдельно |
| [foot/reference/spearman-basic14.zip](foot/reference/spearman-basic14.zip) | mixed | База 14, последующие принятые модули имеют приоритет |
| [foot/reference/spearman-carry-states.zip](foot/reference/spearman-carry-states.zip) | mixed | История переходов и исходники для повторной сверки; не весь набор принят |
| [foot/reference/sword-pike-archer-field.zip](foot/reference/sword-pike-archer-field.zip) | mixed | Точные полевые модули, в том числе опорный цикл двуручного шага пикинёра |
| [foot/run-fixes.zip](foot/run-fixes.zip) | approved | Бег ополчения и арбалетчика |
| [foot/spearman-combined-exit.zip](foot/spearman-combined-exit.zip) | canonical | КОЛЕНО → падает щит → боец исчезает → остаётся кровь. Не заменять новыми конными пробами. |
| [foot/spearman-exit-reference.mp4](foot/spearman-exit-reference.mp4) | canonical | Оригинальное видео обычного пешего выбывания |
| [foot/spearman-exit-variants10.zip](foot/spearman-exit-variants10.zip) | bundle | 10 приземлений, отдельные варианты щита; не замена основы колена |
| [foot/spearman-exit-variants3.zip](foot/spearman-exit-variants3.zip) | approved | Та же основа, меньший щит и более крупный след |
| [foot/spearman-fast-shield.zip](foot/spearman-fast-shield.zip) | approved_partial | Подтверждён быстрый щит; старое падение в этой пачке не канон |
| [foot/spearman-impact.zip](foot/spearman-impact.zip) | approved | Варианты силы попадания, предварительно |
| [foot/spearman-pivots.zip](foot/spearman-pivots.zip) | approved | Последний показ поворота |
| [foot/spearman-recovery.zip](foot/spearman-recovery.zip) | approved | Восстановление равновесия |
| [foot/spearman-run.zip](foot/spearman-run.zip) | approved | Разгон, бег, торможение |
| [foot/spearman-three-outcomes.zip](foot/spearman-three-outcomes.zip) | approved | Удар, щит, уклонение |
| [foot/spearman-weighted-steps.zip](foot/spearman-weighted-steps.zip) | approved | Боковой и задний шаг |
| [foot/sword-joined.zip](foot/sword-joined.zip) | approved | Два мечника, сценический эталон |
| [mounted/light-attacks.zip](mounted/light-attacks.zip) | approved_partial | Лёгкая утверждена; не распространять на тяжёлую |
| [mounted/mount-pike-walk.zip](mounted/mount-pike-walk.zip) | approved_partial | Утверждён пеший шаг и хват, не старое падение лошади |
| [mounted/mounted-core.zip](mounted/mounted-core.zip) | canonical | Четыре рига и утверждённые шаг, рысь, поворот, стоп |
| [mounted/mounted-gallop.zip](mounted/mounted-gallop.zip) | approved | Галоп и переходы |
| [mounted/mounted-reactions.zip](mounted/mounted-reactions.zip) | approved_partial | Реакции кроме старого щита; щит из следующего пакета |
| [mounted/reference/mount-kneel.zip](mounted/reference/mount-kneel.zip) | mixed | Кандидат оседания лошади. Новый пеший remove внутри НЕ канон; в рабочем индексе исключить его |
| [mounted/retinue-archer.zip](mounted/retinue-archer.zip) | bundle | Правый взмах и три направления с исходной стрелой пешего лучника |
| [mounted/retinue-guards.zip](mounted/retinue-guards.zip) | approved | Боковой и фронтальный щит |
| [ui/B4-title-number.png](ui/B4-title-number.png) | approved | Номер справа, вариант A |
| [ui/app-icon-A13.zip](ui/app-icon-A13.zip) | bundle | Выбран A1.3; не другие варианты |
| [ui/field-atlas-A.html](ui/field-atlas-A.html) | approved | Точный оригинал A |
| [ui/knights-T8.zip](ui/knights-T8.zip) | bundle | Выбран T8B, остальные варианты только для справки |
| [ui/medieval-marks.zip](ui/medieval-marks.zip) | approved | Набор утверждённых знаков |
| [ui/visual-transfer.zip](ui/visual-transfer.zip) | bundle | B4, книга, утверждённые оригиналы; внутри могут быть варианты |
