# Screenshots and videos

Takes the screenshots shown in the
[CFP guide](../../src/content/docs/cfp-guide.md) and in
[Inviting Someone to Propose](../../src/content/docs/invite-speakers.md), and
records a video for each. In `cfp-guide/`:

| Screenshot | What it shows |
|---|---|
| `propose-signed-out.png` | The proposal page before signing in |
| `about-you.png` | The About you part of the form, filled in |
| `your-session.png` | The Your session part, filled in for a lightning talk |
| `co-presenters-form.png` | The Co-presenters part of the form, filled in |
| `my-proposals.png` | My proposals after sending, pending review |
| `co-presenters-tab.png` | Adding a co-presenter to a proposal already sent |
| `co-presenter-invited.png` | The co-presenter listed as Invited |
| `co-presenter-invitation.png` | The invitation page the co-presenter sees |

In `invite-speakers/`:

| Screenshot | What it shows |
|---|---|
| `send-invitation.png` | The invitation form on a presenter's page |
| `email-preview.png` | The preview of the email, with the personal message |
| `invitation-sent.png` | The presenter's page after sending |

They are written to `public/images/docs/` and committed. Take them
again whenever the form changes: a new Flashlights release on the summit's
instance, or a change to the edition's speaker settings or proposal
questions.

## How it works

The screenshots come from the summit's own Flashlights instance, run
locally: the image its repository builds (the pinned core plus the summit's
logo), loaded with the summit preset. `cfp_open.py` then opens the 2027 call
for proposals the way the live instance has it: Talk (15 minutes) and
Lightning talk (5 minutes) open, no prerequisites or language, and the two
link questions. `shoot-cfp.js` signs in as `new_speaker`, fills the form in
as an invented speaker and project, sends it, and crops each part of the
page with Playwright. `shoot-co-presenter.js` then invites a co-presenter to
that proposal, and `shoot-invite.js` signs in as `demo_organizer`, an
invented organizer, and invites someone to propose. `lib.js` holds what the scripts share.

It runs as its own compose project, `summit-screenshots`, on
<http://127.0.0.1:8017/> (maildev on 9017), so it does not touch a summit
instance you run with `make up` on 8007. Every run starts from an empty
database and removes it at the end.

## What you need

- Docker, Node.js, `ffmpeg`, and a checkout of the summit's Flashlights repository
  (default `~/github/pycon-maintainer-summit/flashlights`; set
  `SUMMIT_FLASHLIGHTS` for another path). Check out the commit the live
  instance runs, usually `origin/main`.
- A Chromium for Playwright: `npm install`, then
  `npx playwright-core install chromium-headless-shell`, in this folder, once.
  Use `playwright-core`, not `playwright`: that is the package the lockfile
  pins, so the browser it downloads is the one the script expects.

## Run it

From the repository root:

```
scripts/screenshots/run.sh          # the screenshots
scripts/screenshots/run.sh video    # the videos
scripts/screenshots/run.sh up       # only the instance, left running
```

`up` is for working on a script: start the instance, then run the script on
its own with `node`. The next `run.sh` replaces the instance.

## The videos

| Video | What it shows | Script | Length setting |
|---|---|---|---|
| `co-presenter.mp4` | A speaker adds a co-presenter to a proposal already sent, and the co-presenter accepts | `rec-co-presenter.js` | `CO_PRESENTER_END` |
| `invite.mp4` | An organizer invites someone to propose, and they accept | `rec-invite.js` | `INVITE_END` |

They are written to `public/videos/docs/`, each with a poster image, and
committed: the guides play them from the site. They are silent, with a drawn cursor and a caption for
each step.

To fit a narration, set each `clock.at(...)` in the script to the second
that step is spoken, set the length setting to the length of the audio in
seconds, record again, and join the two:

```
ffmpeg -i public/videos/docs/invite.mp4 -i narration.m4a \
  -map 0:v -map 1:a -c:v copy -c:a aac invite-narrated.mp4
```

Then put the narrated file in place of the silent one.

A step that runs later than its time prints `late by ...`.

## Keeping it true

`cfp_open.py` is the only place the form's settings are written down. When
the instance's Speaker settings or Proposal questions change, change it to
match, then run the script again. The people in the screenshots are
invented: Alex Rivera, Juno Kwargs, Sam Tuple and Robin Lambda do not exist.
