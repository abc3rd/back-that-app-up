// Location tagging is off unless the person turns it on (Dec 30 recheck).
// Settings already saved on a device kept the old "on" default, so switch it
// off once; the person can turn it back on in Settings > Storage.
export const LOCATION_DEFAULT_OFF_KEY = 'btau.locationDefaultedOff';

export function applyLocationDefaultOff(settings, storage) {
  if (storage.getItem(LOCATION_DEFAULT_OFF_KEY) === '1') return settings;
  storage.setItem(LOCATION_DEFAULT_OFF_KEY, '1');
  return { ...settings, locationTagging: false };
}
