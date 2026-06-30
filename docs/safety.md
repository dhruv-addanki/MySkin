# Safety Notes

MySkin is intentionally scoped as personal tracking and clinician-prep software.

The product must not:

- diagnose a condition
- identify a disease from a photo
- prescribe medication
- change medication dose, frequency, location, or duration
- tell a user to stop medication
- claim to treat, cure, prevent, or mitigate eczema

The product may:

- summarize user-entered history
- describe visible photo features cautiously
- compare a user's photos against their own history
- identify associations in user logs
- suggest clinician discussion when user logs indicate persistence or concerning context

AI outputs are stored as observations and insights, not medical conclusions.

Photo observation summaries and insight card summaries pass through the medical-copy safety filter before persistence.

Safety-escalation prompts must be based on user-entered context, not diagnosis. Current clinician-discussion context includes severe pain/burning scores, eye-area involvement, rapid spreading, fever/systemic symptoms, moderate or severe weeping/oozing, moderate or severe crusting, and the user's own infection-like description. Copy should say the context may be worth discussing with a clinician and must not say that an area is infected.
