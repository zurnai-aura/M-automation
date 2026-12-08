# Initial platform integration research

Checked 8 December 2026 using official platform documentation, help centres and terms. This is an engineering feasibility review, not a grant of permission. Country-specific terms and account entitlements may differ; recheck the user's actual region and terms before any live integration.

## Findings and implementation decisions

| Platform   | Official participant opportunity API                                                                                                      | Notification evidence                                                                                       | MVP decision                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Prolific   | Public API documents study creation, recruitment and data collection for researchers. Participant opportunity discovery was not verified. | Email invitation behaviour and permitted mailbox processing need a focused review.                          | Mock/manual only; do not use researcher credentials or undocumented participant endpoints. |
| AttaPoll   | No official participant discovery API verified in this review.                                                                            | Mobile app workflow; survey email invitations were not verified.                                            | Mock/manual only; no reverse engineering or app automation.                                |
| Toluna     | No official participant discovery API verified.                                                                                           | FAQ documents email invitations selected using member profiles.                                             | Potential metadata-only email adapter after consent and terms review; not implemented.     |
| YouGov     | No official participant discovery API verified.                                                                                           | Official support documents email and push invitations plus account dashboard access.                        | Potential metadata-only email adapter; no automated access to survey questions.            |
| MOBROG     | No official participant discovery API verified.                                                                                           | Current official site documents email/push invitations and direct dashboard access.                         | Potential metadata-only email adapter after review; no website polling.                    |
| Ipsos iSay | No official participant discovery API verified.                                                                                           | Terms describe survey links delivered by email, SMS and other electronic communication.                     | Potential metadata-only email adapter after review; never answer on the user's behalf.     |
| LifePoints | No official participant discovery API verified.                                                                                           | Official survey tips document notifications and email invitations, and note not every survey gets an email. | Potential metadata-only email adapter after review; accept incomplete discovery coverage.  |

“No API verified” is a limited finding from this initial investigation, not a claim that no private partner API exists. A partnership API would still require explicit entitlement for this use case. Sending invitations by email does not itself authorize automated mailbox processing or downstream platform access.

## Official sources

### Prolific

[API overview](https://docs.prolific.com/documentation/get-started/overview) describes researcher workflows. [Surveys API](https://docs.prolific.com/api-reference/surveys) concerns creating surveys and linking them to studies. Neither source establishes a participant-facing opportunity feed for this application.

### AttaPoll

[Terms and conditions](https://attapoll.com/en-us/terms-and-conditions/), especially User Conduct, restrict scripts, emulators and techniques used to manipulate devices, identities, locations or activity eligibility, and prohibit reverse engineering. This project will not automate the app or infer hidden endpoints.

### Toluna

[Official FAQ](https://www.toluna.com/faqs) explains that profiles are matched with survey requirements and members receive invitations by email. [Panel terms](https://www.toluna.com/en/terms) are a separate required review before activating an adapter. No authorization for a custom email parser has been established.

### YouGov

[How surveys work](https://yougov.zendesk.com/hc/en-us/articles/39933768027549-How-do-YouGov-surveys-work) documents invitation channels, optional participation and attention checks. [Published regional member terms](https://account.yougov.com/qa-en/account/terms-and-conditions) expressly prohibit automated scraping or extraction of survey questions, answer options and other platform materials. These are regional terms, not a substitute for checking the user's Belgian/EU account terms.

### MOBROG

[Current official survey site](https://surveys.mobrog.com/) describes email/push invitations and surveys available directly in the app or web platform. [Official help: survey expectations](https://helpdesk.mobrog.com/en/support/solutions/articles/101000396775-what-surveys-can-i-expect-) also confirms invitation channels. Some older help articles describe different email requirements; the project should not depend on old assumptions about exclusive email availability.

### Ipsos iSay

[Terms and conditions](https://www.ipsosisay.com/en-us/terms-and-conditions), including Email Policy, Panel operation and participation rules, describe invitation channels, voluntary participation and the requirement for truthful account information. [Membership FAQ](https://www.ipsosisay.com/en-us/faq-joining-membership) documents possible email frequency. Review the matching local terms before use.

### LifePoints

[Official survey tip: respond to invites](https://www.lifepointspanel.com/en-us/survey-tips/respond-to-new-invites-timely) documents email/notification invitations, limited survey capacity and incomplete email coverage. It does not grant API access or approve custom automation.

## Gate for any future live adapter

1. Verify official integration documentation and participant use-case entitlement; record exact regional terms and review date.
2. Prefer user-provided invitation metadata or a consented, least-privilege email connector. Do not request platform passwords.
3. Extract only duration, native reward/currency/points, platform ID, opportunity ID and a validated destination URL. Unknown values stay unknown.
4. Never equate points with money without an explicit, dated redemption conversion. Never sum mixed currencies without a disclosed FX rate and date.
5. Deduplicate using platform and stable invitation/opportunity ID. Keep user-specific invitation tokens out of logs and analytics.
6. Set rate limits, retries, expiry handling, disconnect/revocation and data deletion policies.
7. Open the original platform for personal participation. Do not fabricate responses, solve attention checks, bypass anti-bot controls or auto-submit.

There are no live adapters, email readers, scraping dependencies, response-generation routes or submission methods in this milestone.
