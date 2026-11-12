# Validación de la revisión

18 de octubre de 2026.

- `npm run lint`: correcto.
- Compilación directa de los 27 cuerpos con `compileMDX` y `remark-gfm`: correcta.
- Los 27 cuerpos difieren de la copia anterior a esta revisión.
- Comparación de los 27 frontmatters: conservados `slug`, `popularityId`, `publishedAt`, `category`, `storyType`, `featured`, `relatedSlugs`, `tags`, `heroImage` y `heroAlt`.
- Conservadas todas las URL de `ArticleImage`, en el mismo orden.
- Tiempos de lectura recalculados con un criterio común de 200 palabras por minuto del cuerpo legible, excluidos frontmatter y atributos MDX.
- Catálogo regenerado con `node --import tsx scripts/generate-content-manifest.ts`.
- `git diff --check`: correcto.
- Navegador local: sashiko muestra el caso Guimet y Sashiko Gals; Yellowstone conserva que Rip no confirma la marca e incorpora la entrevista de Abrego y el trabajo de Boone. Archivo comprobado tras regenerar el catálogo.
- En la página comprobada sigue cargada Playfair Display y el fondo mantiene `rgb(252, 250, 246)`. No se editaron archivos de interfaz, estilos ni componentes.

La longitud conjunta pasa de 37.691 a 33.965 palabras del cuerpo MDX, medidas con el mismo método antes y después. Es un recorte de redundancia y retórica junto con ampliaciones documentales; ninguna pieza queda por debajo del 65 % de su longitud previa. Este dato describe el alcance de la edición, no la calidad ni una supuesta autoría del texto.

Las fuentes, sus limitaciones y las tres prioridades aplicadas en cada artículo se registran en los informes enlazados desde [el índice](README.md). La comprobación técnica valida la integración del contenido; no sustituye la revisión de hechos.
