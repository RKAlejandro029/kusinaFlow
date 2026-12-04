# Guest menu copy and Filipino labels

This branch includes the recommendation wording change in the checked-in guest app.

The current production guest app has an EN/FIL switch that the branch predates. The companion patch targets the production source files recovered in `latest`. It changes the recommendation heading in both languages, and connects the existing translations for Add, All dishes, and assistance actions to the guest interface.

When the complete production source is recovered, apply `guest-menu-fil.patch` to that tree and verify guest ordering in an isolated preview. The current live release remains separate.
