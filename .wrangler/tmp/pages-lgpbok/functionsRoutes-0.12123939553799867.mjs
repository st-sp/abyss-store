import { onRequestPost as __api_credentials_encrypt_ts_onRequestPost } from "/app/applet/functions/api/credentials/encrypt.ts"
import { onRequestPost as __api_credentials_purge_ts_onRequestPost } from "/app/applet/functions/api/credentials/purge.ts"
import { onRequestPost as __api_credentials_reveal_ts_onRequestPost } from "/app/applet/functions/api/credentials/reveal.ts"
import { onRequestGet as __api_health_ts_onRequestGet } from "/app/applet/functions/api/health.ts"
import { onRequest as __api___path___ts_onRequest } from "/app/applet/functions/api/[[path]].ts"

export const routes = [
    {
      routePath: "/api/credentials/encrypt",
      mountPath: "/api/credentials",
      method: "POST",
      middlewares: [],
      modules: [__api_credentials_encrypt_ts_onRequestPost],
    },
  {
      routePath: "/api/credentials/purge",
      mountPath: "/api/credentials",
      method: "POST",
      middlewares: [],
      modules: [__api_credentials_purge_ts_onRequestPost],
    },
  {
      routePath: "/api/credentials/reveal",
      mountPath: "/api/credentials",
      method: "POST",
      middlewares: [],
      modules: [__api_credentials_reveal_ts_onRequestPost],
    },
  {
      routePath: "/api/health",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_health_ts_onRequestGet],
    },
  {
      routePath: "/api/:path*",
      mountPath: "/api",
      method: "",
      middlewares: [],
      modules: [__api___path___ts_onRequest],
    },
  ]