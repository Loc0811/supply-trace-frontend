import { apiClient } from '@core/api/client';
import type { GpsSample } from '../types';

export async function readDriverPosition(timeoutMs = 10000) {
  if (!window.isSecureContext) throw new Error('Mở trang bằng HTTPS hoặc localhost để dùng định vị.');
  if (!navigator.geolocation) throw new Error('Trình duyệt không hỗ trợ định vị.');
  try {
    const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }));
    const { latitude, longitude, accuracy } = position.coords;
    if (![latitude, longitude, accuracy].every(Number.isFinite) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0) throw new Error('Dữ liệu vị trí chưa hợp lệ.');
    return { latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)), accuracyMeters: accuracy, occurredAt: new Date(position.timestamp).toISOString() };
  } catch (error) {
    const code = (error as GeolocationPositionError).code;
    throw new Error(code === 1 ? 'Quyền vị trí bị chặn. Hãy cho phép trình duyệt và bật định vị trên thiết bị.' : code === 3 ? 'Đã hết thời gian chờ vị trí. Hãy thử lại.' : 'Chưa lấy được vị trí hiện tại. Kiểm tra định vị và kết nối mạng.');
  }
}
export function watchDriverPosition(onSample: (sample: Omit<GpsSample, 'sampleId'>) => void, onError: (error: Error & { code?: number }) => void) {
  if (!window.isSecureContext) throw new Error('Mở trang bằng HTTPS hoặc localhost để dùng định vị.');
  if (!navigator.geolocation) throw new Error('Trình duyệt không hỗ trợ định vị.');
  const id = navigator.geolocation.watchPosition((position) => {
    const { latitude, longitude, accuracy } = position.coords;
    if (![latitude, longitude, accuracy, position.timestamp, new Date(position.timestamp).getTime()].every(Number.isFinite) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0) {
      onError(new Error('Dữ liệu vị trí chưa hợp lệ.')); return;
    }
    onSample({ latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)), accuracyMeters: accuracy, occurredAt: new Date(position.timestamp).toISOString() });
  }, ({ code }) => onError(Object.assign(new Error(code === 1 ? 'Quyền vị trí bị chặn. Hãy cho phép trình duyệt và bật định vị trên thiết bị.'
    : code === 3 ? 'Đã hết thời gian chờ vị trí. Đang chờ tín hiệu GPS mới.' : 'Chưa lấy được vị trí. Kiểm tra định vị và kết nối mạng.'), { code })),
  { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  return () => navigator.geolocation.clearWatch(id);
}

export function sendDriverGps(tripId: string, samples: GpsSample | GpsSample[]) {
  return apiClient.post('/trips/' + encodeURIComponent(tripId) + '/gps', samples);
}
