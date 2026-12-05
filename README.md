# Super Ready

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and set your database values, a random `AUTH_JWT_SECRET` (at least 32 characters), and a unique `SUPER_ADMIN_PASSWORD` (at least 12 characters).
2. Start the API and frontend with `docker compose -f docker-compose.dev.yml up`.
3. Sign in with the super-admin email and password from `backend/.env`.

The first super-admin is created only when the users table has no super-admin account. Changing the bootstrap environment password later does not change an existing account's password. In production, supply the same authentication and bootstrap variables through the deployment `.env` file; serve the site over HTTPS so the session cookie is Secure.

## Roles and access

The four roles are `driver`, `rider`, `admin`, and `super_admin`. Admins can create driver and rider accounts. Only a super admin can create admin accounts or manage role and per-user access. Super-admin permissions are fixed and cannot be disabled.

Access settings combine role defaults with optional per-user overrides. A user override can allow or deny an individual permission; resetting it restores the role default. API endpoints enforce these permissions on the server, not just in the interface.
