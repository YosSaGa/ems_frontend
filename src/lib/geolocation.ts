// Shared browser GPS capture -- used by both Employee Attendance
// (AttendanceClockCard) and Job Check-in/Check-out (CheckInDialog/
// CheckOutDialog) so the two independent attendance concepts capture
// evidence the same way without duplicating this helper. Resolves to null
// (never rejects) when geolocation is unavailable or denied -- every
// check-in/check-out flow must still work with no GPS permission granted.
export function getGeolocation(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  });
}
