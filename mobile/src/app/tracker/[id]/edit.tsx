import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Platform, View } from 'react-native';
import { TrackerForm } from '@/components/TrackerForm';
import { Button, Loading, Screen, Txt } from '@/components/ui';
import { useDeleteTracker, useTracker, useUpdateTracker } from '@/lib/queries';
import { t } from '@/lib/i18n';
import { colors } from '@/theme';

export default function EditTracker() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: tracker, isLoading } = useTracker(id);
  const update = useUpdateTracker(id);
  const remove = useDeleteTracker();

  if (isLoading || !tracker) return <Loading variant="form" />;

  // Which button is waiting for the server (archive and save use the same request)
  const archiving = update.isPending && !!update.variables && 'archived' in update.variables;
  const saving = update.isPending && !archiving;
  const busy = update.isPending || remove.isPending;

  const doDelete = () =>
    remove.mutate(id, {
      onSuccess: () => {
        router.dismissAll();
        router.replace('/(tabs)/trackers');
      },
    });

  const confirmDelete = () => {
    const msg = t('All history for this tracker will be deleted permanently.');
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(msg)) doDelete();
    } else
      Alert.alert(t('Delete tracker?'), msg, [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Delete'), style: 'destructive', onPress: doDelete },
      ]);
  };

  return (
    <Screen edges={['bottom']}>
      <TrackerForm
        initial={{ type: tracker.type, category: tracker.category, name: tracker.name, icon: tracker.icon, color: tracker.color, config: tracker.config }}
        submitLabel="Save changes"
        submitting={saving}
        error={update.error?.message}
        onSubmit={(d) => update.mutate({ name: d.name, category: d.category, icon: d.icon, color: d.color, config: d.config }, { onSuccess: () => router.back() })}
      />
      <View style={{ gap: 10, marginTop: 28 }}>
        <Button
          title={tracker.archived ? 'Unarchive' : 'Archive (hide, keep history)'}
          variant="secondary"
          icon="archive-outline"
          loading={archiving}
          disabled={busy}
          onPress={() => update.mutate({ archived: !tracker.archived }, { onSuccess: () => router.back() })}
        />
        <Button title="Delete tracker" variant="ghost" icon="delete-outline" loading={remove.isPending} disabled={busy} onPress={confirmDelete} />
        {remove.error ? <Txt variant="caption" center color={colors.red}>{remove.error.message}</Txt> : null}
      </View>
    </Screen>
  );
}
