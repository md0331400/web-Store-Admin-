// Mode selection: mock (default) or live (real backend).
// The mock adapter implements the exact same AdminApi interface as the live
// client, so UI code never branches on the mode — it only DISPLAYS it
// (MockBadge). Live mode requires the backend to allowlist this origin
// (ALLOWED_ORIGINS) and a real enrolled admin; it is inactive by default.

import { config } from '../config'
import { liveApi, type AdminApi } from './admin'
import { mockApi } from '../mock/adapter'

export const api: AdminApi = config.apiMode === 'live' ? liveApi : mockApi

/** True while the panel runs against mock data (default). */
export const isMockMode = config.apiMode === 'mock'

export type { AdminApi }
