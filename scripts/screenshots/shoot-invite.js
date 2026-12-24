// Screenshots of an organizer inviting someone to propose a session, for the
// inviting speakers guide (src/content/docs/invite-speakers.md). The
// organizer and the person invited are invented.
const { BASE, band, openForShots, signIn } = require("./lib");

const NAME = "Sam Tuple";
const EMAIL = "sam.tuple@example.org";
const MESSAGE =
  "Hi Sam! Your write-up on retiring old Python versions helped my own project. " +
  "Would you propose a 15 minute talk about it for the summit?";

(async () => {
  const { browser, page } = await openForShots();
  await signIn(page, "demo_organizer");
  await page.goto(BASE + "/speakers/presenters/");
  await page.getByRole("link", { name: "New presenter" }).click();
  await page.getByLabel("Display name").fill(NAME);
  await page.getByLabel("Email", { exact: false }).first().fill(EMAIL);
  await page.getByRole("button", { name: "Save", exact: true }).click();

  // The invitation, written, with the email preview under it.
  const heading = page.getByRole("heading", { level: 1, name: NAME });
  await heading.waitFor();
  const card = page.locator(".card", { has: page.locator('form[id^="invite-form"]') });
  await card.locator('textarea[name="message_md"]').fill(MESSAGE);
  await card.locator(".invitation-preview-note", { hasText: "Your write-up" }).waitFor();
  const send = card.getByRole("button", { name: "Send", exact: true });
  await band(page, card, send, "invite-speakers/send-invitation.png", { across: card, padBottom: 12 });
  // The preview down to the message: the links under it are this instance's.
  const note = card.locator(".invitation-preview-note");
  await band(page, card.getByText("Email preview"), note, "invite-speakers/email-preview.png", {
    across: card,
    pad: 6,
    padBottom: 0,
  });

  // After sending: where the invitation stands.
  await send.click();
  await page.getByText("not yet accepted").waitFor();
  const status = page.locator(".card", { hasText: "not yet accepted" });
  await band(page, status, status, "invite-speakers/invitation-sent.png", { across: status });
  await browser.close();
})().catch((error) => {
  console.error("FAILED", error.message);
  process.exit(1);
});
