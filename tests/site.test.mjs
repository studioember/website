import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const built = (path) =>
  readFileSync(new URL(`../output/site/${path}`, import.meta.url), "utf8");

const routes = ["", "about/"];

test("publishes the intended routes with individual canonical URLs", () => {
  const sitemap = built("sitemap.xml");
  for (const route of routes) {
    const html = built(`${route}index.html`);
    const url = `https://studioember.com/${route}`;
    assert.match(html, new RegExp(`rel="canonical" href="${url}"`));
    assert.ok(sitemap.includes(`<loc>${url}</loc>`));
    assert.match(html, /<title>[^<]+<\/title>/);
  }
  assert.equal((sitemap.match(/<loc>/g) || []).length, routes.length);
});

test("retired service pages redirect to the homepage and stay out of search", () => {
  for (const slug of [
    "planning",
    "implementation",
    "deliverables",
    "kubernetes-consulting",
  ]) {
    const html = built(slug + "/index.html");
    assert.match(html, /http-equiv="refresh" content="0; url=\/"/);
    assert.match(html, /content="noindex"/);
    assert.doesNotMatch(built("sitemap.xml"), new RegExp(slug));
  }
});

test("all 38 paths have distinct recommendations and a fallback choice", () => {
  const guide = JSON.parse(
    readFileSync(new URL("../_data/guide.json", import.meta.url)),
  );
  const html = built("index.html");
  assert.deepEqual(
    guide.map((b) => b.choices.length),
    [6, 6, 6, 7, 6, 7],
  );
  assert.equal((html.match(/data-heading=/g) || []).length, 38);
  const headings = new Set(),
    recommendations = new Set();
  for (const { label, question, choices } of guide) {
    assert.ok(html.includes(label));
    assert.ok(html.includes(question));
    assert.equal(choices.at(-1)[0], "Something else");
    assert.equal(new Set(choices.map((c) => c[0])).size, choices.length);
    for (const [answer, heading, advice] of choices) {
      assert.ok(answer && heading && advice);
      assert.ok(html.includes('data-heading="' + heading + '"'));
      headings.add(heading);
      recommendations.add(advice);
    }
  }
  assert.equal(headings.size, 38);
  assert.equal(recommendations.size, 38);
});

test("published pages offer contextual email links with no visitor data", () => {
  for (const route of routes) {
    const inquiry = "General question";
    const html = built(`${route}index.html`);
    const links = [...html.matchAll(/href="(mailto:[^"]+)"/g)].map(
      (match) => new URL(match[1].replaceAll("&amp;", "&")),
    );
    assert.ok(links.length > 0, `${route || "home"} has an email link`);
    const contextual = links.find((link) =>
      link.searchParams.get("subject")?.includes(inquiry),
    );
    assert.ok(contextual, `${route || "home"} has a ${inquiry} link`);
    assert.equal(contextual.pathname, "contact@studioember.com");
    assert.match(contextual.searchParams.get("body"), /My question:\n/);
    assert.ok(
      contextual.searchParams
        .get("body")
        .includes(`https://studioember.com/${route}`),
    );
    assert.doesNotMatch(contextual.href, /utm_|email=|referrer=/i);
  }
});

test("both pages identify the founder and offer inline and direct scheduling", () => {
  for (const route of routes) {
    const html = built(route + "index.html");
    assert.match(html, /Nathan Grey/);
    assert.match(html, /data-booking/);
    assert.match(html, /id="my-cal-inline-studioember"/);
    assert.match(
      html,
      /href="https:\/\/cal.com\/nathan-grey\/studioember"\s+data-fallback/,
    );
  }
});

test("retired prices and routes are absent from the published site", () => {
  const html = routes.map((route) => built(`${route}index.html`)).join("\n");
  assert.doesNotMatch(
    html,
    /data-configurator|\$\s*[\d,]+|EXAMPLE PLACEHOLDER/,
  );
  assert.doesNotMatch(built("sitemap.xml"), /cloud-sovereignty|\/services\//);
});
