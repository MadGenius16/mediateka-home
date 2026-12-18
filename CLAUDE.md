## Docs

- `PRD.md`: business rules. Read it before changing how media items or sessions behave, and when a rule in the code looks wrong. When a task touches one of its Open questions, ask instead of choosing.
- `ROADMAP.md`: planned tasks in priority order. Read it when choosing the next task or before starting one of its items.
- `specs/`: one spec per feature. Read the feature's spec before building or changing that feature.
- `docs/openapi.yaml`: the API description served at `/docs`. A change to an endpoint updates `docs/openapi.yaml` in the same change; `npm test` fails when its routes and the app's routes differ.

## Checks

Run after every change:

```sh
npm run lint
npm run typecheck
npm run format:check
npm test
```

`npm test` deletes `test.db` and re-applies the migrations to it before the run; `dev.db` is untouched. Test files share that database and run one after another; each test starts by deleting all users, which cascades to sessions and items.

## Layering

Use `src/media/` as the template for a new module.

## Reuse these

- `validate({ body, query, params })` in `src/middleware/validate.ts`: the only place request input is parsed.
- `getAuthUser(res)` in `src/middleware/authenticate.ts`: the current user in a controller, stored in `res.locals.user` by `authenticate`. There is no `req.user`.
- `applyCompletionRule(current, changes, now)` in `src/media/completion-rule.ts`: the only code that decides `status`, `rating` and `completedAt`. Every create and update of a media item goes through it.
- Zod schemas live in `src/<module>/<module>.schema.ts`; extend them before writing new ones.
- `env` in `src/config/env.ts`: the only reader of environment variables in `src/`. Add new variables to `envSchema` and `.env.example`.

## Pitfalls

- Validated query and params live in `res.locals.query` and `res.locals.params`, because `req.query` is read-only in Express 5. Only the body is written back to `req.body`.
- Every media query filters by `userId`. Another user's item returns 404, never 403.
- Errors: throw `createError(status, message)` from `http-errors` for a whole-request error such as 401, 404 or 409. Throw a `ZodError` with a `path` for an error in one field, as `applyCompletionRule` does: the error handler turns it into 400 `errors.<field>`. A `createError(400, ...)` always lands in `errors.body`, because the handler treats every 400 `HttpError` as bad JSON (`src/middleware/error-handler.ts`).
- Relative imports end in `.ts`, never `.js`, even when `tsc` suggests `.js`: Node runs the `.ts` files directly, and a `.js` import passes typecheck but fails at runtime.
- After editing `prisma/schema.prisma`, run `npx prisma generate` to refresh `generated/`; a schema change also needs a migration: ask first.
