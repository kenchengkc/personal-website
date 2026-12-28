import { expect, test } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".ruler-milestone")).toHaveCount(6);
});

test("the gallery leads directly into education and headings stay closer to their content", async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 721, 720, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const spacing = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const gap = (above: string, below: string) => box(below).top - box(above).bottom;
      return {
        afterGallery: gap("#portfolio-work", "#columbia"),
        beforeDegree: box(".columbia-heading").top - box("#columbia").top,
        beforeCourses: gap(".columbia-honor p", ".coursework-label"),
        afterLabel: gap(".coursework-label", ".coursework-list"),
        sections: ["#skills", "#writing", "#contact"].map(section => {
          const heading = section + " h2";
          return {
            section,
            above: box(heading).top - box(section).top,
            below: gap(heading, section === "#skills" ? "#skill-groups" : heading + " + *"),
          };
        }),
      };
    });
    expect(spacing.afterGallery, `gallery at ${width}px`).toBeGreaterThan(0);
    expect(spacing.afterGallery, `gallery at ${width}px`).toBeLessThanOrEqual(spacing.beforeDegree);
    expect(spacing.beforeCourses, `coursework at ${width}px`).toBeGreaterThan(spacing.afterLabel);
    for (const { section, above, below } of spacing.sections) {
      expect(above, `${section} at ${width}px`).toBeGreaterThan(below);
      expect(below, `${section} at ${width}px`).toBeGreaterThan(0);
    }
  }
});

test("the sidebar only mounts on desktop homepage views", async ({ page }) => {
  const ruler = page.locator(".scroll-ruler");
  await page.setViewportSize({ width: 980, height: 800 });
  await expect(ruler).toHaveCount(0);
  await page.setViewportSize({ width: 981, height: 800 });
  await expect(ruler).toBeVisible();
  await ruler.getByRole("button", { name: "Contact" }).click();
  await expect(ruler.locator("[aria-current]")).toContainText("Contact");

  await page.goto("/projects/aster");
  await expect(ruler).toHaveCount(0);
  await page.getByRole("link", { name: "Back to research" }).click();
  await expect(ruler.locator("[aria-current]")).toContainText("Portfolio");
});

test("sidebar labels remain separated when hovered, including on short screens", async ({ page }) => {
  for (const height of [1800, 1000, 650, 500]) {
    await page.setViewportSize({ width: 1440, height });
    await page.locator(".scroll-ruler").hover();
    const boxes = await page.locator(".ruler-milestone").evaluateAll(elements =>
      elements.map(element => {
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, left: rect.left };
      }),
    );
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom);
    }
    expect(new Set(boxes.map(box => box.left)).size).toBe(1);
    expect(boxes.at(-1)!.bottom).toBeLessThan(height);
  }
});

test("section stops share the arrow's scroll scale and Contact reaches the bottom", async ({ page }) => {
  const sections = await page.locator("[data-scroll-section]").evaluateAll(elements => elements.map(element => (element as HTMLElement).dataset.scrollLabel!));
  for (const label of sections) {
    await page.locator(`[data-scroll-label="${label}"]`).evaluate(element => element.scrollIntoView({ behavior: "instant" }));
    await expect.poll(() => page.locator(`.ruler-stop[data-label="${label}"]`).evaluate(element => {
      const stop = element.getBoundingClientRect();
      const arrow = document.querySelector(".ruler-marker")!.getBoundingClientRect();
      return Math.abs(stop.top + stop.height / 2 - arrow.top - arrow.height / 2);
    })).toBeLessThan(1);
  }
  const contact = page.locator(".ruler-milestone").filter({ hasText: "Contact" });
  await expect(contact).toHaveAttribute("aria-current", "location");
  expect(await contact.evaluate(element => {
    const button = element.getBoundingClientRect();
    const arrow = document.querySelector(".ruler-marker")!.getBoundingClientRect();
    return Math.abs(button.top + button.height / 2 - arrow.top - arrow.height / 2);
  })).toBeLessThan(1);
});

test("choosing a section at the bottom of a tall window keeps the right ruler label", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1800 });
  await page.evaluate(() => document.fonts.ready);
  const ruler = page.getByRole("navigation", { name: "Page sections" });
  const active = ruler.locator("[aria-current]");
  for (const name of ["Contact", "Publications", "Skills", "Publications"]) {
    await ruler.getByRole("button", { name }).click();
    await expect(active).toContainText(name);
    await expect(ruler.locator(".ruler-progress-label")).toContainText("100%");
  }
  await page.evaluate(() => scrollBy({ top: -200, behavior: "instant" }));
  await expect(active).not.toContainText("Publications");
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect(active).toContainText("Contact");
});

