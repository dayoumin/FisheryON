// Global type declarations

/**
 * Window interface extension for API response tracking
 * Used by UsageLimitInfo component to access API call metadata
 */
interface Window {
  lastApiResponse?: Response;
}
