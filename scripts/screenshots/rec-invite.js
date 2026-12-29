// The video: an organizer invites someone to propose a session, and the
// person invited accepts and lands on the proposal form.
// Usage: node rec-invite.js <folder for the recording>
//
// Each clock.at(t) is the second of the video a step happens at. To fit a
// narration, set them to when each step is spoken.
const {
  BASE, PASSWORD, caption, clearMail, click, invitationLink, mail, openForVideo,
  pointAt, showEmail, sleep, startClock, type,
} = require("./lib");

const NAME = "Sam Tuple";
const EMAIL = "sam.tuple@example.org";
const MESSAGE =
  "Hi Sam! Your write-up on retiring old Python versions helped my own project. " +
  "Would you propose a 15 minute talk about it?";
const END = Number(process.env.INVITE_END) || 112;

(async () => {
  await clearMail();
  const { browser, context, page } = await openForVideo(process.argv[2] || "out/invite");
  const clock = startClock();
  const say = (text) => caption(page, text);
  const button = (name) => page.getByRole("button", { name, exact: true });

  // The organizer adds the person.
  await page.goto(BASE + "/accounts/login/");
  await say("Organizers: invite someone to propose a session");
  await clock.at(4);
  await type(page, page.locator('input[name="login"]'), "demo_organizer");
  await type(page, page.locator('input[name="password"]'), PASSWORD);
  await click(page, button("Sign in"));

  await page.getByRole("heading", { name: "Organizer dashboard" }).waitFor();
  await say("Under Speakers, open Presenters");
  await clock.at(13);
  await click(page, page.getByRole("link", { name: "Presenters", exact: true }).first());
  await say("Check they are not listed yet, then choose New presenter");
  await clock.at(20);
  await click(page, page.getByRole("link", { name: "New presenter" }));

  await say("Only a name and an email address are required");
  await clock.at(25);
  await type(page, page.getByLabel("Display name"), NAME);
  await type(page, page.locator('input[name="email"]'), EMAIL);
  await clock.at(34);
  await click(page, button("Save"));

  // The invitation.
  const card = page.locator(".card", { has: page.locator('form[id^="invite-form"]') });
  await card.waitFor();
  await say("Keep Invite to on The event in general (to propose a session)");
  await clock.at(38);
  await pointAt(page, card.locator('select[name="session"]'));
  await clock.at(45);
  await say("Say why you are asking them. It goes in the email");
  await type(page, card.locator('textarea[name="message_md"]'), MESSAGE, { delay: 55 });

  const note = card.locator(".invitation-preview-note", { hasText: "talk about it?" });
  await note.waitFor();
  await say("The preview shows the email they will get");
  await note.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
  await clock.at(65);
  await click(page, button("Send"));

  await page.getByText("not yet accepted").waitFor();
  await say("This page shows when they open and answer it");
  await pointAt(page, page.getByText("not yet accepted"));

  // The person invited, who has no account yet.
  const invitation = await mail(EMAIL, /invited/i);
  await clock.at(74);
  await context.clearCookies();
  await showEmail(page, invitation);
  await say("They get your message, with a personal link that works for 14 days");
  await clock.at(81);
  await pointAt(page, page.getByRole("link", { name: "Accept or decline the invitation" }));
  await sleep(1200);

  await page.goto(invitationLink(invitation));
  await say("Accepting signs them in and creates their account");
  await clock.at(88);
  await click(page, button("Accept the invitation"));

  await page.locator('input[name="coc_agreement"]').waitFor();
  await say("The first time, they agree to the code of conduct and the terms");
  await clock.at(93);
  await click(page, page.locator('input[name="coc_agreement"]'), { pause: 400 });
  await click(page, page.locator('input[name="tos_agreement"]'), { pause: 400 });
  await click(page, page.locator('form:has(input[name="coc_agreement"]) button[type="submit"]'));

  await page.getByRole("heading", { name: /Propose a session/ }).waitFor();
  await say("Then the proposal form opens. You review it like any other proposal");
  await clock.at(END);

  const video = page.video();
  await context.close();
  console.log("recorded", await video.path());
  await browser.close();
})().catch((error) => {
  console.error("FAILED", error.message);
  process.exit(1);
});
