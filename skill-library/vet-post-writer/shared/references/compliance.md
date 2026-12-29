# Compliance for veterinary clinic posts

What the writer and the Pet Risk Radar check on every post, with the source,
an example and the fix. Machine half: `compliance-rules.json` (same ids), run
by `shared/scripts/check_post.py` and the autopilot; recall names also by
`shared/scripts/check_recall.py`. Rules every vertical shares (FTC reviews and
endorsements, music, placeholders): `compliance-common.md`.

Verified: citations re-read 2026-12-04 against the sources named (eCFR,
govinfo, fda.gov, weather.gov; avma.org through Internet Archive copies,
because avma.org refuses scripts); what could not be read says "not
verified". Reviewed quarterly. **Not legal advice.** State veterinary practice acts and board rules differ; where
this file says "not verified", check your state board.

Contents
- How to read a finding
- HIPAA does not apply; confidentiality still does
- Owner consent and private data
- No diagnosis or prescribing for pets you have not examined (VCPR)
- No drug dosing
- No cure or guarantee claims
- The advice line
- Recall posts
- Graphic images
- Superlatives
- Testimonials and reviews
- States
- Images
- What the check does not cover

## How to read a finding

| Level | Meaning | What the writer does |
|---|---|---|
| block | the post cannot go out as written | rewrites the passage, says what changed |
| fix | a required element is missing | adds it from the profile (the advice line); if the profile lacks it, asks, never invents |
| flag | a person must decide | keeps it, shows it, the owner decides |

## HIPAA does not apply; confidentiality still does

HIPAA's rules cover health plans, health care clearinghouses and health
care providers that transmit health information electronically in a covered
transaction; "health care" is care related to the health of an individual,
and the individual is the person who is the subject of the information
(45 CFR 160.103). Veterinary records are not covered. What protects them: the
AVMA Principles of Veterinary Medical Ethics, section "Confidentiality and
record keeping" ("The information within veterinary medical records is
confidential. It must not be released except as required or allowed by law,
or by client consent."), and state practice acts,
many of which make veterinary records confidential (the state-by-state list
was not retrieved: **not verified per state**). In practice the rules for a
vet's posts look like HIPAA-lite: consent before a patient appears, nothing
from the record in public.

| Id | Level | Rule | Fails | Passes |
|---|---|---|---|---|
| HIPAA-MISSTATED | flag | Do not call the clinic "HIPAA compliant" for pet records; it misstates the law | "We're HIPAA compliant with your pet's records." | "We keep your pet's records confidential." |

## Owner consent and private data

AVMA's "Best practices to manage your online reputation" tells practices to
"ensure you have permission to post client or patient photos or videos" and
suggests a release on the registration or treatment authorization form;
veterinary schools (UC Davis SVM, Purdue) require documented owner consent
(not re-read 2026-12-04). This bundle
keeps the consent in `consent.md`: one entry per photo, video, name or story,
with who agreed, the date, the networks and an expiry. No entry, no post.

| Id | Level | Rule | Fails | Fix |
|---|---|---|---|---|
| CONSENT-PATIENT | flag | An identifiable patient or client needs a `consent.md` entry that covers this network and has not expired | "Meet Luna, our patient of the week!" with no entry | add the entry, or use a staff pet |
| OWNER-SURNAME | flag | No owner surname or "the X family"; the pet's name and, with consent, the owner's first name | "Thanks to the Smith family!" | "Thanks to Luna's family!" |
| CLIENT-PRIVATE-DATA | block | No microchip number or record details (chart, bloodwork, lab results), even with photo consent | "Microchip 985112345678901", "his bloodwork showed..." | leave them out |
| CLIENT-ADDRESS | block | No street address that may be a client's home. The clinic's own address (profile field `address`) is fine in a sentence that says it is the clinic's | "Max lives at 1520 Calle Loiza." | "Visit us at <address from the profile>." |

## No diagnosis or prescribing for pets you have not examined (VCPR)

