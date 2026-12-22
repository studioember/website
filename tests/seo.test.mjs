import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("built SEO describes only current services and each page has its own canonical", () => {
  const html = read("output/site/index.html");
  assert.match(
    html,
    /<title>Small Business Technology Consulting and Custom Software \| Studio Ember<\/title>/,
  );
  assert.match(html, /rel="canonical" href="https:\/\/studioember.com\/"/);
  const structured = JSON.parse(
    html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
  );
  const services = structured["@graph"].filter(
    (item) => item["@type"] === "Service",
  );
  assert.deepEqual(
    services.map((service) => service.name),
    [
      "Technology consulting",
      "Workflow automation",
      "Custom software development",
    ],
  );
  assert.ok(
    services.every((service) => service.url === "https://studioember.com/"),
  );
  const sitemap = read("output/site/sitemap.xml");
  assert.equal((sitemap.match(/<loc>/g) || []).length, 2);
  assert.ok(sitemap.includes("<loc>https://studioember.com/</loc>"));
  assert.ok(
    read("output/site/robots.txt").includes(
      "Sitemap: https://studioember.com/sitemap.xml",
    ),
  );
});

test("every published page has unique metadata, one H1, and consistent social URLs", () => {
  const titles = new Set(),
    descriptions = new Set();
  const routes = JSON.parse(read("_data/routes.json"));
  for (const { url } of routes) {
    const html = read(`output/site${url}index.html`);
    const title = html.match(/<title>([\s\S]*?)<\/title>/)[1].trim();
    const description = html.match(/name="description"\s+content="([^"]+)"/)[1];
    assert.ok(!titles.has(title));
    titles.add(title);
    assert.ok(!descriptions.has(description));
    descriptions.add(description);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, url);
    assert.ok(!html.includes("noindex"));
    assert.match(
      html,
      new RegExp(
        `property="og:url"\\s+content="https://studioember.com${url}"`,
      ),
    );
    const graph = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    )["@graph"];
    const page = graph.find((node) =>
      [node["@type"]].flat().includes("WebPage"),
    );
    assert.equal(page.name, title.replaceAll("&amp;", "&"));
    if (url !== "/") {
      const breadcrumb = graph.find(
        (node) => node["@type"] === "BreadcrumbList",
      );
      assert.equal(page.breadcrumb["@id"], breadcrumb["@id"]);
      assert.equal(
        breadcrumb.itemListElement[1].item,
        `https://studioember.com${url}`,
      );
      assert.match(html, /aria-label="Breadcrumb"/);
    }
    assert.equal(page.url, `https://studioember.com${url}`);
    if (url === "/about/") {
      const person = graph.find((node) => node["@type"] === "Person");
      assert.equal(person.name, "Nathan Grey");
      assert.equal(page.mainEntity["@id"], person["@id"]);
    }
    assert.doesNotMatch(
      JSON.stringify(graph),
      /AggregateRating|Review|priceCurrency|Offer|LocalBusiness/,
    );
  }
});

test("crawlable internal links and fragment targets resolve across the published site", () => {
  const routes = JSON.parse(read("_data/routes.json")).map(
    (route) => route.url,
  );
  for (const route of routes) {
    const html = read(`output/site${route}index.html`);
    for (const match of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
      const href = match[1];
      if (!href.startsWith("/") && !href.startsWith("#")) continue;
      const target = new URL(href, `https://studioember.com${route}`);
      assert.ok(
        routes.includes(target.pathname),
        `${route} links to unpublished ${href}`,
      );
      if (target.hash) {
        assert.ok(
          read(`output/site${target.pathname}index.html`).includes(
            `id="${target.hash.slice(1)}"`,
          ),
          `Missing ${href}`,
        );
      }
    }
  }
});
