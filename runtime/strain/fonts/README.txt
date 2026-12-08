Само-хостинг шрифта Nunito
==========================

Сейчас шрифт грузится с Google Fonts (внешний запрос). Для офлайна и спокойной
модерации Яндекса лучше положить файлы локально.

Что сделать:
1. Скачай Nunito (woff2) весов 600, 700, 800, 900. Удобнее всего через
   google-webfonts-helper:  https://gwfh.mranftl.com/fonts/nunito
   (выбери стиль "normal", веса 600/700/800/900, формат woff2).
2. Положи файлы сюда (game/fonts/) с именами:
       Nunito-SemiBold.woff2    (600)
       Nunito-Bold.woff2        (700)
       Nunito-ExtraBold.woff2   (800)
       Nunito-Black.woff2       (900)
3. В index.html раскомментируй блок @font-face в начале <style>.
4. Убери из <head> строку <link ... fonts.googleapis.com ...> и preconnect-строки
   к fonts.googleapis/fonts.gstatic.

После этого игра использует локальный шрифт, без внешних запросов.
