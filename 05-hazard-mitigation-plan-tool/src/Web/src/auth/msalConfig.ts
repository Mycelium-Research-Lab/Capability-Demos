import { Configuration, PublicClientApplication } from '@azure/msal-browser';

const clientId = import.meta.env.VITE_AZURE_CLIENT_ID || '';
const tenantId = import.meta.env.VITE_AZURE_TENANT_ID || '';
export const apiScope = import.meta.env.VITE_AZURE_API_SCOPE || '';

export const isEntraConfigured =
  Boolean(clientId) &&
  !clientId.startsWith('YOUR_') &&
  Boolean(tenantId) &&
  !tenantId.startsWith('YOUR_');

export const isDevAuthEnabled =
  (import.meta.env.VITE_ENABLE_DEV_AUTH ?? 'true').toLowerCase() === 'true';

export const msalConfig: Configuration = {
  auth: {
    clientId: clientId || '00000000-0000-0000-0000-000000000000',
    authority: `https://login.microsoftonline.com/${tenantId || 'common'}`,
    redirectUri: window.location.origin
  },
  cache: {
    cacheLocation: 'sessionStorage',
    storeAuthStateInCookie: false
  }
};

export const loginRequest = {
  scopes: apiScope ? [apiScope] : ['User.Read']
};

export const msalInstance = isEntraConfigured
  ? new PublicClientApplication(msalConfig)
  : null;
