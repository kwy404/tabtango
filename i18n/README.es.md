<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
    <img src="../assets/banner.svg" width="880" alt="Banner de tabtango: Lino y Lua, dos periquitos, bailan tango mientras tres cursores de colores bailan sobre una pestaña compartida">
  </picture>
</p>

<h1 align="center">tabtango: naveguen juntos en una pestaña</h1>

<p align="center">
  <a href="https://kwy404.github.io/tabtango/app/"><b>Abrir la app</b></a> &middot;
  <a href="https://kwy404.github.io/tabtango/es/">Sitio web</a> &middot;
  <a href="https://kwy404.github.io/tabtango/es/#download">Descargar la extensión</a>
</p>

<p align="center">
  <a href="../README.md">English</a> &middot; <a href="README.pt-BR.md">Português</a> &middot; <b>Español</b> &middot; <a href="README.ja.md">日本語</a>
</p>

Comparte una pestaña del navegador con hasta cuatro amigos. La ven en directo con su sonido, hablan contigo, usan el chat y señalan con cursores de colores. Todo va directo entre navegadores por WebRTC: sin cuenta, sin instalar nada, sin servidor nuestro.

El [sitio web](https://kwy404.github.io/tabtango/es/) tiene una pista de práctica para probar la capa de punteros con tres invitados de mentira antes de abrir la app.

## Cómo funciona

<table>
  <tr>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/share-tab-dark.svg"><img src="../assets/illustrations/share-tab.svg" alt="Una pestaña compartida bajo dos focos, transmitida a tres amigos"></picture><br><b>1. Comparte una pestaña</b><br>Crea una sala y elige la pestaña. El sonido viaja con ella.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/six-words-dark.svg"><img src="../assets/illustrations/six-words.svg" alt="Seis palabras, un código QR o un enlace, y el amigo ya está en la sala"></picture><br><b>2. Los amigos entran de tres maneras</b><br>Seis palabras, un código QR o un enlace de invitación, todos con las mismas palabras. Tu amigo pega las palabras, escanea el código o abre el enlace y ya está en la sala, sin nada que confirmar.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/pointer-layer-dark.svg"><img src="../assets/illustrations/pointer-layer.svg" alt="Cursores de colores, ondas de clic y un láser sobre la transmisión"></picture><br><b>3. Señalen, hablen y síganse</b><br>Cursores, ondas de clic y láser, voz, cámaras y chat.</td>
  </tr>
</table>

## Qué incluye

- **Pestaña con sonido**, o una ventana o toda la pantalla, hasta 1080p a 30 fotogramas por segundo.
- **Capa de punteros:** el cursor de cada persona en el color de su asiento, suavizado al llegar, con ondas de clic y láser.
- **Seis palabras, código QR o enlace:** el enlace lleva las palabras después del `#`, la parte que el navegador nunca envía a ningún servidor, y abrirlo lleva directo a la sala. No hay una segunda verificación: las palabras son la entrada, así que compártelas solo con quien quieras.
- **Voz con supresión de ruido Fuerte**, activada por defecto en un AudioWorklet, con prueba de micrófono.
- **Chat con respuestas, reacciones y "señala aquí":** un mensaje puede llevar un punto de la pestaña que parpadea en todas las pantallas.
- **Cámaras, silencio, cámara apagada y selector de micrófono, cámara y altavoz** (donde el navegador lo permite), que funcionan en plena llamada.
- **Menú del botón derecho**, pulsación larga o Shift+F10: señalar aquí, seguir el puntero de alguien con zoom, copiar el enlace de la página, volumen y silenciar solo para ti, nombrar a alguien conductor, copiar, responder y reaccionar. El conductor guía con el puntero resaltado; nadie controla el navegador del anfitrión.
- **Sígueme** para enviar la página en la que estás, y una **PWA** en español, inglés, portugués y japonés, con selectores, interruptores y controles deslizantes hechos con Voodoo.js, iguales en cualquier navegador.

## La extensión opcional

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/extension-dark.svg"><img src="../assets/illustrations/extension.svg" width="560" alt="La extensión dibuja los cursores de los invitados en la propia pestaña compartida"></picture></p>

Una página web no puede ver ni dibujar en otra pestaña. Sin la extensión, los cursores aparecen en la app sobre la transmisión. Con ella, aparecen también en la propia pestaña compartida.

1. Descarga el zip del [sitio web](https://kwy404.github.io/tabtango/es/#download) (el SHA-256 está allí) y descomprímelo en una carpeta que vayas a conservar.
2. Abre la página de extensiones del navegador y activa el modo de desarrollador.
3. Elige **Cargar descomprimida** y selecciona la carpeta `tabtango-extension`.

Se instala a mano porque no está en ninguna tienda. Funciona en navegadores de escritorio que cargan una extensión Manifest V3 descomprimida desde una carpeta; los navegadores que solo aceptan extensiones firmadas todavía no son compatibles.

Permisos: `activeTab` (solo la pestaña donde pulsaste el botón), `scripting` (la capa en esa pestaña), `storage` (recordar la pestaña mientras el navegador está abierto), un script puente solo en las páginas de la app tabtango y, opcional, acceso a sitios para "Sígueme entre páginas".

**Sin control remoto, a propósito.** Los invitados señalan, pero nadie hace clic, escribe ni se desplaza en tu navegador.

## Límites honestos

- tabtango ve la pestaña solo como vídeo. No lee ni cambia la página.
- Crear la sala exige un navegador de escritorio; los móviles entran como invitados.
- El sonido de la pestaña exige la opción de compartir el audio activada.
- El vídeo sale del anfitrión hacia cada invitado; cinco personas por sala.
- El primer apretón de manos pasa cifrado por relés MQTT públicos, que solo ven un tema aleatorio y datos cifrados.
- Las redes estrictas pueden necesitar un servidor TURN propio (Ajustes).

## Desarrollo

```bash
npm install
npm run serve
npm test
npm run e2e
```

`npm run site:check` comprueba los textos en los cuatro idiomas, las páginas y todos los enlaces.

## Autor

Hecho por Alexandre Kohler: [GitHub](https://github.com/kwy404) y [LinkedIn](https://www.linkedin.com/in/alexandre-silva-173687256/). El sitio y la app usan [Monsoon](https://kwy404.github.io/monsoon/), [Voodoo.js](https://kwy404.github.io/Voodoo.js/) y [glyphfox](https://kwy404.github.io/glyphfox/). Licencia [MIT](../LICENSE).