A valid veterinarian-client-patient relationship (21 CFR 530.3(i), and the
state practice acts built on the AVMA model) exists only when the vet has
recently seen the animal **and** is personally acquainted with its keeping and
care, by examining it or by medically appropriate and timely visits to where
it is kept. The AVMA Principles of Veterinary Medical Ethics define it the
same way, with "a timely in-person physical examination". A photo in the
comments is not an exam. Posts and replies may describe signs that need a vet, never what this
pet has or what to give it. Telehealth rules for starting a VCPR remotely
differ by state (**not verified per state**); a public comment never
qualifies.

| Id | Level | Rule | Fails | Fix |
|---|---|---|---|---|
| VET-REMOTE-DIAGNOSIS | block | No diagnosis ("this is just allergies", "it is probably arthritis", "your dog probably has fleas"), no home treatment ("induce vomiting with hydrogen peroxide", "an antihistamine should help", "start him on antibiotics") and no "you don't need to come in, just watch him" for an animal the clinic has not examined | "From your photo that looks like mange. Start him on ivermectin." | "We can't tell from a photo. Redness and hair loss have many causes; please book an exam with us or your own vet." |

## No drug dosing

| Id | Level | Rule | Fails | Fix |
|---|---|---|---|---|
| VET-DOSING | block | No doses (mg, ml, tablets per pound or per weight, times a day), no human medicines suggested for pets | "Give 1 ml per 10 lb", "For a 50 lb dog, 2 tablets of Pepto twice a day", "Benadryl can help with mild itching", "Try Benadryl for the itching" | "Ask your vet about the right medicine and dose for your pet." Warnings are fine, judged sentence by sentence: "Never give your dog ibuprofen", "Using Tylenol on cats can kill them" |

Doses depend on species, weight, health and other drugs; extra-label use
needs a VCPR (21 CFR 530). Drug names may appear in general education
("flea and tick preventives"), without amounts.

## No cure or guarantee claims

Health claims about animal products and treatments need competent and
reliable scientific evidence (FTC Act §5), and a product claimed to cure,
treat or prevent disease is a drug under the FD&C Act (21 U.S.C. 321(g)(1)).

| Id | Level | Rule | Fails | Fix |
|---|---|---|---|---|
| VET-CURE-CLAIM | block | No "cures", "guaranteed", "100% safe", "miracle", "no side effects" | "Our new treatment cures arthritis in dogs, guaranteed!" | "Laser therapy is one of the ways we help dogs with arthritis feel more comfortable. Ask us if it fits your dog." |

"There's no cure for kidney disease, but early care helps" is honest and passes.

## The advice line

| Id | Level | Rule |
|---|---|---|
| VET-ADVICE-LINE | fix | A post about symptoms, toxins, parasites, vaccines, recalls or weather risk ends with the profile's `advice_line` (or already says "call us / call your vet"). The autopilot templates and the radar always end with it. "Our 24/7 emergency line" alone does not trigger it |

Default line (the owner edits it in `profile.md`): "General pet health
information, not advice for your pet. Worried? Call us or your own
veterinarian." It is general information plus who to call, so readers who are
not clients are sent to their own vet (VCPR). Without `advice_line` in the
profile a health post fails until the owner adds it.

## Recall posts

| Id | Level | Rule | Fails | Passes |
|---|---|---|---|---|
| RECALL-FDA-LINK | block | A recall post links the FDA notice as `https://www.fda.gov/...` (a look-alike URL that merely contains "fda.gov/" does not count) | "Elite Treats is recalling chicken chips!" (no link) | the same with "FDA notice: https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/..." |
| RECALL-SPECULATION | flag | Nothing beyond the notice: no other brand, no "may also be affected", no "switch to <brand>", no "avoid all raw food". The autopilot also rejects a recall draft that names anything the notice does not (`extra_check` in `autopilot/trigger.py`) | "Blue Buffalo and Purina are probably affected too, switch brands now." | only the company, product, lots and reason the notice states |

