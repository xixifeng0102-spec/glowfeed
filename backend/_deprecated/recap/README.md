# Deprecated: Recap Generation (Python Backend)

This code was the original Python/FastAPI implementation of recap generation.
It has been **moved to a Supabase Edge Function** for serverless operation.

**New location:** `supabase/functions/recap/index.ts`

## Files in this archive

| File | Original location |
|------|------------------|
| `api_recap.py` | `backend/app/api/recap.py` |
| `service.py` | `backend/app/services/recap/service.py` |
| `generator.py` | `backend/app/services/recap/generator.py` |
| `__init__.py` | `backend/app/services/recap/__init__.py` |
| `test_recap_endpoint.py` | `backend/tests/test_recap_endpoint.py` |
| `test_recap_generator.py` | `backend/tests/test_recap_generator.py` |

## Why moved?

The recap wasn't displaying because the Python backend needed to be running with `OPENAI_API_KEY` set. Moving to a Supabase Edge Function makes it serverless — no Python backend needed for recap to work.
