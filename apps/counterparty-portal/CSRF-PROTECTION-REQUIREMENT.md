# CSRF Protection Requirement

The counterparty-portal requires CSRF protection for all state-changing operations.

## Current State
- No CSRF tokens implemented
- No Origin/Referer header validation

## Required Backend Changes
1. Generate CSRF tokens on session creation
2. Validate CSRF tokens on all POST/PUT/DELETE requests
3. Return CSRF token in response headers
4. Implement SameSite cookie attribute

## Required Frontend Changes (when backend ready)
1. Fetch CSRF token on page load
2. Include CSRF token in all state-changing API calls
3. Handle CSRF token expiration and refresh

## Priority
HIGH - Should be implemented before production deployment

## Estimated Effort
Backend: 16 hours
Frontend: 8 hours
Total: 24 hours
