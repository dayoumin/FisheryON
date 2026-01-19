# ⚠️ SECURITY WARNING: Never commit credentials to version control
# Load environment variables from .env.local or use secure credential management

if (-not $env:SUPABASE_URL) {
    Write-Error "SUPABASE_URL environment variable is required"
    exit 1
}

if (-not $env:SUPABASE_SERVICE_ROLE_KEY) {
    Write-Error "SUPABASE_SERVICE_ROLE_KEY environment variable is required for upload operations"
    exit 1
}

node upload-to-supabase.js