# WP-12J — Validación manual integrada de diseño WP-12 y OCR en Dev

## 1. Estado

Validación física completada con resultado mixto:

- WP-12 quedó validado funcionalmente en Dev, pero no cerrado visualmente.
- OCR/Scanner quedó validado físicamente como implementado pero pendiente de ajustes.
- No se generó APK.
- No se instaló APK.
- No se modificó código.
- No se guardaron libros escaneados.

## 2. Rama y SHA probados

- Rama probada: `integration/dev-next`.
- SHA probado: `19fa0e3596c9054da0738b98525881b3f497b031`.
- Rama documental creada: `test/wp-12j-dev-manual-validation`.

## 3. Dispositivo y package

- Dispositivo: `115272548R007454`.
- Package validado: `com.elpidioluna.mibiblioteca.dev`.
- Dev abrió correctamente y se mantuvo como actividad visible.
- Producción, Preview y Scanner Test no fueron abiertas ni modificadas durante la validación.

## 4. Confirmación de artefactos

- APK generado: no.
- APK instalado: no.
- Capturas temporales: guardadas fuera del repositorio en `E:\Temp\wp-12j-dev-validation\screenshots\`.
- Capturas subidas a Git: no.

## 5. Libro sintético utilizado

Se creó por UI el libro sintético:

- Título: `PRUEBA VISUAL WP-12J`.
- Autor: `Dato sintetico`.
- Páginas: `100`.
- Sin ISBN.
- Sin portada.
- Sin etiquetas reales.
- Sin calificación real.

Al finalizar la validación visual, el libro sintético fue eliminado por UI. La biblioteca volvió a mostrar 23 libros.

## 6. Resultado sin sesión

Confirmado:

- No aparece la barra inferior grande antigua.
- La ficha superior premium se muestra correctamente.
- La sección de progreso muestra `0%`, `0 / 100 páginas` y `100 restantes`.
- La sección de valoración muestra `Sin valorar`.
- No hay controlador inferior cuando no existe sesión.
- No se observa hueco inferior exagerado sin sesión.

Limitación visual confirmada:

- `Iniciar sesión de lectura` queda demasiado abajo; al abrir el detalle no aparece en el primer viewport porque la ficha superior ocupa prácticamente toda la pantalla.

## 7. Resultado de `Ver centro de lectura`

Confirmado:

- `Ver centro de lectura` realiza únicamente scroll.
- No crea sesión.
- No inicia cronómetro.
- No modifica progreso.
- No cambia el libro a Leyendo por sí sola.
- No aparece controlador inferior.
- La acción se entiende como secundaria.

## 8. Resultado de inicio

Confirmado:

- `Iniciar sesión de lectura` crea una sesión real.
- Aparece un único cronómetro.
- Aparece un único controlador inferior.
- El estado del libro cambia visualmente a `LEYENDO`.
- No aparece una segunda sesión.
- No aparece una segunda tarjeta de control.

## 9. Resultado del controlador activo

Confirmado funcionalmente:

- Muestra `SESIÓN EN CURSO`.
- El contador avanza normalmente.
- Muestra `Pausar`.
- Muestra `Detener`.
- No se observaron dos controladores simultáneos.

Limitaciones visuales confirmadas por el usuario:

- El controlador completo sigue siendo alto y dominante.
- El controlador se superpone visualmente al contenido.
- El fondo transparente deja ver la tarjeta y textos por detrás.
- Aunque el contenido pueda desplazarse, el viewport queda parcialmente tapado.

## 10. Resultado del controlador pausado

Confirmado funcionalmente:

- `Pausar` cambia el estado a `SESIÓN PAUSADA`.
- Aparece `Reanudar`.
- Permanece `Detener`.
- Desaparece `Pausar`.
- El contador quedó congelado en `00:39` durante 10 segundos.
- `Reanudar` continuó la misma sesión.

Limitación:

- El usuario no cerró visualmente el estado pausado por separado porque no tuvo una captura suficientemente clara del estado.

## 11. Resultado de descarte

Confirmado:

- `Detener` abrió un único flujo de cierre.
- `Descartar sesión` mostró confirmación nativa.
- La sesión de prueba fue descartada.
- No se guardó tiempo falso.
- No cambió el progreso.
- Desapareció el controlador.

## 12. Resultado del teclado

Confirmado:

- En edición, el campo de notas permaneció visible al escribir `PRUEBA TECLADO WP-12J`.
- La pantalla pudo desplazarse con el teclado abierto.
- El teclado no tapó permanentemente acciones necesarias.
- No se observó una rotura clara del layout.
- El usuario consideró aceptable el comportamiento probado.

## 13. Evaluación visual literal del usuario

El usuario confirmó:

1. “La acción es clara una vez que llego a la tarjeta Progreso, pero sigue demasiado abajo. Al abrir el detalle no aparece en el primer viewport porque la ficha superior ocupa prácticamente toda la pantalla. La función quedó corregida, pero la acción principal todavía no tiene suficiente visibilidad inmediata.”
2. “Sí. Se distingue correctamente de la acción principal y se entiende que solo navega dentro de la pantalla.”
3. “Los botones tienen buen tamaño, pero el controlador completo sigue siendo alto y dominante.”
4. “Funcionalmente fue validado, pero no lo apruebo visualmente por separado porque no tengo una captura suficientemente clara de ese estado.”
5. “Pausar y Detener son claros y se distinguen correctamente. Reanudar funcionó, pero su apariencia pausada debe conservar la misma claridad después del ajuste visual.”
6. “Sí, visualmente se superpone al contenido. En la captura se ve la tarjeta y sus textos por detrás del controlador. Aunque el contenido pueda desplazarse, el fondo transparente produce una mezcla visual y el viewport actual queda parcialmente tapado.”
7. “Sin sesión no se observa un hueco inferior exagerado. El problema está en la altura y superposición del controlador cuando existe una sesión.”
8. “La paleta, botones, bordes y radios son coherentes. Sin embargo, el controlador inferior todavía no se siente completamente pulido por su transparencia, altura y mezcla con el contenido de fondo.”
9. “El comportamiento probado es aceptable. Los campos y el botón permanecieron accesibles. No observé una rotura clara del layout.”

Ajustes visuales solicitados:

- Usar un fondo completamente opaco en el controlador.
- Evitar que el contenido sea visible por detrás.
- Reducir su altura y compactar estado/cronómetro.
- Mantener botones táctiles claros.
- Revisar la ubicación de `Iniciar sesión de lectura` para que quede accesible más cerca de la apertura del detalle.
- Cambiar `Lectura activa` cuando no hay sesión porque puede sugerir que ya existe una sesión; usar `Sesión de lectura` o equivalente.
- Mantener la compensación inferior medida, pero comprobar que el controlador no domine el viewport.

## 14. Problemas visuales encontrados

- La acción principal de inicio está demasiado baja en el detalle.
- El controlador activo es alto y dominante.
- El controlador inferior tiene transparencia y mezcla visualmente con el contenido.
- El contenido queda visible detrás del controlador.
- El estado pausado requiere nueva validación visual luego del ajuste.
- En el scanner, la acción `Corregir manualmente` queda casi debajo del menú inferior.

## 15. Libros físicos utilizados

| Libro | ISBN impreso |
|---|---|
| Cómo ser un estoico | `9789878318424` |
| Manual de vida - Epicteto | `9789874863331` |
| La metamorfosis | `9789871093175` |
| La peste | `9789807716284` |

## 16. Tabla de resultados OCR/barcode

| Libro | ISBN impreso | Barcode | OCR | Estado | Búsqueda automática | Resultado |
|---|---:|---:|---|---|---|---|
| Cómo ser un estoico | `9789878318424` | `9788879532136` | No confirmado | Lectura contradictoria | No | Seguro contra búsqueda automática, pero no corrige el ISBN incorrecto. |
| Cómo ser un estoico | `9789878318424` | `9788479532536` | Error OCR local | ISBN detectado | No | Riesgoso: presenta ISBN incorrecto como detectable y ofrece búsqueda explícita. |
| Manual de vida - Epicteto | `9789874863331` | Sin lectura en intento 1 | Sin lectura | Cámara en espera | No | No detectó nada en el primer intento. |
| Manual de vida - Epicteto | `9789874863331` | `9789874863331` | Error OCR local | ISBN detectado | No | Barcode correcto; OCR no funcional. |
| La metamorfosis | `9789871093175` | `9789871093175` | Error OCR local | ISBN detectado | No | Barcode correcto; OCR no funcional. |
| La peste | `9789807716284` | `9789807716284` | Error OCR local | ISBN detectado | No | Barcode correcto; OCR no funcional. |

## 17. Resultado específico de `Cómo ser un estoico`

El caso crítico no queda resuelto físicamente.

Evidencia:

- ISBN impreso esperado: `9789878318424`.
- Intento 1: barcode `9788879532136`, estado `Lectura contradictoria`, sin búsqueda automática.
- Intento 2: barcode `9788479532536`, OCR local fallido, estado `ISBN detectado`.
- La app no consultó catálogos automáticamente.
- La app no mostró metadatos sin autorización.
- La app no inventó metadatos.
- OCR no logró reconocer el ISBN impreso correcto.
- En el segundo intento quedó disponible `Buscar este ISBN` sobre un ISBN incorrecto.

Conclusión:

- La mitigación de seguridad existe parcialmente.
- El caso conocido sigue siendo un riesgo de UX si el usuario pulsa `Buscar este ISBN`.
- Requiere ajuste posterior.

## 18. Resultado de discrepancia

Se obtuvo discrepancia física en `Cómo ser un estoico`.

Confirmado:

- La app no ejecutó búsqueda automática.
- La app mostró un estado de lectura contradictoria en el primer intento.
- Permitió reescanear.
- Permitió ingreso manual/corrección.

No confirmado:

- La comparación barcode/OCR no fue entendida por el usuario.
- La discrepancia no se comunicó de forma suficientemente clara para el usuario.
- OCR no mostró el ISBN impreso correcto.

## 19. Resultado de ingreso manual

Se probó desde el flujo posterior al escaneo de `La peste`.

Confirmado:

- `Corregir manualmente` abrió la carga manual.
- El ISBN detectado `9789807716284` se conservó en el campo ISBN.
- No hubo búsqueda automática.
- No se guardó ningún libro.

Limitación confirmada:

- El botón `Corregir manualmente` queda casi debajo del menú inferior, lo que dificulta su uso justo cuando OCR falla.

## 20. Evaluación literal del usuario sobre el scanner

El usuario respondió:

1. “si, pero que pasa que no detecta el primer libro?”
2. “no”
3. “no”
4. “rapido”
5. “al 80%, tendria que poder detectar todos los libros”
6. “visualmente despues de escanear queda todo como muy decuadrado, botones debajo del menu”

Interpretación documental:

- El usuario considera que el flujo es rápido y parcialmente usable.
- El usuario no considera clara la comparación barcode/OCR.
- El usuario no considera clara la comunicación de discrepancia.
- El usuario no considera cerrado el scanner porque falla el caso crítico y el OCR local no corrigió las lecturas.
- El usuario confirmó un problema visual posterior al escaneo: layout descuadrado y botones demasiado bajos.

## 21. Estado de UX-003

Estado final: resuelto funcionalmente; pendiente de ajuste visual de ubicación y jerarquía.

Motivo:

- La acción real ya está separada correctamente de la navegación secundaria.
- `Ver centro de lectura` no inicia sesión.
- `Iniciar sesión de lectura` inicia una sesión real.
- La ubicación sigue demasiado baja y no tiene suficiente visibilidad inmediata al abrir el detalle.

## 22. Estado de UI-005

Estado final: no cerrado.

Motivo:

- La barra antigua fue eliminada.
- El controlador compacto existe y funciona.
- Sin embargo, el controlador activo sigue siendo alto, dominante, transparente y se superpone visualmente al contenido.
- El estado pausado requiere validación visual posterior.

## 23. Estado de SCANNER-001

Estado final: implementado pero pendiente de ajustes.

Motivo:

- El flujo ya evita búsqueda automática.
- El flujo no guardó libros sin autorización.
- El flujo permite reescaneo e ingreso manual.
- Barcode leyó correctamente 3 de 4 libros.
- OCR local falló en todos los casos donde se mostró resultado.
- El caso crítico `Cómo ser un estoico` sigue detectando ISBN incorrectos.
- La comparación barcode/OCR y la discrepancia no fueron claras para el usuario.
- El layout posterior al escaneo queda descuadrado y con botones demasiado bajos.

No se declara `SCANNER-001` resuelto.

## 24. Limitaciones

- No se probó búsqueda de proveedores.
- No se guardó ningún libro escaneado.
- No se modificaron datos reales.
- No se accedió al almacenamiento privado.
- No se inspeccionaron bases SQLite ni portadas.
- La validación se hizo únicamente en Dev.
- La calidad OCR física fue insuficiente en esta ejecución.

## 25. Próximo paso único recomendado

Crear un paquete único de ajuste visual/UX sobre `integration/dev-next` para:

1. Subir o duplicar la acción `Iniciar sesión de lectura` más cerca del primer viewport del detalle.
2. Renombrar `Lectura activa` sin sesión a `Sesión de lectura`.
3. Hacer opaco el controlador inferior.
4. Reducir altura del controlador y compactar estado/cronómetro.
5. Corregir la posición de botones del scanner posteriores al escaneo, especialmente `Corregir manualmente`.
6. Reforzar la comunicación de discrepancia barcode/OCR.
7. Deshabilitar o bajar jerárquicamente `Buscar este ISBN` cuando OCR falla y el caso viene de una lectura físicamente dudosa.

No avanzar a producción con `SCANNER-001` cerrado hasta repetir validación física tras esos ajustes.
