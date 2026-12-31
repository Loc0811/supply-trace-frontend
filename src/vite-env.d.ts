/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEV_PROXY_TARGET?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_OSM_TILE_URL?: string;
  readonly VITE_OSM_TILE_BACKUP_URL?: string;
  readonly VITE_OSRM_ROUTE_URL?: string;
  readonly VITE_GPS_SEND_INTERVAL_MS?: string;
  readonly VITE_PHOTON_SEARCH_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
