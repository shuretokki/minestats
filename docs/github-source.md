# GitHub source

**Unconfirmed.** GitHub documents `GITHUB_TOKEN` as a repository-scoped GitHub
App installation token. The GraphQL reference describes `contributionsCollection`
and its optional `read:user` scope for private and internal contributions.
Neither page specifies whether the workflow token can read the field.
[Workflow token](https://docs.github.com/en/actions/concepts/security/github_token) ·
[GraphQL field](https://docs.github.com/en/graphql/reference/users#object-contributionscollection)

Public activity uses the REST API and can load without a token. Profile and
public repositories use GraphQL and accept a personal access token as `token`
or a GitHub Actions token as `workflowToken`. The calendar requires `token`.
When a GraphQL source lacks the credential it needs, it returns `missing-token`
before it sends a request.
[GraphQL authentication](https://docs.github.com/en/graphql/guides/forming-calls-with-graphql#authenticating-with-graphql)
