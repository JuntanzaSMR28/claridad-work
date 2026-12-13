# Contribuir a ClaridadWork

¡Las mejoras son bienvenidas! El proyecto está estructurado para que sea fácil aportar reglas locales, plantillas o mejoras técnicas sin romper el resto de la app.

## Formas rápidas de aportar
1. **Reglas de otro país:** edita `apps/web/src/data/catalogs.ts` y `apps/web/src/domain/analyzer.ts` para sumar portales confiables, referencias salariales o alertas de estafas locales (por ejemplo México, Perú, Chile o Argentina).
2. **Mejorar consejos y plantillas de seguimiento:** ajusta los textos en `apps/web/src/data/catalogs.ts`.
3. **Pruebas unitarias:** añade casos reales de ofertas (anonimizadas) en `apps/web/tests/analyzer.test.ts`.

## Antes de abrir un Pull Request
1. Ejecuta `npm test` y verifica que pasen todas las pruebas.
2. Ejecuta `npm run typecheck` y `npm run build`.
3. No incluyas claves reales (`.env`, `.dev.vars`) ni datos personales en los ejemplos de prueba.
