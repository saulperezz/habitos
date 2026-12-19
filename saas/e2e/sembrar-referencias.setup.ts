// Siembra (o quita) en prueba1 los hábitos de T001 (`datos-dia-anterior.ts`) para que las capturas de
// referencia de `movil-capturas` no dependan solo de datos que cambian solos. Solo se ejecuta si se pide
// con REFERENCIAS=sembrar o REFERENCIAS=limpiar (ver specs/008-dia-anterior/validacion.md, «Regenerar
// las referencias»); en una pasada normal de `playwright test` se salta.
import { test } from '@playwright/test';
import { limpiar, sembrar } from './datos-dia-anterior';
import { datosCuenta, hoyEn, rutaSesion } from './utilidades';

test.use({ storageState: rutaSesion('prueba1') });

test('prueba1: sembrar o limpiar los hábitos de las referencias', async ({ request }) => {
  const accion = process.env.REFERENCIAS;
  test.skip(accion !== 'sembrar' && accion !== 'limpiar', 'solo con REFERENCIAS=sembrar|limpiar');
  if (accion === 'sembrar') await sembrar(request, hoyEn(datosCuenta('prueba1').timezone));
  else await limpiar(request);
});
