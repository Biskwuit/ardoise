import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Href, router } from 'expo-router';

import { Avatar } from '@/components/Avatar';
import { avatarOf, clearAvatar, loadPronoteAvatar, pickAvatar } from '@/lib/avatar';
import { openUrl } from '@/components/Attachments';
import { Badge, IconName, ListGroup, ListItem, Screen, SectionHeader, snack } from '@/components/m3';
import { TKey, useI18n } from '@/i18n';
import { TabLocation } from '@/pronote/api';
import { useHomeLinks, useInstanceInfo } from '@/pronote/queries';
import { useActiveAccount } from '@/store/accounts';

type Entry = { key: string; label: TKey; icon: IconName; href: Href; tab?: number; badge?: number };

export default function More() {
  const { t } = useI18n();
  const account = useActiveAccount();
  const info = useInstanceInfo();
  const links = useHomeLinks();
  const tabs = info.data?.tabs;
  const [busy, setBusy] = useState<'pick' | 'pronote' | null>(null);
  const run = async (fn: () => Promise<boolean>, kind: 'pick' | 'pronote' = 'pick') => {
    if (!account || busy) return;
    setBusy(kind);
    try {
      const ok = await fn();
      if (ok) snack(t('avatar.done'));
      else if (kind === 'pronote') snack(t('avatar.none'));
    } catch (e) {
      snack(e instanceof Error && e.message === 'permission' ? t('avatar.permission') : t('avatar.error'));
    } finally {
      setBusy(null);
    }
  };

  const entries: Entry[] = [
    { key: 'friends', label: 'friends.title', icon: 'trophy-outline', href: '/friends' },
    { key: 'bus', label: 'bus.title', icon: 'bus', href: '/bus' },
    { key: 'assistant', label: 'ai.title', icon: 'shimmer', href: '/assistant' },
    { key: 'notebook', label: 'more.notebook', icon: 'clipboard-text-clock-outline', href: '/notebook', tab: TabLocation.Notebook },
    { key: 'menu', label: 'more.menu', icon: 'silverware-fork-knife', href: '/menu', tab: TabLocation.Menus },
    { key: 'resources', label: 'more.resources', icon: 'bookshelf', href: '/resources', tab: TabLocation.Resources },
    { key: 'account', label: 'more.account', icon: 'card-account-details-outline', href: '/account', tab: TabLocation.Account },
  ];
  const visible = entries.filter((x) => !tabs || x.tab === undefined || tabs.includes(x.tab));

  return (
    <Screen back title={t('more.title')}>
      <ListGroup>
        <ListItem
          segmented
          first
          last
          leading={<Avatar url={avatarOf(account)} name={account?.displayName ?? '?'} size={40} />}
          title={account?.displayName ?? ''}
          subtitle={[account?.className, account?.school].filter(Boolean).join(' · ')}
          onPress={() => router.push('/accounts')}
        />
      </ListGroup>

      <SectionHeader title={t('avatar.title')} />
      <ListGroup>
        <ListItem segmented first icon="image-outline" title={t('avatar.pick')} onPress={() => run(() => pickAvatar(account!.id))} trailing={busy === 'pick' ? <ActivityIndicator /> : null} />
        <ListItem
          segmented
          last={!account?.customAvatar}
          icon="cloud-download-outline"
          title={t('avatar.pronote')}
          subtitle={t('avatar.pronoteSub')}
          onPress={() => run(() => loadPronoteAvatar(account!.id), 'pronote')}
          trailing={busy === 'pronote' ? <ActivityIndicator /> : null}
        />
        {account?.customAvatar ? <ListItem segmented last icon="close-circle-outline" title={t('avatar.remove')} onPress={() => clearAvatar(account.id)} /> : null}
      </ListGroup>

      <SectionHeader title={t('tab.more')} />
      <ListGroup>
        {visible.map((x, i) => (
          <ListItem key={x.key} segmented first={i === 0} last={i === visible.length - 1} icon={x.icon} title={t(x.label)} trailing={x.badge ? <Badge count={x.badge} /> : null} onPress={() => router.push(x.href)} />
        ))}
      </ListGroup>

      {links.data?.links.length ? (
        <>
          <SectionHeader title={t('more.links')} />
          <ListGroup>
            {links.data.links.map((l, i, a) => (
              <ListItem key={l.url} segmented first={i === 0} last={i === a.length - 1} icon="link-variant" title={l.name} subtitle={l.description || undefined} lines={1} onPress={() => openUrl(l.url)} />
            ))}
          </ListGroup>
        </>
      ) : null}

      <SectionHeader title={t('set.title')} />
      <ListGroup>
        <ListItem segmented first icon="cog-outline" title={t('more.settings')} onPress={() => router.push('/settings')} />
        <ListItem segmented icon="account-multiple-outline" title={t('more.accounts')} onPress={() => router.push('/accounts')} />
        <ListItem segmented last icon="open-in-new" title={t('more.openWeb')} onPress={() => account && openUrl(account.url)} />
      </ListGroup>
    </Screen>
  );
}
