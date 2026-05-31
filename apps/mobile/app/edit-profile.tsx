import type { AcceptedUploadMimeType, UpdateProfileRequest, Visibility } from '@legible/types';
import { VISIBILITY_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { UsernameSchema } from '@legible/validators';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { uploadImageAsset } from '../src/api/media';
import { checkUsernameAvailable, updateProfile } from '../src/api/profile';
import { useSession } from '../src/auth/useSession';
import { FormError, ScreenContainer } from '../src/components/forms';
import { Avatar, Button, Card, Chip, Icon, TextField } from '../src/ui';

type Availability = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

export default function EditProfileScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useSession();
  const originalUsername = profile?.username ?? '';
  const [username, setUsername] = useState(originalUsername);
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [visibility, setVisibility] = useState<Visibility>(
    profile?.default_visibility ?? 'friends',
  );
  const [avatarAssetId, setAvatarAssetId] = useState<string | null>(null);
  const [availability, setAvailability] = useState<Availability>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const token = session?.access_token;

  // Debounced @handle availability — only when the handle actually changed (SI9).
  useEffect(() => {
    if (username.length === 0 || username === originalUsername) {
      setAvailability('idle');
      return;
    }
    if (!UsernameSchema.safeParse(username).success) {
      setAvailability('invalid');
      return;
    }
    setAvailability('checking');
    const handle = username;
    const timer = setTimeout(() => {
      if (!token) return;
      void checkUsernameAvailable(token, handle)
        .then((r) => setAvailability(r.available ? 'available' : 'taken'))
        .catch(() => setAvailability('idle'));
    }, 350);
    return () => clearTimeout(timer);
  }, [username, token, originalUsername]);

  async function pickAvatar(): Promise<void> {
    if (!session) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    try {
      const uploaded = await uploadImageAsset(session.access_token, {
        uri: asset.uri,
        mimeType: (asset.mimeType ?? 'image/jpeg') as AcceptedUploadMimeType,
        byteSize: asset.fileSize ?? 0,
        width: asset.width,
        height: asset.height,
        ...(asset.fileName ? { fileName: asset.fileName } : {}),
      });
      setAvatarAssetId(uploaded.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload that photo.');
    }
  }

  async function submit(): Promise<void> {
    if (!session) {
      setError('Your session expired. Please sign in again.');
      return;
    }
    if (displayName.trim().length === 0) {
      setError('Please enter a display name.');
      return;
    }
    const handleChanged = username !== originalUsername;
    if (handleChanged && !UsernameSchema.safeParse(username).success) {
      setError('Username must be 3–20 characters of a–z, 0–9, or _.');
      return;
    }
    if (availability === 'taken') {
      setError('That username is taken.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const body: UpdateProfileRequest = {
        displayName,
        bio: bio.trim().length > 0 ? bio : null,
        defaultVisibility: visibility,
        ...(handleChanged ? { username } : {}),
        ...(avatarAssetId ? { avatarMediaAssetId: avatarAssetId } : {}),
      };
      await updateProfile(session.access_token, body);
      await refreshProfile();
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not save your profile.';
      if (/taken/i.test(message)) {
        setAvailability('taken');
        setError('That username is taken.');
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.xxl,
          fontWeight: tokens.fontWeight.bold,
          textAlign: 'center',
        }}
      >
        Edit Profile
      </Text>
      <View style={{ alignItems: 'center', gap: tokens.spacing.sm }}>
        <Avatar url={profile?.avatar_url ?? undefined} name={displayName} size={96} />
        <Pressable
          testID="change-photo-button"
          accessibilityRole="button"
          onPress={() => void pickAvatar()}
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: tokens.color.surface,
            borderWidth: 1,
            borderColor: tokens.color.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: -34,
            marginLeft: 68,
          }}
        >
          <Icon name="camera" size={18} color={tokens.color.accent} />
        </Pressable>
        {avatarAssetId ? (
          <Text style={{ color: tokens.color.accent, fontSize: tokens.fontSize.sm }}>
            Photo selected
          </Text>
        ) : null}
      </View>
      <TextField
        testID="edit-username-field"
        icon="at"
        placeholder="Username"
        value={username}
        onChangeText={(t) => setUsername(t.toLowerCase().replace(/^@+/, ''))}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {availability === 'checking' || availability === 'available' || availability === 'taken' ? (
        <Text
          testID="edit-username-availability"
          style={{
            color: availability === 'taken' ? tokens.color.accent : tokens.color.textMuted,
            fontSize: tokens.fontSize.sm,
          }}
        >
          {availability === 'checking'
            ? 'Checking availability…'
            : availability === 'available'
              ? 'Available'
              : 'Taken'}
        </Text>
      ) : null}
      <TextField
        icon="person"
        placeholder="Display name"
        value={displayName}
        onChangeText={setDisplayName}
      />
      <TextField icon="edit" placeholder="Bio" value={bio} onChangeText={setBio} multiline />
      <Card style={{ gap: tokens.spacing.sm }}>
        <Text style={{ fontSize: tokens.fontSize.sm, color: tokens.color.textMuted }}>
          Default visibility for new ratings
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
          {VISIBILITY_VALUES.map((v) => (
            <Chip
              key={v}
              testID={`visibility-${v}`}
              label={v}
              selected={visibility === v}
              onPress={() => setVisibility(v)}
            />
          ))}
        </View>
      </Card>
      <FormError message={error} />
      <Button
        testID="save-profile-button"
        label={busy ? 'Saving...' : 'Save Changes'}
        disabled={busy || availability === 'taken' || availability === 'invalid'}
        onPress={() => void submit()}
      />
    </ScreenContainer>
  );
}
