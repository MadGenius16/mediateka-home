# PRD: mediateka-api

## Product

A REST API for a personal media list. A user keeps track of the books, movies, series and games they plan to consume, are consuming, or have finished, and rates what they finished.

## Users

Each user is one person who keeps a personal list of books, movies, series and games. Users do not see each other's items.

## Features

- **Accounts:** register, log in, log out, read the current user.
- **Media items:** create, read, update part of, and delete an item. Each item has a title, a type, a status, a rating and a completion date.
- **List:** the user's items, newest first, with pages, optional filters by status and by type, and an optional sort by rating.

## Business rules

### Items

- Type is one of `book`, `movie`, `series`, `game`.
- Status is one of `planned`, `in_progress`, `completed`. A new item without a status is `planned`.
- Title is 1–100 characters after trimming spaces.
- Duplicates are allowed: one user may have several items with the same title and the same type.
- Items are private: another user's item is never visible or changeable.

### Rating

- Rating is an integer from 1 to 5.
- Only a completed item has a rating. Sending a rating for an item that is not completed is an error.
- Rating is optional: an item can be completed without one.
- A rating can be changed but not removed while the item stays completed.

### Completion date

- The server sets the completion date when an item becomes completed. Clients cannot set or change it.
- The date stays the same while the item stays completed, even when other fields change.

### Leaving `completed`

- When a completed item goes back to `planned` or `in_progress`, its rating and completion date are erased. Completing it again sets a new completion date.

### List order

- Without a requested sort, the list is newest first.
- The list can be sorted by rating, highest first or lowest first; highest first when no direction is given.
- Items without a rating always come last, in both directions.
- Items with the same rating, and items without a rating, are newest first.
- Sorting works together with the filters and the pages, and does not change the item count.

### List filters

- The list can be filtered by status and by type, one value each per request.
- The filters apply together: the list holds items that match all of them.
- The filters pick the items, the sort orders them, and the pages cut the ordered result. The item count and page count cover only the matching items.
- An unknown, empty, differently cased or repeated filter value is an error.

### Accounts and sessions

- Email is unique and case-insensitive.
- Password is at least 8 characters.
- A session lasts 7 days from login or registration.
- A wrong email and a wrong password give the same error, so the API does not reveal which emails are registered.

## Open questions

- Is the completion date a moment in time or a calendar date, and in which time zone is it shown?
- Which other sorting and filters does the list need besides status, type and the sort by rating (completion date, title search)?
- Should a session be extended while the user is active, and should there be "log out everywhere"?
- Is there a limit on items per user?
- Can a user be logged in on several devices at once? Today each login starts a new session and keeps the old ones.
- Is deleting an item final, or should it be possible to restore it?
- Will the product get a frontend, password change, account deletion or shared lists?
