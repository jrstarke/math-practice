# Notes for agents

## Keep what research teaches us

When we research something (curriculum, teaching evidence, how a competitor does it) and learn something, record it so we can build on it later. Don't leave it only in the conversation.

- Write findings to `docs/research/YYYY-MM-DD-<topic>.md` with the source links, what the evidence actually supports, and what is only practitioner opinion or unconfirmed.
- Add a one-line pointer and any decision it led to in `.context/decisions.md`, and update the "RESUME HERE" entry in `.context/wip.md` if it changes what comes next.
- Say how sure we are. Mark anything read only from a search snippet as unconfirmed.

## Review before handing off

We often work without pull requests, so the PR rule is not enough. Before handing finished work to the operator (asking them to merge, push to dev or prod, or check it), run the `code-review` skill at **high** effort on the branch's diff against its base, even when no PR is planned. Fix real findings (test first) and tell the operator about any you decided not to fix and why. Say in the hand-off that the review was done. If the skill isn't available in the session, say so rather than skipping it silently.
