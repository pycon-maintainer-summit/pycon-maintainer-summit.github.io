// Screenshots of adding a co-presenter to a proposal already sent, for the
// CFP guide. Runs after shoot-cfp.js, which sends the proposal. Cancels the
// invitation at the end, so it leaves the proposal as it found it.
const { BASE, band, clearMail, invitationLink, mail, openForShots, signIn } = require("./lib");

const NAME = "Juno Kwargs";
const EMAIL = "juno.kwargs@example.org";

(async () => {
  const { browser, page } = await openForShots();
  await clearMail();
  await signIn(page, "new_speaker");
  await page.goto(BASE + "/speakers/proposals/");
  await page.getByRole("link", { name: "Edit", exact: true }).first().click();

  // The Co-presenters tab, filled in.
  await page.getByRole("tab", { name: "Co-presenters" }).click();
  const heading = page.getByRole("heading", { level: 1 });
  const panel = page.locator("#tab-co-presenters");
  const tabs = page.locator("#session-tabs");
  await panel.getByLabel("Name").fill(NAME);
  await panel.getByLabel("Email address").fill(EMAIL);
  const send = panel.getByRole("button", { name: "Send the invitation" });
  await band(page, heading, send, "cfp-guide/co-presenters-tab.png", { padBottom: 32, across: tabs });

  // After sending: Invited, with Cancel beside it.
  await send.click();
  const cancel = panel.getByRole("button", { name: /Cancel the invitation/ });
  await cancel.waitFor();
  await band(page, tabs, panel.locator("ul.list-group"), "cfp-guide/co-presenter-invited.png", {
    across: tabs,
    padBottom: 12,
  });

  // What the co-presenter sees when they open the link in the email.
  const invitation = await mail(EMAIL, /invited/i);
  const guest = await (await browser.newContext({
    viewport: page.viewportSize(), deviceScaleFactor: 2, locale: "en-US",
  })).newPage();
  await guest.goto(invitationLink(invitation));
  await band(
    guest,
    guest.getByRole("heading", { level: 1 }),
    guest.getByText(/Accepting signs you in/),
    "cfp-guide/co-presenter-invitation.png",
  );

  await cancel.click();
  await cancel.waitFor({ state: "detached" });
  await browser.close();
})().catch((error) => {
  console.error("FAILED", error.message);
  process.exit(1);
});
