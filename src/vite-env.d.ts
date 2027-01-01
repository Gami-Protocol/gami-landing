/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_APP_STORE_URL?: string;
  readonly VITE_PLAY_STORE_URL?: string;
  readonly VITE_TESTFLIGHT_URL?: string;
  readonly VITE_CHROME_STORE_URL?: string;
  readonly VITE_DOCS_URL?: string;
  readonly VITE_PARTNERS_API_URL?: string;
  readonly VITE_PORTAL_URL?: string;
  readonly VITE_GAMI_TOKEN_ADDRESS?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
