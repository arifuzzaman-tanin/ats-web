import { registerLicense } from '@syncfusion/ej2-base'

/** Register a commercial or free Community License key before controls mount. */
export function registerSyncfusionLicense() {
  const licenseKey = import.meta.env.VITE_SYNCFUSION_LICENSE_KEY?.trim()
  if (licenseKey) registerLicense(licenseKey)
}
