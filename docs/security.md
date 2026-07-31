# Security Boundary

## Trust Boundaries

- Player-entered name, pronouns, imported saves, and browser storage are untrusted.
- Authored content and generated provider outputs are validated before use.
- Image and audio providers run only through development tools, never in the browser.
- Existing credential files outside this directory are not copied or shipped.

## Controls

- React renders player text through escaped text nodes; no raw HTML or `eval`.
- Save imports use a size cap and schema validation before state replacement.
- Save imports also require the current content version, a known scene, a valid dialogue checkpoint, and explicit player confirmation.
- Asset scripts accept allowlisted provider/model values and repository-owned output roots.
- Provider keys come from environment variables, system keyrings, or ignored credential paths.
- The production bundle receives a secret scan and contains no provider SDK or network endpoint.

## Existing Risk

Plaintext provider credentials exist elsewhere in the workspace. They must be rotated before the workspace is shared or committed to a remote repository.
