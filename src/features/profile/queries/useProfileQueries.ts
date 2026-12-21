import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  type UserAccountResponse,
} from '@/shared/api';
import { updateProfile } from '@/shared/domain';
import { mapAvatarUploadErrorMessage, mapUpdateAccountErrorMessage } from '../model/profile';

export type ProfileUpdateValues = {
  readonly fullName: string;
  readonly phoneNumber: string;
  readonly bio: string;
};

export function toUpdateMyAccountRequest(values: ProfileUpdateValues) {
  return {
    fullName: values.fullName,
    phoneNumber: values.phoneNumber,
  };
}

export function useProfileQueries({
  isAuthenticated,
  onAccountSaved,
  onAccountError,
  onAvatarSuccess,
  onAvatarRemoved,
  onAvatarError,
}: {
  readonly isAuthenticated: boolean;
  readonly onAccountSaved: () => void;
  readonly onAccountError: (message: string) => void;
  readonly onAvatarSuccess: () => void;
  readonly onAvatarRemoved: () => void;
  readonly onAvatarError: (message: string) => void;
}) {
  const queryClient = useQueryClient();

  const accountQuery = useQuery({
    queryKey: filmLinkQueryKeys.accounts.me(),
    queryFn: filmLinkApi.getMyAccount,
    staleTime: ORDER_STALE_TIME_MS,
    enabled: isAuthenticated,
  });

  const updateAccountMutation = useMutation({
    mutationFn: (values: ProfileUpdateValues) =>
      filmLinkApi.updateMyAccount(toUpdateMyAccountRequest(values)),
    onSuccess: (updated, values) => {
      onAccountSaved();
      updateProfile({
        fullName: updated.fullName,
        phoneNumber: updated.phoneNumber ?? '',
        bio: values.bio,
      });
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        updated,
      );
    },
    onError: (err) => onAccountError(mapUpdateAccountErrorMessage(err)),
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: {
      readonly uri: string;
      readonly name: string;
      readonly type: string;
      readonly blob?: Blob;
    }) => filmLinkApi.uploadMyAvatar(file),
    onSuccess: (updated) => {
      onAvatarSuccess();
      updateProfile({ avatarUrl: updated.avatarUrl ?? undefined });
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        updated,
      );
    },
    onError: (err) => onAvatarError(mapAvatarUploadErrorMessage(err)),
  });

  const removeAvatarMutation = useMutation({
    mutationFn: () => filmLinkApi.deleteMyAvatar(),
    onSuccess: () => {
      onAvatarRemoved();
      updateProfile({ avatarUrl: undefined });
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        (prev) => (prev ? { ...prev, avatarUrl: null, avatarBlobKey: null } : prev),
      );
    },
    onError: (err) => onAvatarError(mapAvatarUploadErrorMessage(err)),
  });

  return {
    accountQuery,
    updateAccountMutation,
    uploadAvatarMutation,
    removeAvatarMutation,
  };
}
