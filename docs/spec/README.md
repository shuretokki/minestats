# Specifications

SpecScore-formatted specifications for this project.

## Contents

| Directory | Purpose |
|---|---|
| [`features/`](features/README.md) | Feature specifications — one per sub-system |
| [`ideas/`](ideas/README.md) | Pre-spec one-pagers exploring problem-direction-MVP |

## GitHub source authentication

**Unconfirmed.** GitHub documents `GITHUB_TOKEN` as a repository-scoped GitHub
App installation token. The GraphQL reference describes `contributionsCollection`
and its optional `read:user` scope for private and internal contributions.
Neither page specifies whether the workflow token can read the field.
[Workflow token](https://docs.github.com/en/actions/concepts/security/github_token) ·
[GraphQL field](https://docs.github.com/en/graphql/reference/users#object-contributionscollection)

Pass a personal access token as `token` to enable the calendar. With only
`workflowToken`, the source requests the profile and public repositories and
reports the calendar as unavailable. With neither credential, public activity
can still load. GitHub's GraphQL API requires authentication.
[GraphQL authentication](https://docs.github.com/en/graphql/guides/forming-calls-with-graphql#authenticating-with-graphql)

## Open Questions

None at this time.
