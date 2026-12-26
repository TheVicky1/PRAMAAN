# PRAMAAN — Data Model & PostgreSQL Schema

> **Database:** Render PostgreSQL  
> **Principle:** Zero retention of raw uploaded documents; consent-gated storage for voice clips and Agnipariksha volunteer data; server-authoritative card status.

---

## 1. Entity Relationship Overview

```text
organisers (1) ──< (N) events (1) ──< (N) cards
                                            │
                                            └── verified via random UUID on /verify/[cardId]

agnipariksha_volunteers (1) ──< (N) agnipariksha_items (1) ──< (N) agnipariksha_results
                                                                        │
                                                                        ▼ (accepted respellings)
                                                               pronunciation_fixes
```

---

## 2. Table Specifications

### `organisers`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Organiser ID |
| `email` | `text` | `UNIQUE NOT NULL` | Login email |
| `name` | `text` | `NOT NULL` | Shown as issuer on `/verify/[cardId]` |
| `password_hash` | `text` | `NOT NULL` | Salted hash (Argon2/bcrypt) |
| `created_at` | `timestamptz` | `DEFAULT now()` | Audit timestamp |

### `events`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Used in `/participate/[eventId]` & `/event/[eventId]` |
| `organiser_id` | `uuid` | `REFERENCES organisers(id) ON DELETE CASCADE` | Event owner |
| `name` | `text` | `NOT NULL` | Event/College title |
| `prompt` | `text` | `NOT NULL` | 1-line template prompt (checked by gov-ID guard) |
| `theme_config` | `jsonb` | `NOT NULL` | Colors, badge layout, required fields |
| `logo_url` | `text` | `NULL` | Event logo |
| `hashtag` | `text` | `NULL` | Event hashtag for Ready-to-Post kit |
| `social_handles` | `text` | `NULL` | Handles to tag in Ready-to-Post kit |
| `created_at` | `timestamptz` | `DEFAULT now()` | |

### `cards`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Random QR ID (never sequential) |
| `event_id` | `uuid` | `REFERENCES events(id) ON DELETE CASCADE` | Parent event |
| `status` | `text` | `CHECK (status IN ('pending','flagged','valid','expired','revoked'))` | Default `'pending'` |
| `language_code` | `text` | `NOT NULL` | One of 10 supported codes |
| `full_name_en` | `text` | `NOT NULL` | English name |
| `full_name_native` | `text` | `NOT NULL` | Native script name |
| `fields` | `jsonb` | `NOT NULL` | Structured fields (role, college, year, etc.) |
| `voice_clip_url` | `text` | `NULL` | Stored only with explicit consent |
| `cloned_voice_id` | `text` | `NULL` | Content Studio voice ID (consent-only) |
| `prism_confidence` | `double precision` | `NULL` | Spoken-vs-doc match probability |
| `flag_reasons` | `jsonb` | `DEFAULT '[]'` | Mismatches / Token Factory disagreements |
| `approved_by` | `uuid` | `REFERENCES organisers(id)` | Nullable until approved |
| `approved_at` | `timestamptz` | `NULL` | Issuance timestamp |
| `created_at` | `timestamptz` | `DEFAULT now()` | |

### `agnipariksha_volunteers`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `display_name` | `text` | `NOT NULL` |
| `native_language` | `text` | `NOT NULL` |
| `consent_publish_name` | `boolean` | `NOT NULL DEFAULT false` |
| `consent_publish_audio` | `boolean` | `NOT NULL DEFAULT false` |
| `created_at` | `timestamptz` | `DEFAULT now()` |

### `agnipariksha_items`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `volunteer_id` | `uuid` | `REFERENCES agnipariksha_volunteers(id) ON DELETE CASCADE` |
| `item_type` | `text` | `CHECK (item_type IN ('own_name','surname','parent_name','hometown','college','address'))` |
| `expected_en` | `text` | `NOT NULL` |
| `expected_native` | `text` | `NOT NULL` |
| `audio_url` | `text` | `NULL` |
| `doc_image_url` | `text` | `NULL` |

### `agnipariksha_results`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `item_id` | `uuid` | `REFERENCES agnipariksha_items(id) ON DELETE CASCADE` |
| `step` | `text` | `CHECK (step IN ('hear','read','write','say'))` |
| `model_output` | `text` | `NOT NULL` |
| `auto_passed` | `boolean` | `NOT NULL` |
| `owner_passed` | `boolean` | `NULL` (set during `/agnipariksha/judge`) |
| `suggested_respelling` | `text` | `NULL` |
| `respelling_accepted` | `boolean` | `DEFAULT false` |
| `created_at` | `timestamptz` | `DEFAULT now()` |

### `pronunciation_fixes`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `original_name` | `text` | `NOT NULL` |
| `language_code` | `text` | `NOT NULL` |
| `accepted_respelling` | `text` | `NOT NULL` |
| `source_result_id` | `uuid` | `REFERENCES agnipariksha_results(id) ON DELETE SET NULL` |
| `created_at` | `timestamptz` | `DEFAULT now()` |
