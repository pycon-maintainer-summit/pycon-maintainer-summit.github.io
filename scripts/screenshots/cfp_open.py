"""Open the 2027 call for proposals the way the live instance has it.

Run inside the summit instance after ``load_preset /community/presets/summit``,
with ``manage.py shell < cfp_open.py`` (run.sh does this). The preset leaves
2027's proposals closed; this opens them with the summit's own form:

- Talk (15 minutes) and Lightning talk (5 minutes, the Tools Track) are the
  only kinds open for proposals;
- prerequisites and language are not asked;
- a proposal's speakers can invite two co-presenters;
- two questions of the summit's own about the session, both links,
  optional, and read only by the organizers and reviewers;
- the summit's intro at the top of the form.

It also adds ``new_speaker``, an account with a verified email address and
no proposals yet, for the screenshots of someone proposing for the first
time, and ``demo_organizer``, an invented member of the Organizers team, so
no real organizer's name is in a screenshot. Password: password123, like
every preset account.

Keep this in step with the instance's Speaker settings and Proposal
questions pages: the screenshots are only as true as this file.

The dates in INTRO are also written in src/content/events/2027-pycon-us.md
(milestones), src/content/docs/cfp-guide.md (Important dates) and the notice
in src/config.ts. Change them together.
"""

from allauth.account.models import EmailAddress
from django.contrib.auth.models import User

from portal.models import Conference
from portal_account.models import PortalProfile
from speakers.models import ProposalQuestion, SessionType, SpeakerSettings
from volunteer.constants import ApplicationStatus
from volunteer.models import Team, VolunteerProfile
from volunteer.permission_presets import ORGANIZERS

YEAR = 2027
OPEN_KINDS = {"TALK": 15, "LIGHTNING": 5}
QUESTIONS = [
    "Links to blog post, articles, etc that the proposed talk will be based on",
    "Links to the slides or videos of your previous presentations",
]

INTRO = """\
We are taking proposals for the PyCon US Maintainer Summit 2027, bringing together maintainers, contributors, researchers, policymakers, and everyone invested in the health and sustainability of the open source Python ecosystem.

Proposals close on **January 16, 2027**, and we will let everyone who proposed know the outcome by **February 1, 2027**.

Two kinds of session are open:

- **Talk**, 15 minutes. An experience, a practice or a lesson others in the community can use. We would love to hear about responsible use of generative AI, developer workflows and tooling, security, community and governance, funding and resources, or anything else about keeping a Python project going.
- **Lightning talk**, 5 minutes, for the Tools Track. Updates or news about your project, tool or initiative: a new release, a feature maintainers should know about, a tool that saves time. Lightning talks run back to back in the Tools Track session.

Read the [call for proposals guide](https://pycon-maintainer-summit.github.io/docs/cfp-guide/) before you submit. You may submit up to three proposals, and you are welcome to propose the same talk you sent to the main PyCon US program.

All sessions are given in person. If you need help getting there, we strongly encourage you to apply for a PyCon US travel grant early.
"""

edition = Conference.objects.get(year=YEAR)

types = SessionType.objects.filter(conference=edition)
types.update(open_for_proposals=False)
for code, minutes in OPEN_KINDS.items():
    opened = types.filter(code=code).update(
        open_for_proposals=True, default_duration_minutes=minutes
    )
    # update() on no rows is not an error; a preset that renames a kind
    # would otherwise leave it closed without a word.
    if opened != 1:
        raise SystemExit(f"{edition}: expected one {code} session type, found {opened}")

settings = SpeakerSettings.objects.filter(conference=edition).update(
    proposals_open=True,
    asks_prerequisites=False,
    asks_language=False,
    max_co_presenter_invitations=2,
    proposals_intro_md=INTRO,
)
if settings != 1:
    raise SystemExit(f"{edition}: expected one SpeakerSettings row, found {settings}")

for order, label in enumerate(QUESTIONS, start=1):
    ProposalQuestion.objects.update_or_create(
        conference=edition,
        label=label,
        defaults={
            "about": "SESSION",
            "kind": "LINKS",
            "required": False,
            "visibility": "TEAM",
            "order": order,
            "is_active": True,
        },
    )


def add_user(username, email, first_name, last_name=""):
    user, _ = User.objects.get_or_create(
        username=username,
        defaults={"email": email, "first_name": first_name, "last_name": last_name},
    )
    user.set_password("password123")
    user.save()
    EmailAddress.objects.update_or_create(
        user=user,
        email=user.email,
        defaults={"verified": True, "primary": True},
    )
    PortalProfile.objects.update_or_create(
        user=user, defaults={"coc_agreement": True, "tos_agreement": True}
    )
    return user


add_user("new_speaker", "new.speaker@example.org", "Alex")
organizer = add_user(
    "demo_organizer", "robin.lambda@example.org", "Robin", "Lambda"
)
profile, _ = VolunteerProfile.objects.get_or_create(
    user=organizer,
    conference=edition,
    defaults={
        "application_status": ApplicationStatus.APPROVED,
        "availability_hours_per_week": 4,
    },
)
profile.teams.add(Team.objects.get(conference=edition, short_name=ORGANIZERS))

print(f"{edition}: proposals open for", ", ".join(OPEN_KINDS), "- sign in as new_speaker")
