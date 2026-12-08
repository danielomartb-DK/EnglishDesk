# English Desk

Curso interactivo de inglés laboral en español. Incluye 16 meses, 64 lecturas bilingües con audio y 256 actividades de lectura, escucha, expresión oral y escritura. Los archivos HTML, CSS, JavaScript y MP3 ya están listos para servir. No hay que instalar paquetes, configurar una API ni compilar.

## Publicar en GitHub Pages

1. Crea un repositorio público vacío en GitHub, por ejemplo `english-desk`.
2. Descomprime el proyecto. Abre una terminal **dentro de la carpeta que contiene `index.html`** y ejecuta estos comandos. Reemplaza `TU-USUARIO` y, si elegiste otro nombre, `english-desk`.

   ```bash
   git init -b main
   git add .
   git commit -m "Publicar English Desk"
   git remote add origin https://github.com/TU-USUARIO/english-desk.git
   git push -u origin main
   ```

3. Abre **Settings → Pages** en el repositorio. En **Build and deployment**, selecciona **Deploy from a branch**. Luego elige **main**, **/(root)** y **Save**.
4. Cuando finalice el despliegue, copia el enlace que GitHub muestra en **Pages**. Para un repositorio llamado `english-desk`, normalmente será `https://TU-USUARIO.github.io/english-desk/`.

La carpeta `audio/` debe quedar junto a `index.html`. El archivo `.nojekyll` permite publicar los archivos estáticos directamente.

## Probar antes de publicar

Desde esa misma carpeta ejecuta `python -m http.server 8000` y abre `http://localhost:8000/`.

Cada persona puede poner su nombre o alias desde **Mi progreso**. Las respuestas, el avance, los guardados y los ejercicios que se importen se almacenan en el navegador y en la dirección del sitio que se esté usando. El progreso de una persona no se comparte con otros visitantes ni se sincroniza entre dispositivos.

Las narraciones del curso están incluidas como MP3. El dictado oral depende del permiso de micrófono y del soporte del navegador. También se puede practicar en voz alta y escribir una transcripción.

Puedes ampliar las prácticas personales desde **Añadir prácticas**. Para actualizar el contenido de todos los visitantes, los ejercicios generales están en `content.js` y el plan semanal en `course-data.js`. Si editas un texto con audio del curso, actualiza también su MP3 en `audio/`. Los cambios que subas a `main` se publican con GitHub Pages.
