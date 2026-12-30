import { useEffect, useRef, useState } from 'react';
import { useUiStore } from '@core/ui/ui.store';
import { reverseAddress } from './address.api';

function getPosition(precise: boolean) {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: precise, timeout: precise ? 10000 : 7000, maximumAge: precise ? 0 : 60000,
    });
  });
}

export function useCurrentLocation(setPoint: (lat: number, lng: number) => void, setAddress: (address: string) => void) {
  const [progress, setProgress] = useState<'position' | 'address' | null>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function cancel() {
    if (!pending.current) return;
    pending.current.abort();
    pending.current = null;
    setProgress(null);
  }

  async function selectLocation(point?: { latitude: number; longitude: number }) {
    const { toastError, toastWarning } = useUiStore.getState();
    cancel();
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    try {
      if (!point) {
        if (!window.isSecureContext) return toastError('Hãy mở trang bằng HTTPS hoặc localhost để dùng vị trí hiện tại.');
        if (!navigator.geolocation) return toastError('Trình duyệt này không hỗ trợ định vị. Bạn có thể đặt ghim trên bản đồ.');
        setProgress('position');
        const { coords } = await getPosition(true).catch((error) => {
          if (signal.aborted || (error.code !== 2 && error.code !== 3)) throw error;
          return getPosition(false);
        });
        if (signal.aborted) return;
        if (coords.accuracy > 100) toastWarning('Vị trí chỉ mang tính gần đúng. Hãy kiểm tra và kéo ghim đến đúng địa điểm.');
        point = coords;
      }

      setPoint(point.latitude, point.longitude);
      setProgress('address');
      const address = await reverseAddress(point.latitude, point.longitude, signal).catch(() => '');
      if (signal.aborted) return;
      if (address) setAddress(address);
      else toastWarning('Đã lấy được tọa độ nhưng chưa tìm được địa chỉ. Hãy kiểm tra hoặc nhập địa chỉ thủ công.');
    } catch (error) {
      if (signal.aborted) return;
      const { code } = error as GeolocationPositionError;
      if (code === 1) toastError('Quyền vị trí bị chặn. Hãy cho phép trang web dùng vị trí và bật định vị trên thiết bị.');
      else if (code === 3) toastError('Đã hết thời gian chờ vị trí. Hãy thử lại hoặc đặt ghim trên bản đồ.');
      else toastError('Thiết bị chưa xác định được vị trí. Hãy kiểm tra dịch vụ định vị và kết nối mạng.');
    } finally {
      if (!signal.aborted) {
        pending.current = null;
        setProgress(null);
      }
    }
  }

  return {
    locate: () => selectLocation(),
    selectMapPoint: (latitude: number, longitude: number) => selectLocation({ latitude, longitude }),
    cancel,
    progress,
  };
}
