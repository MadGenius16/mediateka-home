# Spec: Sort the media list by rating

ROADMAP item: "Sort the media list by rating". Business rules come from `PRD.md`; this spec covers only how `GET /media` orders items.

## Goal

A user can see their items ordered by rating, best first or worst first, without losing the items that have no rating and without breaking the status filter or the pages.

## Behavior

Done when:

### Parameters

- `sort`: the field to sort by. The only allowed value is `rating`. Optional.
- `order`: the direction, `desc` (highest first) or `asc` (lowest first). Optional; `desc` when `sort` is given without `order`.

### Order

- `sort=rating` orders the list by rating, in the direction `order` gives: highest first or lowest first.
- When the client asks to sort by rating and gives no direction, highest ratings come first.
- Items without a rating stay in the list and always come last, in both directions. This covers items that are not completed and completed items without a rating.
- Items with the same rating, and the items without a rating, are ordered newest first: by creation time, then by id, both descending, as the list is ordered today. This tie order does not depend on the rating direction.
- Without a request to sort, the list stays as it is today: newest first.

### Together with the rest of the list

- Sorting works together with the `status` filter and with `page` and `perPage`: the filter picks the items, the sort orders them, and the pages cut the ordered result.
- `totalItems` and `totalPages` are the same as without sorting.
- The response shape stays the same: same item fields, same page fields.
- The order is stable across requests while the data does not change, so pages neither repeat nor skip items.

### Errors

- An unknown `sort` value returns 400 with `errors.sort`; an unknown `order` value returns 400 with `errors.order`, as `status=foo` does today.
- `order` without `sort` returns 400 with `errors.order`, because there is nothing to apply the direction to.

### Documentation

- `docs/openapi.yaml` describes the new query parameters of `GET /media`, their allowed values, their defaults and the 400.

## Edge cases

- A list where no item has a rating, sorted by rating, comes back in the same order as without sorting.
- `status=completed` sorted by rating, highest first: rated items from 5 down to 1, then completed items without a rating, newest first.
- `status=planned` sorted by rating: no item has a rating, so the list is newest first.
- An item that leaves `completed` loses its rating, so it moves into the tail of items without a rating.
- A page past the last one returns an empty `items`, as today.
- Another user's items never appear, whatever the sort.

## Out of scope

- Sorting by any other field: title, completion date, creation date oldest first.
- Sorting by several fields chosen by the client.
- Filtering by type (a separate ROADMAP item) and filtering by rating, such as "4 and above".
- Any change to the response shape.
- The other parts of the PRD's open question about sorting and filters.

## Open questions

None.