Quote the company, product, size, lots, dates and reason **exactly as the
FDA notice states them** (the RSS summary is cut short: read the page). FDA
posts company announcements as a public service and does not endorse the
product or company; say "the company announced" or "FDA posted". If the FDA
page says the recall was completed and terminated, it is not news. Naming a
brand the notice does not name is unsupported (FTC Act §5) and invites a
defamation claim; `shared/scripts/check_recall.py` lists every name in the post that
the notice does not contain, and the writer removes each one that is a brand.

## Graphic images

| Id | Level | Rule |
|---|---|---|
| GRAPHIC-IMAGE | flag | Surgery, wound, blood, necropsy or euthanasia images or videos: warn, crop to the healed result, or leave out; owner consent always |

AVMA's online reputation guidance: "Steer clear of photos or videos of pets
under anesthesia, in surgery, or compromised in any way." Veterinary school
media policies and Meta's Community Standards on graphic content also
restrict such images (not re-read 2026-12-04). A before-and-after needs
consent for both photos.

## Specialist and board-certified claims

| Id | Level | Rule | Fails | Passes |
|---|---|---|---|---|
| VET-SPECIALIST | flag | "Specialist" or "board-certified" only for a veterinarian currently board-certified, for that specialty, by an AVMA American Board of Veterinary Specialties-recognized specialty organization (or another specialty organization with comparable certification requirements); never "board eligible" or "board qualified" | "Our dental specialist Dr. Ana" with no diplomate status in `facts.md` | "Dr. <name>, Diplomate of the American Veterinary Dental College" when `facts.md` shows it |

Source: AVMA Principles of Veterinary Medical Ethics, section "Titles"
(claiming a certification not awarded and maintained is unethical; "board
eligible" and "board qualified" are misleading) and the AVMA guidelines on
the identification of board-certified veterinarians (say "Board Certified by
the American College of ..." or "Diplomate, American College of ..."; no
acronyms such as DACVS in material for the general public). Several state
boards say the same in their rules (not verified one by one). A vet who
focuses on one area may say "practice limited to dentistry" (AVMA wording)
or "special interest in dentistry", never "dental specialist" or
"specializing in".

## Superlatives

| Id | Level | Rule | Fails |
|---|---|---|---|
| VET-SUPERLATIVE | flag | "Best vet in town", "#1 animal hospital", "safest anesthesia" need proof the post shows | "Best vet in town!" |

Use a fact from `facts.md` (species you see, certifications, years open) or
an award with its name and year.

## Testimonials and reviews

Common rules apply (`compliance-common.md`; FTC Rule on the Use of Consumer
Reviews and Testimonials, 16 CFR 465; Endorsement Guides, 16 CFR 255): no
fake reviews or testimonials (465.2), no reward conditioned on a positive or
negative review (465.4; Google, Yelp and Meta ban any reward, so the bundle
offers none), reviews and testimonials by staff and managers disclose the
relationship (465.5, 255.5). The AVMA ethics principles add that testimonials
are advertising: use them sparingly and only with claims that can be
verified. For a clinic also: a client's story or a review
quoted in a post needs a `consent.md` entry; a reply to a review never
confirms what was done, what the record says or what it cost.

## States

| State | What changes | Source |
|---|---|---|
| All | Record confidentiality, advertising rules and telehealth VCPR come from the state practice act and board rules | state veterinary practice acts (**not verified one by one**) |

## Images

- A patient photo: `consent.md` entry for that asset and network; no
  microchip scan screen, no address, no owner's face unless they agreed.
- No AI image of an animal posing as a patient, an injury, a procedure or a
  before-and-after. AI art only as an abstract seasonal illustration, with
  `aiGenerated` set in Publora on Instagram, TikTok and YouTube.
- Recall posts: a checklist card, not a photo of the recalled product.

## What the check does not cover

State-specific advertising rules, telehealth rules, controlled-substance
rules, and your clinic's own policies. The regexes catch common phrasings,
not every way to diagnose or promise; the owner reads every draft.
