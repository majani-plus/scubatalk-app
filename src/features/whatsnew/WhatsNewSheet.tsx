import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { makeStyles } from '@/theme';
import { Button, Icon, Text, useSheetClose } from '@/ui';
import { feedbackPostUrl, WHATS_NEW, type WhatsNewItem } from './notes';
import { markWhatsNewSeen } from './whatsNew';

const openPost = (id: number) => void WebBrowser.openBrowserAsync(feedbackPostUrl(id)).catch(() => {});

/**
 * What's New: a short list of what changed, shown once after an update (and from Settings). Items that came
 * from the feedback board link to their posts, so people see their ideas land. One button; drag down or tap out too.
 */
export function WhatsNewSheet() {
  const st = useStyles();
  const close = useSheetClose();
  useEffect(markWhatsNewSeen, []);
  return (
    <View style={st.sheet}>
      <ScrollView style={st.scroll} contentContainerStyle={st.body} bounces={false}>
        <View style={st.head}>
          <Text variant="title2" accessibilityRole="header">
            What’s new
          </Text>
          <Text variant="bodyUI" color="ink2">
            ScubaTalk {WHATS_NEW.version}. Most of this came from your feedback: thank you!
          </Text>
        </View>
        {WHATS_NEW.items
          .filter((item) => !item.android || Platform.OS === 'android')
          .map((item) => (
            <Item key={item.title} item={item} />
          ))}
      </ScrollView>
      {/* Pinned under the list, so it's always one tap away however long the list or large the text. */}
      <View style={st.footer}>
        <Button block title="Continue" onPress={close} />
      </View>
    </View>
  );
}

function Item({ item }: { item: WhatsNewItem }) {
  const st = useStyles();
  return (
    <View style={st.item}>
      <View style={st.tile}>
        <Icon name={item.icon} size={20} color="onContainer" />
      </View>
      <View style={st.text}>
        <Text variant="headline">{item.title}</Text>
        <Text variant="subhead" color="ink2">
          {item.text}
        </Text>
        {!!item.posts?.length && (
          <View style={st.links}>
            {item.posts.map((id) => (
              <Pressable
                key={id}
                accessibilityRole="link"
                accessibilityLabel={`Feedback post ${id}`}
                hitSlop={10}
                onPress={() => openPost(id)}
              >
                <Text variant="footnote" weight="600" color="link">
                  Feedback #{id}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  sheet: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  body: { paddingHorizontal: t.space.xxl, paddingTop: t.space.s, paddingBottom: t.space.l, gap: t.space.l },
  footer: { paddingHorizontal: t.space.xxl, paddingTop: t.space.m },
  head: { gap: t.space.xs, marginBottom: t.space.xs },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.l },
  tile: {
    width: t.size.iconTile,
    height: t.size.iconTile,
    borderRadius: t.radius.tile,
    backgroundColor: t.colors.container,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.l, marginTop: 2 },
}));
