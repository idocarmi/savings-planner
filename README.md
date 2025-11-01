# Savings Planner (Vercel + Firebase Anonymous)

A one-file demo turned into a real Next.js app with Firebase Anonymous Auth + Firestore.
Each visitor gets their own anonymous user; goals are stored at `users/{uid}/goals`.

## Quick Start

1) `npm i`
2) Copy `.env.example` → `.env.local` and fill Firebase config (Project Settings → Web app).
3) Enable **Anonymous** sign-in in Firebase Auth.
4) Create **Firestore** (Production mode).
5) `npm run dev`

## Deploy to Vercel

- Create a new Vercel project and add the env vars from `.env.example`.
- Push to GitHub and import, or drag-drop the folder in Vercel Dashboard.

## Firestore Security Rules (recommended)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/goals/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

