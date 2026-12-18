// SC-001, FR-004: el móvil (360×780 y 390×844, claro y oscuro) se ve igual que en `master`.
// Las referencias se generan contra `master` (`npm run e2e:referencias`, quickstart §2) y esta
// prueba las compara con la rama. Con la cuenta prueba1, sin escribir nada.
import { expect, test, type Page } from "@playwright/test";
import {
  ANCHOS_MOVIL,
  bloquearEscrituras,
  datosCuenta,
  rutaSesion,
  suprimirVencidas,
} from "./utilidades";

const dia = (desplazamiento: number) => {
  const f = new Date();
  f.setDate(f.getDate() + desplazamiento);
  return f.toISOString().slice(0, 10);
};
const lunesPasado = () => {
  const f = new Date();
  f.setDate(f.getDate() - ((f.getDay() + 6) % 7) - 7);
  return f.toISOString().slice(0, 10);
};

async function foto(page: Page, nombre: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${nombre}.png`, { fullPage: true });
}

type Escena = {
  nombre: string;
  ruta: string;
  antes?: (page: Page) => Promise<void>;
};

const ESCENAS: Escena[] = [
  { nombre: "hoy", ruta: "/today" },
  {
    nombre: "hoy-ficha-ver",
    ruta: "/today",
    antes: async (p) => {
      await p
        .locator("main ul li a, main ul li button[aria-haspopup]")
        .first()
        .click();
    },
  },
  {
    nombre: "hoy-nuevo-habito",
    ruta: "/today",
    antes: async (p) => {
      await p
        .getByRole("button", { name: /Nuevo hábito/ })
        .first()
        .click();
    },
  },
  {
    nombre: "hoy-archivados",
    ruta: "/today",
    antes: async (p) => {
      await p
        .getByRole("button", { name: /Archivados/ })
        .first()
        .click();
    },
  },
  { nombre: "tareas", ruta: "/tasks" },
  {
    nombre: "tareas-nueva",
    ruta: "/tasks",
    antes: async (p) => {
      await p
        .getByRole("button", { name: /^Añadir( tarea)?$/ })
        .first()
        .click();
    },
  },
  {
    nombre: "tareas-editar",
    ruta: "/tasks",
    antes: async (p) => {
      await p
        .getByRole("button", { name: /^Editar / })
        .first()
        .click();
    },
  },
  {
    nombre: "tareas-plegables",
    ruta: "/tasks",
    antes: async (p) => {
      for (const d of await p.locator("details").all())
        await d.evaluate((e) => ((e as HTMLDetailsElement).open = true));
    },
  },
  { nombre: "calendario", ruta: "/calendar" },
  {
    nombre: "calendario-dia-formulario",
    ruta: "/calendar",
    antes: async (p) => {
      await p
        .getByRole("button", { name: /^Añadir( tarea)?$/ })
        .first()
        .click();
    },
  },
  { nombre: "diario", ruta: "/notes" },
  { nombre: "diario-semana", ruta: "/notes?vista=semana" },
  { nombre: "diario-anteriores", ruta: "/notes?vista=anteriores" },
  { nombre: "diario-dia", ruta: `/notes?d=${dia(1)}` },
  { nombre: "diario-semana-pasada", ruta: `/notes?w=${lunesPasado()}` },
  { nombre: "repaso-portada", ruta: "/review" },
  {
    nombre: "repaso-pregunta",
    ruta: "/review",
    antes: async (p) => {
      await p.getByRole("button", { name: "Empezar" }).click();
      // FR-081 es la única diferencia permitida: se quita el foco antes de capturar.
      await p.evaluate(() =>
        (document.activeElement as HTMLElement | null)?.blur(),
      );
    },
  },
  { nombre: "ajustes", ruta: "/settings" },
];

for (const tamano of ANCHOS_MOVIL) {
  for (const tema of ["light", "dark"] as const) {
    test.describe(`${tamano.width}x${tamano.height} ${tema}`, () => {
      test.use({
        viewport: tamano,
        colorScheme: tema,
        storageState: rutaSesion("prueba1"),
      });

      for (const escena of ESCENAS) {
        test(escena.nombre, async ({ page }) => {
          await bloquearEscrituras(page);
          await suprimirVencidas(page, datosCuenta("prueba1"));
          await page.goto(escena.ruta);
          await page.waitForLoadState("networkidle");
          if (escena.antes) await escena.antes(page);
          await foto(page, `${escena.nombre}-${tamano.width}-${tema}`);
        });
      }

      for (const ruta of ["/calendar", "/today"]) {
        test(`sin conexión ${ruta}`, async ({ page, context }) => {
          await bloquearEscrituras(page);
          await suprimirVencidas(page, datosCuenta("prueba1"));
          await page.goto(ruta);
          await page.waitForLoadState("networkidle");
          await context.setOffline(true);
          await page.waitForTimeout(500);
          await foto(
            page,
            `sin-conexion${ruta.replace("/", "-")}-${tamano.width}-${tema}`,
          );
        });
      }

      test("hoja de vencidas", async ({ page }) => {
        await bloquearEscrituras(page);
        await page.goto("/today");
        await page.waitForLoadState("networkidle");
        const hoja = page.getByRole("dialog");
        test.skip(
          !(await hoja.isVisible()),
          "prueba1 no tiene tareas vencidas",
        );
        await foto(page, `vencidas-${tamano.width}-${tema}`);
      });
    });
  }

  test.describe(`${tamano.width}x${tamano.height} sin sesión`, () => {
    test.use({ viewport: tamano, storageState: { cookies: [], origins: [] } });
    test("login", async ({ page }) => {
      await page.goto("/login");
      await page.waitForLoadState("networkidle");
      await foto(page, `login-${tamano.width}`);
    });
  });
}
