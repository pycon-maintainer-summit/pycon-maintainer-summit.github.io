// The video: adding a co-presenter to a proposal already sent, and the
// co-presenter accepting. Runs after shoot-cfp.js, which sends the proposal.
// Usage: node rec-co-presenter.js <folder for the recording>
//
// Each clock.at(t) is the second of the video a step happens at. To fit a
// narration, set them to when each step is spoken.
const {
  BASE, PASSWORD, caption, clearMail, click, invitationLink, mail, openForVideo,
  pointAt, showEmail, sleep, startClock, type,
} = require("./lib");

const EMAIL = "juno.kwargs@example.org";
const END = Number(process.env.CO_PRESENTER_END) || 98;

(async () => {
  await clearMail();
  const { browser, context, page } = await openForVideo(process.argv[2] || "out/co-presenter");
  const clock = startClock();
  const say = (text) => caption(page, text);
  const button = (name) => page.getByRole("button", { name });

  // Alex signs in and opens the proposal.
  await page.goto(BASE + "/accounts/login/");
  await say("Presenting with someone? Sign in to add them to your proposal");
  await clock.at(5);
  await type(page, page.locator('input[name="login"]'), "new_speaker");
  await type(page, page.locator('input[name="password"]'), PASSWORD);
  await click(page, button("Sign in"));

  await page.getByRole("heading", { name: "My proposals", level: 1 }).waitFor();
  await say("On My proposals, choose Edit");
  await clock.at(14);
  await click(page, page.getByRole("link", { name: "Edit", exact: true }).first());

  await say("Open the Co-presenters tab");
  await clock.at(19);
  await click(page, page.getByRole("tab", { name: "Co-presenters" }));

  await say("Give their name and email address");
  const panel = page.locator("#tab-co-presenters");
  await clock.at(23);
  await type(page, panel.getByLabel("Name"), "Juno Kwargs");
  await type(page, panel.getByLabel("Email address"), EMAIL);

  await say("Send the invitation. They get an email straight away");
  await clock.at(33);
  await click(page, button("Send the invitation"));

  const cancel = button(/Cancel the invitation/);
  await cancel.waitFor();
  await say("They show as Invited until they answer");
  await clock.at(43);
  await say("Wrong address? Cancel the invitation, then send a new one");
  await pointAt(page, cancel);

  // Juno, who has no account yet, gets the email.
  const invitation = await mail(EMAIL, /invited/i);
  await clock.at(51);
  await context.clearCookies();
  await showEmail(page, invitation);
  await say("Your co-presenter gets this email, with a personal link");
  await clock.at(58);
  await pointAt(page, page.getByRole("link", { name: "Accept or decline the invitation" }));
  await sleep(1200);

  await page.goto(invitationLink(invitation));
  await say("They read what the proposal is about, then accept or decline");
  await clock.at(68);
  await click(page, button("Accept the invitation"));

  await page.locator('input[name="coc_agreement"]').waitFor();
  await say("The first time, they agree to the code of conduct and the terms");
  await clock.at(74);
  await click(page, page.locator('input[name="coc_agreement"]'), { pause: 400 });
  await click(page, page.locator('input[name="tos_agreement"]'), { pause: 400 });
  await clock.at(80);
  await click(page, page.locator('form:has(input[name="coc_agreement"]) button[type="submit"]'));

  await say("Now they are on the proposal, and can read and edit it too");
  await clock.at(89);
  await click(page, page.getByRole("tab", { name: "Co-presenters" }));
  await say("Both of you see them as Accepted");
  await clock.at(END);

  const video = page.video();
  await context.close();
  console.log("recorded", await video.path());
  await browser.close();
})().catch((error) => {
  console.error("FAILED", error.message);
  process.exit(1);
});
