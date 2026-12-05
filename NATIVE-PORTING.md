# ATS-TSURAYYA — Native Android port

This branch is the pure React Native / Expo implementation. It does not embed the web application in a WebView.

## Supabase configuration

Create a local `.env` from `.env.example` and set:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` (the publishable/anon client key only)

Never place a Supabase service-role or secret key in the mobile app or commit credentials.

## Current implementation

- Supabase client configured for React Native with persisted auth session.
- Email/password sign-in and sign-out helpers.
- Read-only loader for the 12 ATS tables, including pagination and soft-delete filtering.
- Initial TypeScript mapping from Supabase rows to the ATS legacy state shape.
- Dashboard connection panel can sign in and display imported row counts.

## Safety boundary

The current native cloud integration is read-only. It does not insert, update, or delete any Supabase records. Transaction editing, payment allocation, offline persistence, and print/export screens still need to be ported and tested against the original web implementation before enabling writes.
