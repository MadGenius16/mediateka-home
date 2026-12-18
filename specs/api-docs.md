# Spec: API documentation

ROADMAP item: "API documentation". Business rules come from `PRD.md`; this spec covers only what the documentation itself must do.

## Goal

A client developer can learn every endpoint of the API, and try it, from one description served by the API itself. The description stays in step with the code: a mismatch between the routes and the description fails the checks.

## Behavior

Done when:

### Serving

- `GET /docs` returns a Swagger UI page that shows the description.
- `GET /docs/openapi.yaml` returns the description as an OpenAPI document, so any HTTP client can import it.
- Both routes work in every environment, production included.
- Both routes work without a session.

### Content

- The description lives in `docs/openapi.yaml`, and the two routes serve that file.
- Every endpoint of the API is described: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- Each endpoint lists its request parameters and body, its success response, and every error status code the code can return for it.
- The description shows the API as it behaves today. Where the behavior and `PRD.md` disagree, the description follows the behavior, and the mismatch is reported to the user.
- Errors use two shared shapes, each with one example:
  - `{ "message": string }` for 401, 404 and 409;
  - `{ "message": string, "errors": { "<field>": string[] } }` for 400. The key `body` means a problem with the body as a whole: malformed JSON, a body that is not an object, an empty `PATCH`. An unknown field is reported under its own name (`errors.extra: ["Unrecognized key"]`), as the code does today.
- A 500 response `{ "message": "Internal server error" }` is described once for the whole API.
- The JSON body parser runs on every route. Its 400 (malformed JSON), 413 (body over 100 KB) and 415 (unsupported charset or encoding) are listed on each endpoint that takes a body; for the other endpoints the general description says in one sentence that a request with a JSON body can get them.
- The general description of the API says in one sentence that a request to an unknown route returns 404 `{ "message": "Route not found" }`.
- `completedAt` is a `date-time` string in UTC, or `null` when the item is not completed. It is read-only: the server sets it. A note says its format may change when the PRD's open question about the completion date is answered. `createdAt` and `updatedAt` use the same `date-time` format.
- Request examples use the demo user from `README.md`: `demo@example.com` / `password123`.

### Try it out

- "Try it out" on `/docs` sends real requests to the same server that serves the page.
- Calling `POST /auth/login` or `POST /auth/register` from the page starts a session; later requests from the page carry it, so `GET /auth/me` and `/media` succeed.
- Calling `POST /auth/logout` from the page ends the session.
- The description states that a session comes only from logging in or registering; the Authorize button cannot set the session cookie.
- The description states in one sentence that in production the session works only over HTTPS.

### Keeping in step

- `npm test` fails when the app has a route (method and path) that the description lacks.
- `npm test` fails when the description has a route that the app lacks.
- `GET /docs` and `GET /docs/openapi.yaml` stay out of the description. The route check skips exactly these two routes, named in a fixed list; every other route is checked.
- `CLAUDE.md` says: a change to an endpoint updates `docs/openapi.yaml` in the same change.
- `README.md` has a short section that points to `/docs`.

## Edge cases

- A request to `/media` or `GET /auth/me` from the page without a session returns 401, and the description lists that 401.
- `POST /auth/login` returns the same 401 for a wrong email and a wrong password; the description does not tell them apart.
- Another user's item, or an item that does not exist, returns 404, never 403.
- Sending `rating` for an item that is not completed returns 400 with `errors.rating`.
- `PATCH /media/{id}` with an empty body returns 400 with `errors.body`.
- `POST /auth/logout` returns 204 with or without a session.
- On a server without the seed, the demo login example returns 401.
- In production, "Try it out" works on real data: `DELETE /media/{id}` really deletes the item.
- In production the session works only over HTTPS. Over plain HTTP the password and the session token cross the network in clear text, so the API is meant to be reached over HTTPS.

## Out of scope

- Any change to how the API behaves: endpoints, fields, status codes and messages stay as they are. The `/docs` routes are the only new routes.
- Fixing mismatches between the code and `PRD.md` found while writing the description.
- Answers to the PRD's open questions, the completion date included.
- Checking that real responses match the schemas in the description.
- Client generation, API versioning, and hosting the documentation apart from the server.
- Sorting the list by rating and filtering it by type: the description gains them together with their code.

## Open questions

None.
