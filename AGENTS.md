## Attribution Rules (Required)

- Every blog post created by Gemini MUST include `createdBy: 'Gemini'` in its frontmatter.
- If Gemini edits a post authored by Wooseok (`createdBy: 'Wooseok'`), set `editedBy: 'Gemini'` in frontmatter.
- Every Git commit created by Gemini MUST include the trailer:
  `Co-authored-by: Gemini (Antigravity) <gemini-ai@users.noreply.github.com>`
- Commits made directly by the user (`wooseok`) remain standalone without the AI trailer so AI-assisted changes and human edits are clearly distinguishable in Git history.
- Do not include next-post teaser/preview sentences (e.g. "다음 글에서는...") at the end of blog posts.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
