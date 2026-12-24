// Screenshots of the proposal form for the CFP guide (src/content/docs/cfp-guide.md).
// Drives a local summit instance seeded by run.sh and writes PNGs to
// public/images/docs/cfp-guide/. The speaker in them is invented.
const { BASE, band, openForShots, signIn } = require("./lib");

(async () => {
  const { browser, page } = await openForShots();

  // Signed out: the form asks you to sign in or create an account.
  await page.goto(BASE + "/speakers/propose/");
  const heading = page.getByRole("heading", { name: /Propose a session/ });
  await band(page, heading, page.getByRole("link", { name: "Sign in", exact: true }).last(), "cfp-guide/propose-signed-out.png");

  await signIn(page, "new_speaker");
  await page.goto(BASE + "/speakers/propose/");

  // About you.
  await page.fill('input[name="you-display_name"]', "Alex Rivera");
  await page.fill('input[name="you-pronouns"]', "they/them");
  await page.fill(
    'textarea[name="you-bio_md"]',
    "Alex maintains a few open source Python packages, reviews pull requests on " +
      "packaging tools, and helps run a local Python user group.",
  );
  await page.fill('input[name="you-location"]', "Portland, Oregon");
  await page.fill('input[name="you-github_username"]', "alexrivera-example");
  const kind = page.locator('select[name$="-kind"]').first();
  const community = await kind.locator("option", { hasText: /community/i }).first().getAttribute("value");
  if (community) await kind.selectOption(community);
  await page.getByPlaceholder("Name", { exact: true }).first().fill("Python user group");
  const aboutYou = page.getByRole("button", { name: "About you" });
  const affiliations = page.getByRole("button", { name: /Add another/ });
  await band(page, aboutYou, affiliations, "cfp-guide/about-you.png");

  // Your session: a Tools Track lightning talk.
  await page.getByLabel(/Lightning talk/).check();
  await page.fill('input[name="session-title"]', "Publishing to PyPI without API tokens");
  await page.fill(
    'textarea[name="session-summary_md"]',
    "Trusted Publishing lets your CI upload releases to PyPI with no long-lived " +
      "token to leak. In five minutes: how it works and how to switch an existing project.",
  );
  await page.fill(
    'textarea[name="session-outline_md"]',
    "1. Why API tokens are a risk\n2. How Trusted Publishing works\n3. Switching your project over",
  );
  await page.fill(
    'textarea[name="session-audience_md"]',
    "Maintainers who publish packages to PyPI, especially those still using an API token in CI.",
  );
  await page.getByLabel("All levels").check();
  await page.getByLabel(/based on/).fill("https://docs.pypi.org/trusted-publishers/");
  const yourSession = page.getByRole("button", { name: "Your session" });
  await band(page, yourSession, page.locator("#propose-your-session"), "cfp-guide/your-session.png", {
    padBottom: 0,
  });

  // Co-presenters: shown filled in, then emptied, so the proposal is sent
  // with nobody on it and shoot-co-presenter.js can add someone afterwards.
  const coPresenters = page.locator("#propose-co-presenters");
  await coPresenters.getByLabel("Name").fill("Juno Kwargs");
  await coPresenters.getByLabel("Email address").fill("juno.kwargs@example.org");
  const send = page.getByRole("button", { name: "Send the proposal" });
  await band(page, page.getByRole("button", { name: "Co-presenters" }), send, "cfp-guide/co-presenters-form.png");
  await coPresenters.getByLabel("Name").fill("");
  await coPresenters.getByLabel("Email address").fill("");

  // After sending: My proposals.
  await send.click();
  await page.waitForURL((url) => url.pathname.includes("proposals"));
  const mine = page.getByRole("heading", { name: "My proposals", level: 1 });
  const withdraw = page.getByRole("link", { name: /Withdraw/ }).first();
  await band(page, mine, withdraw, "cfp-guide/my-proposals.png", {
    pad: 24,
    across: page.locator(".card"),
  });

  await browser.close();
})().catch((error) => {
  console.error("FAILED", error.message.split("\n")[0]);
  process.exit(1);
});
