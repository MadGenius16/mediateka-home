# Spec: Filter the media list by type

ROADMAP item: "Filter the media list by type". Business rules come from `PRD.md`; this spec covers only which items `GET /media` returns when the client asks for one type.

## Goal

A user can see only the items of one type (books, movies, series or games) without losing the status filter, the sort by rating or the pages.

## Behavior

Done when:

### Parameter

- `type`: one of `book`, `movie`, `series`, `game`. Optional.
- A request names at most one type.

### Filter

- `type=<value>` returns only the user's items of that type.
- Without `type`, the list is the same as today: every type.

### Together with the rest of the list

- `type` and `status` apply together: the list holds items that match both. `type=movie&status=completed` returns only completed movies.
- The filters pick the items, the sort orders them, and the pages cut the ordered result.
- `totalItems` and `totalPages` count only the items that match the filters.
- The response shape stays the same: same item fields, same page fields.

### Errors

Each of these returns 400 with `errors.type`, as `status=foo` does today:

- an unknown value, such as `type=podcast`;
- an empty value, `type=`;
- a value in another letter case, such as `type=Movie`; only the lowercase values are accepted;
- the parameter given more than once, such as `type=movie&type=book`.

### Documentation

- `docs/openapi.yaml` describes the `type` query parameter of `GET /media`, its allowed values and the 400.

## Edge cases

- `type=movie&status=completed&sort=rating`: completed movies, rated ones from highest to lowest, then completed movies without a rating, newest first.
- An item whose type is changed moves from one type's list to the other's.
- A type the user has no items of returns 200 with an empty `items`, `totalItems: 0` and `totalPages: 0`, as a `status` with no matches does today.
- A page past the last one returns an empty `items`, as today.
- Another user's items never appear, whatever the type.

## Out of scope

- Several types in one request.
- Excluding a type, such as "everything except games".
- Counts per type, such as "12 books, 5 movies".
- The other filters and sorts in the PRD's open question: completion date, title search, filter by rating.
- Any change to the response shape.
- New types beyond `book`, `movie`, `series`, `game`.

## Open questions

None.
