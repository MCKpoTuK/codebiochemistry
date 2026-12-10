# Промпты для иллюстраций — «Биохимия»

Стиль подобран под макеты: мягкая объёмная медицинская иллюстрация, пастель, лавандовый фон, без подписей.
Промпты на английском: Midjourney, DALL·E, Flux и Ideogram понимают его лучше, чем русский.

## Как получить единый стиль

1. Сначала сгенерируйте **№1 (человек)** и выберите лучший вариант.
2. Для остальных картинок подключайте его как образец стиля:
   - Midjourney: `--sref <ссылка на картинку №1>`
   - Flux / Leonardo: Style Reference / Image Guidance ≈ 0.4–0.6
   - ChatGPT: прикрепите картинку №1 и допишите «in exactly the same style as the attached image».
3. Органы для слоёв (№2) генерируйте **по одному, тем же ракурсом**, потом уберите фон (remove.bg, Photoshop, Canva → «Удалить фон»).
4. Размеры для сайта: человек ≥ 1600×2400, клетка и митохондрия ≥ 2000×2000, фоны ≥ 2560×1440.

## Общий блок стиля (добавляется в конец каждого промпта)

```
soft 3D medical illustration, clean educational style, pastel palette of lavender, soft pink, peach and coral, gentle subsurface scattering, translucent glossy surfaces, soft diffused studio lighting, no outlines, high detail, centered composition, plain flat background color #F7F6FC, no text, no labels, no letters, no arrows
```

## Негативный промпт (где есть поле negative / `--no`)

```
text, labels, letters, numbers, watermark, logo, arrows, harsh shadows, dark background, blood, gore, wet realistic flesh, skin pores, hair, face details, cartoon, anime, flat vector, sketch, frame, border
```

---

## 1. Человек с пищеварительной системой — главная «Углеводы»

```
Front view of a full-length neutral human figure, androgynous, standing straight with arms slightly away from the body, smooth semi-transparent peach skin like frosted glass, inside the body clearly visible digestive organs in natural anatomical positions: mouth cavity, esophagus, liver, gallbladder, stomach, pancreas, small intestine coils, large intestine framing them, organs in soft coral, pink and reddish-brown tones, organs slightly glowing, simplified face without features, soft 3D medical illustration, clean educational style, pastel palette of lavender, soft pink, peach and coral, gentle subsurface scattering, translucent glossy surfaces, soft diffused studio lighting, no outlines, high detail, centered composition, plain flat background color #F7F6FC, no text, no labels, no letters, no arrows
```
Midjourney: `--ar 2:3 --style raw --s 150`

## 2. Органы отдельно — слои для подсветки при наведении

Шаблон (подставьте орган вместо `[ORGAN]`):
```
Single isolated [ORGAN], front anatomical view as seen inside a standing human body, soft 3D medical illustration, clean educational style, gentle subsurface scattering, translucent glossy surface, soft diffused studio lighting, no outlines, high detail, centered, plain flat pure white background, no text, no labels
```
Midjourney: `--ar 1:1 --style raw --sref <картинка №1>`

| Файл | `[ORGAN]` |
|---|---|
| liver.png | `human liver with gallbladder, warm reddish-brown with soft coral highlights` |
| stomach.png | `human stomach, J-shaped, soft pink` |
| pancreas.png | `human pancreas, elongated, pale golden-yellow` |
| esophagus.png | `human esophagus with mouth cavity and tongue, soft coral pink, vertical tube` |
| small-intestine.png | `human small intestine coils, compact cluster, soft pink` |
| large-intestine.png | `human large intestine (colon) shaped like a frame, soft dusty rose` |

## 3. Гепатоцит — экран «Печень»

```
Top-down cross-section of a single liver cell (hepatocyte), roughly round with slightly irregular wavy edge, thick soft pink cell membrane, translucent lavender cytoplasm with tiny scattered vesicles and small glycogen granules, large central purple nucleus with visible nucleolus and nuclear envelope, three to four orange capsule-shaped mitochondria with visible inner cristae, curved blue ribbons of endoplasmic reticulum around the nucleus, green stacked Golgi apparatus, a few small blue lysosomes, soft 3D medical illustration, clean educational style, pastel palette of lavender, soft pink, peach and coral, gentle subsurface scattering, translucent glossy surfaces, soft diffused studio lighting, no outlines, high detail, centered composition, plain flat background color #F7F6FC, no text, no labels, no letters, no arrows
```
Midjourney: `--ar 1:1 --style raw --s 150 --sref <картинка №1>`

## 4. Митохондрия в разрезе — экраны ПДК и ЦТК

```
Single mitochondrion cut lengthwise, capsule shape, smooth outer membrane in soft coral, folded inner membrane forming many cristae in peach and orange, translucent lavender-pink matrix with tiny granules and a few small ribosomes, soft 3D medical illustration, clean educational style, pastel palette of lavender, soft pink, peach and coral, gentle subsurface scattering, translucent glossy surfaces, soft diffused studio lighting, no outlines, high detail, centered composition, plain flat background color #F7F6FC, no text, no labels, no letters, no arrows
```
Midjourney: `--ar 1:1 --style raw --s 150 --sref <картинка №1>`

## 5. Фоны для экранов с реакциями (за схемой, бледно)

**5а. Цитозоль — фон «Гликолиза»**
```
Extreme close-up inside a liver cell cytoplasm, out-of-focus fragments of endoplasmic reticulum, a soft mitochondrion at the left edge, floating vesicles, very low contrast, washed out pale lavender tones, dreamy shallow depth of field, large empty calm area on the right side, soft 3D medical illustration, no text
```
Midjourney: `--ar 16:9 --style raw --s 100`

**5б. Матрикс — фон «ЦТК» и «ПДК»**
```
Extreme close-up of mitochondrial cristae curving along the left edge of the frame, very low contrast, pale lavender and peach tones, soft blur, large empty calm area in the center and right, soft 3D medical illustration, no text
```
Midjourney: `--ar 16:9 --style raw --s 100`

## 6. Декор — молекулярная сеть (угол экрана, как на макете ЦТК)

```
Abstract molecular network of glossy translucent spheres connected by thin lines, lavender and periwinkle glass, soft studio light, isolated, plain flat background color #F7F6FC, no text
```
Midjourney: `--ar 1:1 --style raw`

---

## Для следующих модулей (тот же шаблон, что в №3)

| Модуль | Объект |
|---|---|
| Липиды | `adipocyte with one large pale-yellow lipid droplet pushing a flattened nucleus to the edge` |
| Аминокислоты | `hepatocyte region with mitochondria and urea cycle area, close-up` |
| Мышцы | `skeletal muscle fiber cross-section with myofibrils and many mitochondria` |

## Проверка перед отправкой

- [ ] На картинке нет текста, букв и стрелок (их нарисует сайт)
- [ ] Фон ровный: `#F7F6FC` или белый для слоёв
- [ ] Органы в правильных местах: печень справа у человека, то есть слева на картинке
- [ ] Органы в слоях того же ракурса и масштаба, что на картинке №1
- [ ] Отдельные слои органов присланы PNG с прозрачным фоном
