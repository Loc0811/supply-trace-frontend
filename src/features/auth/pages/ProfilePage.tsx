import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { uploadAccountFile } from '@core/api/upload';
import { authApi } from '@core/auth/auth.api';
import { useAuthStore } from '@core/auth/auth.store';
import type { UpdateProfilePayload, UserGender } from '@core/auth/auth.types';
import { useUiStore } from '@core/ui/ui.store';
import { Badge, Button, ImageUploadField, Input, Select } from '@shared/components';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

const genderOptions = [
  { value: '', label: 'Chưa chọn' },
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
];

interface ProfileFormValues {
  fullName: string;
  phone: string;
  gender: '' | UserGender;
}

export function ProfilePage() {
  const actor = useAuthStore((state) => state.actor);
  const queryClient = useQueryClient();
  const user = actor?.user;
  const [avatarFileId, setAvatarFileId] = useState<string | null>(user?.avatarFileId ?? null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [clearAvatar, setClearAvatar] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    defaultValues: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
      gender: user?.gender ?? '',
    },
  });

  useEffect(() => {
    if (!user) return;
    reset({
      fullName: user.fullName ?? '',
      phone: user.phone ?? '',
      gender: user.gender ?? '',
    });
    setAvatarFileId(user.avatarFileId ?? null);
    setAvatarPreviewUrl(user.avatarUrl ?? null);
    setClearAvatar(false);
  }, [user, reset]);

  if (!actor || !user) return null;

  const busy = isSubmitting || uploadingAvatar;

  const onSubmit = handleSubmit(async (values) => {
    if (busy) return;
    const payload: UpdateProfilePayload = {};
    const nextName = values.fullName.trim();
    const nextPhone = values.phone.trim();
    const currentPhone = user.phone ?? '';
    const currentGender = user.gender ?? '';

    if (nextName !== user.fullName) payload.fullName = nextName;
    if (nextPhone !== currentPhone) {
      if (nextPhone) payload.phone = nextPhone;
      else payload.clearPhone = true;
    }
    if (values.gender !== currentGender) {
      if (values.gender) payload.gender = values.gender;
      else payload.clearGender = true;
    }
    if (clearAvatar && user.avatarFileId) {
      payload.clearAvatar = true;
    } else if (avatarFileId && avatarFileId !== user.avatarFileId) {
      payload.avatarFileId = avatarFileId;
    }

    if (!Object.keys(payload).length) {
      useUiStore.getState().toastInfo('Thông tin cá nhân chưa thay đổi.');
      return;
    }

    const version = getSessionVersion();
    try {
      const updated = await authApi.updateProfile(payload);
      if (version !== getSessionVersion()) return;
      const latestActor = useAuthStore.getState().actor;
      if (latestActor) useAuthStore.getState().setActor({ ...latestActor, user: updated });
      void queryClient.invalidateQueries();
      useUiStore.getState().toastSuccess('Đã cập nhật thông tin cá nhân.');
    } catch (error) {
      if (version !== getSessionVersion()) return;
      const problem = parseApiError(error);
      if (problem.status === 400) {
        if (problem.fieldErrors.fullName) setError('fullName', { message: 'Vui lòng kiểm tra lại họ và tên.' });
        if (problem.fieldErrors.phone) setError('phone', { message: 'Số điện thoại chưa hợp lệ.' });
        if (problem.fieldErrors.gender) setError('gender', { message: 'Giới tính không hợp lệ.' });
        if (Object.keys(problem.fieldErrors).length) return;
      }
      if (problem.status === 422 && /phone/i.test(problem.detail)) {
        setError('phone', { message: 'Số điện thoại cần 7–15 chữ số và chỉ gồm số, dấu +, -, (), khoảng trắng.' });
        return;
      }
      useUiStore.getState().toastError(
        problem.status === 422
          ? 'Thông tin hồ sơ chưa hợp lệ. Vui lòng kiểm tra lại.'
          : problem.status === 429
            ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
            : 'Chưa cập nhật được thông tin cá nhân. Vui lòng thử lại.',
      );
    }
  });

  return (
    <div className="max-w-3xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Thông tin cá nhân</h1>
          <p className="mt-2 text-[15px] text-on-surface-variant">
            Cập nhật ảnh đại diện, họ tên, số điện thoại và giới tính cho tài khoản của bạn.
          </p>
        </div>
        <Link
          to="/account/change-password"
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-outline-variant bg-surface-container-low px-4 text-sm font-semibold text-link hover:bg-surface"
        >
          <KeyRound size={16} aria-hidden="true" />
          Đổi mật khẩu
        </Link>
      </header>

      <section className="rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-8">
        <form noValidate onSubmit={onSubmit} className="space-y-6">
          <fieldset disabled={isSubmitting} className="space-y-6">
            <ImageUploadField
              label="Ảnh đại diện"
              hint="Tùy chọn. Hỗ trợ JPG, PNG, WEBP tối đa 5 MB."
              shape="circle"
              value={avatarPreviewUrl}
              upload={uploadAccountFile}
              onBusyChange={setUploadingAvatar}
              onUploaded={(file, previewUrl) => {
                setAvatarFileId(file.id);
                setAvatarPreviewUrl(previewUrl);
                setClearAvatar(false);
              }}
              onRemove={() => {
                setAvatarFileId(null);
                setAvatarPreviewUrl(null);
                setClearAvatar(true);
              }}
            />

            <div className="rounded-md border border-outline-variant bg-surface px-4 py-3">
              <p className="text-xs font-semibold text-on-surface-variant">Email đăng nhập</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold break-all text-on-surface">{user.email}</span>
                {user.emailVerifiedAt ? (
                  <Badge variant="success" size="sm">Đã xác minh</Badge>
                ) : (
                  <Link to="/account/verify-email" className="text-xs font-semibold text-link hover:underline">
                    Xác minh email ngay
                  </Link>
                )}
              </div>
            </div>

            <Input
              label="Họ và tên"
              required
              maxLength={200}
              placeholder="Nhập họ và tên"
              error={errors.fullName?.message}
              {...register('fullName', {
                setValueAs: (v: string) => v.trim(),
                required: 'Vui lòng nhập họ và tên.',
                maxLength: { value: 200, message: 'Họ và tên tối đa 200 ký tự.' },
              })}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label="Số điện thoại"
                type="tel"
                maxLength={30}
                placeholder="Ví dụ: 0912 345 678"
                hint="Tùy chọn."
                error={errors.phone?.message}
                {...register('phone', {
                  validate: (value) => {
                    const trimmed = value.trim();
                    if (!trimmed) return true;
                    const digits = trimmed.replace(/\D/g, '').length;
                    return (
                      (/^[0-9+().\s-]{7,20}$/.test(trimmed) && digits >= 7 && digits <= 15)
                      || 'Số điện thoại cần 7–15 chữ số và chỉ gồm số, +, -, (), khoảng trắng.'
                    );
                  },
                })}
              />

              <Select
                label="Giới tính"
                placeholder=""
                options={genderOptions}
                error={errors.gender?.message}
                {...register('gender')}
              />
            </div>
          </fieldset>

          <footer className="flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5">
            <Button type="submit" disabled={busy} loading={isSubmitting} loadingText="Đang lưu…">
              Lưu thay đổi
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
