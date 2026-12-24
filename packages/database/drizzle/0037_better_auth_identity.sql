-- Better Auth 1.7.32 generated core/JWT/database-rate-limit schema, isolated from clinical data.
CREATE SCHEMA fisher_identity;

create table fisher_identity."user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "termsVersion" text, "termsAcceptedAt" timestamptz);

create table fisher_identity."session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references fisher_identity."user" ("id") on delete cascade);

create table fisher_identity."account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references fisher_identity."user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table fisher_identity."verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create table fisher_identity."jwks" ("id" text not null primary key, "publicKey" text not null, "privateKey" text not null, "createdAt" timestamptz not null, "expiresAt" timestamptz, "alg" text, "crv" text);

create table fisher_identity."rateLimit" ("id" text not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null);

create index "session_userId_idx" on fisher_identity."session" ("userId");

create index "account_userId_idx" on fisher_identity."account" ("userId");

create index "verification_identifier_idx" on fisher_identity."verification" ("identifier");

CREATE UNIQUE INDEX identity_account_provider_key ON fisher_identity."account" ("providerId","accountId");

-- Session revocation check for the clinical API. No credential, email, token or password column exposed.
CREATE VIEW fisher_identity.active_patient_session WITH (security_barrier=true) AS
SELECT s.id AS session_id, s."userId" AS user_id
FROM fisher_identity."session" s JOIN fisher_identity."user" u ON u.id=s."userId"
WHERE s."expiresAt" > now() AND u."emailVerified" IS TRUE;