test("keyboard activation moves focus from the ruler into the chosen section", async ({ page }) => {
  const ruler = page.getByRole("navigation", { name: "Page sections" });
  await ruler.getByRole("button", { name: "Portfolio" }).press("Enter");
  await expect(page.getByRole("tab", { name: "Work", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Research", exact: true })).toBeFocused();
  await ruler.getByRole("button", { name: "Contact" }).press("Enter");
  await expect(page.locator("#contact h2")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#contact .contact-email")).toBeFocused();
});

test("the gallery has one Portfolio stop across categories and expanded project details", async ({ page }) => {
  await page.locator(".ruler-milestone").filter({ hasText: "Portfolio" }).click();
  await expect(page.locator(".ruler-milestone.is-active")).toContainText("Portfolio");
  await expect.poll(() => page.locator(".portfolio-gallery").evaluate(element => Math.abs(element.getBoundingClientRect().top))).toBeLessThan(2);

  for (const category of ["Research", "Awards", "Work"]) {
    await page.getByRole("tab", { name: category, exact: true }).click();
    await expect(page.locator(".ruler-milestone")).toHaveCount(6);
    await expect(page.locator(".ruler-stop[data-label=WORK]")).toHaveCount(1);
  }
  const initialHeight = await page.locator(".portfolio-gallery").evaluate(element => element.getBoundingClientRect().height);
  await page.locator('.portfolio-entry[data-project="amazon"] .portfolio-details > summary').click();
  await expect.poll(() => page.locator(".portfolio-gallery").evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThan(initialHeight);
  await expect.poll(() => page.locator(".ruler-stop").evaluateAll(elements => {
    const rail = document.querySelector(".ruler-track")!.getBoundingClientRect();
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    return Math.max(...elements.map(element => {
      const section = document.querySelector(`[data-scroll-label="${element.getAttribute("data-label")}"]`)!;
      const expected = Math.min(1, (section.getBoundingClientRect().top + scrollY) / scrollable);
      const stop = element.getBoundingClientRect();
      return Math.abs((stop.top + stop.height / 2 - rail.top) / rail.height - expected);
    }));
  })).toBeLessThan(0.005);
});

test("scroll marker follows the scrollable page, including after layout growth", async ({ page }) => {
  for (const fraction of [0, 0.25, 0.5, 1]) {
    await page.evaluate(fraction => {
      window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * fraction, behavior: "instant" });
    }, fraction);
    await expect.poll(() => page.locator(".ruler-marker").evaluate(element => {
      const marker = element.getBoundingClientRect();
      const rail = document.querySelector(".ruler-track")!.getBoundingClientRect();
      return (marker.top + marker.height / 2 - rail.top) / rail.height;
    })).toBeCloseTo(fraction, 2);
  }
  await page.evaluate(() => {
    const space = document.createElement("div");
    space.style.height = "2000px";
    document.body.append(space);
  });
  await expect.poll(() => page.locator(".ruler-marker").evaluate(element => {
    const marker = element.getBoundingClientRect();
    const rail = document.querySelector(".ruler-track")!.getBoundingClientRect();
    return Math.abs((marker.top + marker.height / 2 - rail.top) / rail.height - scrollY / (document.documentElement.scrollHeight - innerHeight));
  })).toBeLessThan(0.005);
  await expect.poll(() => page.locator(".ruler-stop").evaluateAll(elements => {
    const rail = document.querySelector(".ruler-track")!.getBoundingClientRect();
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    return Math.max(...elements.map(element => {
      const section = document.querySelector(`[data-scroll-label="${element.getAttribute("data-label")}"]`)!;
      const expected = Math.min(1, (section.getBoundingClientRect().top + scrollY) / scrollable);
      const stop = element.getBoundingClientRect();
      return Math.abs((stop.top + stop.height / 2 - rail.top) / rail.height - expected);
    }));
  })).toBeLessThan(0.005);
});


test("homepage sections, columns and footer align and stay clear of the sidebar", async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1280, 1024, 981, 980, 721, 720, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    // Media-query styles settle on the next rendering frame after a resize.
    await expect.poll(() => page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const hero = box("#home");
      const sections = ["#github-activity", ".portfolio-tabs", "#columbia", "#skills", "#writing", "#contact", ".site-footer"];
      const column = box("#portfolio-work .portfolio-entry:nth-child(2)").left;
      const firstCourse = box(".coursework-list li");
      const secondCourse = box(".coursework-list li:nth-child(2)");
      const sidebar = document.querySelector(".scroll-ruler");
      return {
        aligned: sections.every(selector => box(selector).left === hero.left && box(selector).right === hero.right),
        photoAligned: box(".columbia-photo").left === column,
        coursesGrouped: column === hero.left
          ? secondCourse.left === firstCourse.left && secondCourse.top >= firstCourse.bottom
          : secondCourse.top === firstCourse.top && secondCourse.left > firstCourse.right && secondCourse.left < column,
        sidebarClear: !sidebar || box(".portfolio-entry").left > sidebar.getBoundingClientRect().right,
        profileLinks: new Set(Array.from(document.querySelectorAll(".hero-links a"), link => link.getBoundingClientRect().top)).size,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    }), `homepage at ${width}px`).toEqual({
      aligned: true, photoAligned: true, coursesGrouped: true, sidebarClear: true, profileLinks: 1, overflow: false,
    });
  }
});

test("the blog and studies share page edges without clipping navigation", async ({ page }) => {
  for (const path of ["/blog", "/projects/mlflow", "/projects/aster", "/projects/quantiv"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 721, 720, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      const contentWidth = Math.min(1000, width - (width <= 720 ? 40 : 96));
      await expect.poll(() => page.evaluate(() => {
        const { left, right } = document.querySelector("main")!.getBoundingClientRect();
        const nav = document.querySelector("header nav")!;
        return [left, innerWidth - right, nav.scrollWidth <= nav.clientWidth];
      }), `${path} at ${width}px`).toEqual([(width - contentWidth) / 2, (width - contentWidth) / 2, true]);
    }
  }
});
