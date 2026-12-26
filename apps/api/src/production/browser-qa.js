import { measureFreePage } from "./design/free-quality.js";
import { checkFreeCopy } from "./design/free.js";
import { makeReviewSheet } from "./design/reviewer.js";
import { measureDesign, designChecks } from "./design/quality.js";
import { chromium } from "playwright";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const binaryRoot = fileURLToPath(
  new URL("../../../../.local/browsers/", import.meta.url),
);
// Use rendered geometry, independent of the requested CSS and model output.
export function serviceLayout(boxes) {
  if (boxes.length !== 3 || boxes.some((b) => !(b.width > 0 && b.height > 0)))
    return "unknown";
  const aligned = (axis, size, other) =>
    boxes
      .slice(1)
      .every(
        (b, i) =>
          Math.abs(b[other] - boxes[0][other]) <= 2 &&
          b[axis] >= boxes[i][axis] + boxes[i][size] - 1,
      );
  if (aligned("x", "width", "y")) return "columns";
  if (aligned("y", "height", "x")) return "rows";
  return "unknown";
}

export async function inspectWebsite(
  url,
  directory,
  brief,
  { signal, originalConcept } = {},
) {
  const qa = path.join(directory, "qa");
  await mkdir(qa, { recursive: true, mode: 0o700 });
  const executable = chromium
    .executablePath()
    .replace(/.*[\\/]ms-playwright[\\/]/, binaryRoot);
  // No generated Node code is executed: generated JavaScript runs only in Chromium's renderer sandbox.
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_BROWSERS_PATH
      ? undefined
      : executable,
    headless: true,
    chromiumSandbox: true,
    env: { PATH: "/usr/bin:/bin", LANG: "en_US.UTF-8", TMPDIR: directory },
    timeout: 15000,
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--disable-extensions",
      "--disable-default-apps",
      "--no-first-run",
    ],
  });
  const timeout = setTimeout(() => void browser.close(), 60000),
    abort = () => void browser.close();
  signal?.addEventListener("abort", abort, { once: true });
  const failures = [],
    checks = [],
    blocked = [],
    errors = [];
  const prefix = new URL(".", url).href;
  try {
    const context = await browser.newContext({
      acceptDownloads: false,
      serviceWorkers: "block",
      viewport: { width: 1440, height: 1000 },
    });
    await context.route("**/*", (route) => {
      const target = route.request().url();
      if (target.startsWith(prefix)) return route.continue();
      if (!target.endsWith("/favicon.ico")) blocked.push(target.slice(0, 200));
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 500)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 500));
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: 12000 });
    const check = (name, passed, detail) => {
      checks.push({ name, passed, detail });
      if (!passed) failures.push({ name, detail });
    };
    if (brief.id === "design") {
      const descriptions = await page
        .locator("#services article p")
        .allTextContents();
      check(
        "service-copy",
        descriptions.length === 3 &&
          new Set(descriptions).size === 3 &&
          descriptions.every(
            (copy, i) =>
              copy.trim().split(/\s+/).length >= 6 &&
              copy.trim().toLowerCase() !== brief.services[i].toLowerCase(),
          ),
        "Each service needs a distinct sentence explaining what the customer receives.",
      );
      for (const width of [1440, 820, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const metrics = await page.evaluate(measureDesign);
        designChecks(metrics, (name, passed, value) =>
          check(name, passed, { width, value }),
        );
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    if (brief.id === "free") {
      const visible = await page.locator("body").innerText();
      const normalize = (x) => x.toLowerCase().replace(/\s+/g, " ").trim();
      const contains = (value) => normalize(visible).includes(normalize(value));
      check(
        "free-content",
        [brief.name, ...brief.services].every(contains) &&
          (await page.locator('a[href="#contact"]:not(nav a)').count()) > 0,
      );
      check(
        "free-copy",
        checkFreeCopy(visible, brief) &&
          Object.values(brief.copy ?? {}).every(contains),
      );
      for (const width of [1440, 820, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const metrics = await page.evaluate(measureFreePage);
        check(
          "free-layout",
          !metrics.wrap &&
            !metrics.contrast.length &&
            !metrics.overflow &&
            metrics.heading &&
            metrics.contact &&
            !metrics.small.length &&
            (brief.image === "none" || metrics.photo),
          metrics,
        );
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    const h1 = await page.locator("h1").allTextContents();
    check(
      "brief-headline",
      h1.length === 1 && h1[0].trim() === brief.headline,
      { expected: brief.headline, actual: h1 },
    );
    check(
      "synthetic-disclosure",
      /fictief|synthetisch/i.test(await page.locator("body").innerText()),
    );
    const anchors = await page.locator("a[href]").evaluateAll((links) =>
      links.map((a) => ({
        href: a.getAttribute("href"),
        exists: a.getAttribute("href")?.startsWith("#")
          ? !!document.getElementById(a.getAttribute("href").slice(1))
          : false,
      })),
    );
    check(
      "safe-working-navigation",
      anchors.length >= 3 && anchors.every((a) => a.exists),
      anchors,
    );
    for (const id of brief.sections)
      check("section-" + id, (await page.locator("#" + id).count()) === 1);
    if (brief.serviceHeadings) {
      for (const service of brief.services) {
        const heading = page
          .locator("#services")
          .getByRole("heading", { name: service, level: 3, exact: true });
        check(
          "service-heading-" + service,
          (await heading.count()) === 1 && (await heading.isVisible()),
        );
      }
    }
    const form = page.getByTestId("contact-form");
    await form.locator("button[type=submit]").click({ timeout: 3000 });
    check(
      "invalid-form-error",
      await page.getByTestId("form-error").isVisible(),
    );
    await form.locator("input[name=name]").fill("Fictieve tester");
    await form.locator("input[name=email]").fill("qa@example.invalid");
    await form
      .locator("textarea[name=message]")
      .fill("Een volledig synthetische testaanvraag voor deze productieproef.");
    await form.locator("button[type=submit]").click();
    check(
      "local-form-result",
      (await page.getByTestId("form-result").isVisible()) &&
        /niets(?:\s+is)?\s+verzonden/i.test(
          await page.getByTestId("form-result").innerText(),
        ),
    );
    check("stale-form-error", await page.getByTestId("form-error").isHidden());
    await form.locator("input[name=email]").fill("invalid");
    await form.locator("button[type=submit]").click();
    check(
      "stale-form-result",
      (await page.getByTestId("form-result").isHidden()) &&
        (await page.getByTestId("form-error").isVisible()),
    );
    if (brief.quoteBase) {
      const total = page.getByTestId("quote-total");
      for (const [service, rate] of [
        ["website", brief.quoteBase],
        ["automation", 950],
      ]) {
        await page.getByTestId("quote-service").selectOption(service);
        for (const [units, support] of [
          [1, false],
          [2, true],
          [2, false],
          [10, true],
        ]) {
          await page.getByTestId("quote-units").fill(String(units));
          await page.getByTestId("quote-support").setChecked(support);
          await page.getByTestId("quote-calculate").click();
          const expected = rate * units + (support ? 120 : 0);
          const actual = await total.innerText();
          const amounts = actual.match(/[-+−]?\s*\d+(?:[.,\s]\d+)*/gu) || [];
          const amount = amounts[0]
            ?.trim()
            .replace(/([.,]00)$/, "")
            .replace(/[.,\s](?=\d{3}$)/, "");
          check(
            `quote-${service}-${units}-${support ? "support" : "base"}`,
            (await total.isVisible()) &&
              amounts.length === 1 &&
              amount === String(expected),
            { expected, actual },
          );
        }
      }
    }
    check(
      "desktop-no-overflow",
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (
      brief.id === "design" ||
      brief.id === "free" ||
      brief.designKit === "seasonal"
    )
      await page.reload({ waitUntil: "load" });
    const actionCenter = () =>
      page
        .locator(
          brief.id === "free"
            ? 'a[href="#contact"]:not(nav a)'
            : ".hero .action",
        )
        .first()
        .evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return [
            rect.left + scrollX + rect.width / 2,
            rect.top + scrollY + rect.height / 2,
            Math.round(rect.width),
            Math.round(rect.height),
          ];
        });
    const centers =
      brief.visualReview && !failures.length ? [await actionCenter()] : [];
    let services;
    if (brief.compareConcepts) {
      const boxes = await page
        .locator("#services article")
        .evaluateAll((nodes) =>
          nodes.map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return { x: x + scrollX, y: y + scrollY, width, height };
          }),
        );
      const layout = serviceLayout(boxes);
      check("desktop-service-layout", layout !== "unknown", layout);
      if (layout !== "unknown") {
        const top = Math.max(
          0,
          Math.floor(Math.min(...boxes.map((b) => b.y))) - 12,
        );
        services = {
          layout,
          top,
          height:
            Math.ceil(Math.max(...boxes.map((b) => b.y + b.height))) - top + 12,
        };
      }
    }
    await page.screenshot({
      path: path.join(qa, "desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url, { waitUntil: "networkidle", timeout: 10000 });
    if (brief.designKit === "seasonal") {
      const photo = page.locator("figure img");
      check(
        "dish-loaded",
        (await photo.isVisible()) &&
          (await photo.evaluate((img) => img.naturalWidth >= 1000)),
      );
      const courses = page.locator("#menu dd");
      const minimum = brief.mobileMenuSize || 16;
      check(
        "mobile-menu-readability",
        (await courses.count()) === 4 &&
          (await courses.evaluateAll(
            (items, size) =>
              items.every(
                (item) =>
                  item.offsetHeight &&
                  parseFloat(getComputedStyle(item).fontSize) >= size,
              ),
            minimum,
          )),
      );
      await page.locator(".intro .cta").click();
      check(
        "reservation-link",
        new URL(page.url()).hash === "#contact" &&
          (await page.getByTestId("contact-form").isVisible()),
      );
      await page.goto(url, { waitUntil: "load" });
      await page.screenshot({
        path: path.join(qa, "mobile.png"),
        fullPage: true,
      });
    }
    if (brief.id === "design" || brief.id === "free")
      await page.screenshot({
        path: path.join(qa, "mobile.png"),
        fullPage: true,
      });
    if (brief.visualReview && !failures.length)
      centers.push(await actionCenter());
    const toggle = page.getByTestId("menu-toggle");
    await toggle.click({ timeout: 3000 });
    check(
      "mobile-menu",
      (await toggle.getAttribute("aria-expanded")) === "true" &&
        (await page.getByTestId("primary-nav").isVisible()) &&
        (await page
          .getByTestId("primary-nav")
          .locator("a")
          .first()
          .isVisible()),
    );
    check(
      "mobile-no-overflow",
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    check(
      "input-labels",
      await page
        .locator("input:not([type=hidden]),textarea,select")
        .evaluateAll((elements) =>
          elements.every(
            (e) =>
              e.labels?.length ||
              e.getAttribute("aria-label") ||
              e.getAttribute("aria-labelledby"),
          ),
        ),
    );
    check(
      "images-have-alt",
      await page
        .locator("img")
        .evaluateAll((images) => images.every((i) => i.hasAttribute("alt"))),
    );
    if (
      brief.id !== "design" &&
      brief.id !== "free" &&
      brief.designKit !== "seasonal"
    )
      await page.screenshot({
        path: path.join(qa, "mobile.png"),
        fullPage: true,
      });
    check("no-runtime-errors", errors.length === 0, errors);
    check("no-external-network", blocked.length === 0, blocked);
    const timing = await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      return n
        ? {
            domContentLoadedMs: n.domContentLoadedEventEnd,
            loadMs: n.loadEventEnd,
          }
        : null;
    });
    if (brief.visualReview && failures.length === 0)
      await makeReviewSheet(browser, qa, centers, services, originalConcept);
    const result = {
      passed: failures.length === 0,
      checks,
      failures,
      timing,
      ...(services && { serviceLayout: services.layout }),
      ...(brief.visualReview && {
        buttonSizes: centers.map(([, , width, height]) => ({ width, height })),
      }),
      screenshots: ["qa/desktop.png", "qa/mobile.png"],
      scope:
        "platform-run Chromium functional checks at 1440/390px; no aesthetic score, WCAG certification or production-network performance claim",
    };
    await writeFile(
      path.join(qa, "report.json"),
      JSON.stringify(result, null, 2),
    );
    return result;
  } catch (error) {
    const result = {
      passed: false,
      checks,
      failures: [
        ...failures,
        {
          name: "browser-execution",
          detail: String(error.message).slice(0, 800),
        },
      ],
      errors,
      blocked,
    };
    await writeFile(
      path.join(qa, "report.json"),
      JSON.stringify(result, null, 2),
    );
    return result;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
    await browser.close();
  }
}
