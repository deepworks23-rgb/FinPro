interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_ESCALEPAY_MONTHLY_URL?: string;
  readonly VITE_ESCALEPAY_YEARLY_URL?: string;
}

interface ImportMeta {
  readonly env?: ImportMetaEnv;
}

declare module '*.css';
