import "@/app/globals.css";
import axe from "axe-core";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ErrorState } from "@/components/states";
import { ApiError, ConnectionError } from "@/lib/errors";
import { Sample } from "./sample";

const computer = { screen: "a computer", width: 1280, height: 800 };
const phone = { screen: "a phone", width: 390, height: 844 };

// What axe finds: contrast, names, roles.
const problems = async () =>
  (await axe.run()).violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html)}`);

const fits = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth;

// Lets a test decide when a request ends, and how.
function pendingRequest() {
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  return { request: vi.fn(() => promise), resolve, reject };
}

test.each([computer, phone])(
  "each state says what happens and how to go on, in $screen",
  async ({ width, height }) => {
    await page.viewport(width, height);
    await render(<Sample />);

    for (const [text, action] of [
      ["Todavía no hay proyectos", "Creá tu primer proyecto"],
      ["Error interno del servidor", "Reintentar"],
      ["No tenés permiso para ver esta pantalla", "Ir al resumen"],
      ["Tu sesión venció", "Ingresar"],
      ["Otra persona lo cambió mientras lo editabas", "Volver a aplicar lo mío"],
    ] as const) {
      const state = page.getByText(text).element().parentElement;
      expect(state).toMatchTextContent(action);
    }
    await expect.element(page.getByText("Cargando…")).toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Purgar" })).toBeVisible();
    await expect.element(page.getByText("22/12/2026, 12:04")).toBeVisible();
    await expect.element(page.getByText("7c9e6679-7425")).toBeVisible();
    expect(fits()).toBe(true);
    expect(await problems()).toEqual([]);
  },
);

test("everything can be reached with the keyboard, and the focus is always seen", async () => {
  await page.viewport(computer.width, computer.height);
  await render(<Sample />);
  const reachable = [...document.querySelectorAll("a[href], button, input")];
  expect(reachable.length).toBeGreaterThan(10);

  const reached: Element[] = [];
  for (const _ of reachable) {
    await userEvent.tab();
    const focused = document.activeElement as HTMLElement;
    reached.push(focused);
    // Some components take a moment to draw it.
    await expect
      .poll(
        () => {
          const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(focused);
          return { outlineStyle, outlineWidth, outlineColor };
        },
        { message: focused.outerHTML },
      )
      .toEqual({
        outlineStyle: "solid",
        outlineWidth: "2px",
        outlineColor: getComputedStyle(document.body).color,
      });
    const { width, height } = focused.getBoundingClientRect();
    expect(Math.min(width, height), focused.outerHTML).toBeGreaterThan(10);
  }

  expect(reached).toEqual(reachable);
});

test("the first key takes to the content, without going through the menu", async () => {
  await render(<Sample />);

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.tab();

  expect(document.activeElement).toMatchTextContent("Creá tu primer proyecto");
});

test.each([computer, phone])(
  "a name of 200 characters without spaces does not break $screen",
  async ({ width, height }) => {
    await page.viewport(width, height);
    await render(<Sample name={"a".repeat(200)} />);
    expect(fits()).toBe(true);

    await page.getByRole("button", { name: "Purgar" }).click();

    const dialog = page.getByRole("alertdialog").element();
    expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
    expect(fits()).toBe(true);
  },
);

test("a name with <script> is shown as text, and does not run", async () => {
  const name =
    "<script>window.executed = true</script><img src=x onerror='window.executed = true'>";
  await render(<Sample name={name} />);

  await expect.element(page.getByText(name).first()).toBeVisible();
  expect(document.querySelector("main script, main img")).toBeNull();
  expect(window).not.toHaveProperty("executed");
});

test("without connection it says so, keeps what was written and lets try again", async () => {
  // The browser rejects this port without asking anybody.
  const save = vi.fn(async () => {
    await fetch("http://127.0.0.1:1").catch((cause) => {
      throw new ConnectionError("Failed", { cause });
    });
  });
  await render(<Sample save={save} />);
  const input = page.getByLabelText("Nombre de la carpeta");
  await input.fill("productos");
  await page.getByRole("button", { name: "Guardar" }).click();

  const alert = page.getByRole("alert").filter({ hasText: "No hay conexión con la plataforma" });
  await expect.element(alert).toMatchTextContent("probá de nuevo");
  await expect.element(input).toHaveValue("productos");

  save.mockImplementation(async () => {});
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect.element(page.getByText("Guardado")).toBeVisible();
  await expect.element(alert).not.toBeInTheDocument();
  expect(save).toHaveBeenLastCalledWith("productos");
});

test("an error of the API says what happened, how to go on and its code, and nothing is lost", async () => {
  const error = new ApiError("Ya hay una carpeta con ese nombre", 409, "CONFLICT", {
    requestId: "c0a8-0001",
  });
  await render(<Sample save={() => Promise.reject(error)} />);
  const input = page.getByLabelText("Nombre de la carpeta");
  await input.fill("productos");
  await page.getByRole("button", { name: "Guardar" }).click();

  const alert = page.getByRole("alert").filter({ hasText: error.message });
  await expect.element(alert).toMatchTextContent("Revisá los datos y probá de nuevo.");
  await expect.element(alert).toMatchTextContent("c0a8-0001");
  await expect.element(input).toHaveValue("productos");
});

test("without a code, it does not ask to pass one on", async () => {
  await render(<ErrorState error={new ApiError("La API no contesta", 502, "BAD_GATEWAY")} />);

  const alert = page.getByRole("alert");
  await expect.element(alert).toMatchTextContent("Probá de nuevo en unos minutos.");
  await expect.element(alert).not.toMatchTextContent("código");
});

test("what cannot be undone asks first, and Enter does not confirm it by mistake", async () => {
  const purge = vi.fn(async () => {});
  await render(<Sample purge={purge} />);
  const dialog = page.getByRole("alertdialog", { name: "¿Purgar foto.webp?" });

  await page.getByRole("button", { name: "Purgar" }).click();
  await expect.element(dialog).toMatchTextContent("No se puede deshacer.");
  expect(await problems()).toEqual([]);

  await userEvent.keyboard("{Enter}");

  await expect.element(dialog).not.toBeInTheDocument();
  expect(purge).not.toHaveBeenCalled();
  await expect.element(page.getByRole("button", { name: "Purgar" })).toHaveFocus();
});

test("it is sent only once, and the window waits for it to end", async () => {
  const { request, resolve } = pendingRequest();
  await render(<Sample purge={request} />);
  await page.getByRole("button", { name: "Purgar" }).click();
  const dialog = page.getByRole("alertdialog");

  await dialog.getByRole("button", { name: "Purgar" }).click();
  await expect.element(dialog.getByRole("button", { name: "Un momento…" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Escape}");

  // When it closes it takes a moment to leave, so being there is not enough.
  await expect.element(dialog).not.toHaveAttribute("data-closed");
  expect(request).toHaveBeenCalledOnce();

  resolve();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("if it fails, the window says why and lets try again", async () => {
  const { request, reject } = pendingRequest();
  await render(<Sample purge={request} />);
  await page.getByRole("button", { name: "Purgar" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Purgar" }).click();

  reject(
    new ApiError("Error interno del servidor", 500, "INTERNAL_ERROR", { requestId: "c0a8-0002" }),
  );

  await expect.element(dialog.getByRole("alert")).toMatchTextContent("c0a8-0002");
  await expect.element(dialog.getByRole("button", { name: "Purgar" })).toBeEnabled();
});

test("nothing moves when what was loading appears", async () => {
  await page.viewport(computer.width, computer.height);
  const { rerender } = await render(<Sample loading />);
  const height = () => page.getByRole("region", { name: "Archivo" }).element().clientHeight;
  const before = height();

  await rerender(<Sample />);

  expect(height()).toBe(before);
});

test("the page that failed in the server shows the code of its logs, and nothing else", async () => {
  const { default: ScreenError } = await import("@/app/(dashboard)/error");
  const retry = vi.fn();
  const error = Object.assign(new Error("connect postgresql://db"), { digest: "2338490562" });
  await render(<ScreenError error={error} retry={retry} />);

  const alert = page.getByRole("alert");
  await expect.element(alert).toMatchTextContent("Algo salió mal");
  await expect.element(alert).toMatchTextContent("2338490562");
  await expect.element(alert).not.toMatchTextContent("postgresql");

  await page.getByRole("button", { name: "Reintentar" }).click();
  expect(retry).toHaveBeenCalledOnce();
});
