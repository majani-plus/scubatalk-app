import { Image } from 'expo-image';
import { Component, type ReactNode, useState } from 'react';
import { Platform, Pressable, Image as RNImage, ScrollView, type TextStyle, View } from 'react-native';
import type { Attachment, Block, Inline, Mark } from 'scubatalk-sdk';
import { absUrl } from 'scubatalk-sdk';
import { makeStyles, type Theme, useTheme } from '@/theme';
import { Icon, SiteImage, Text } from '@/ui';
import { emojiView } from './emoji';
import { openLink, openUrl } from './links';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

type Props = { blocks: Block[]; onQuotePress?: (postId: number) => void };

/** Renders the SDK content tree with native components. No WebView. */
export function PostContent({ blocks, onQuotePress }: Props) {
  const st = useStyles();
  return (
    <View style={st.blocks}>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} onQuotePress={onQuotePress} />
      ))}
    </View>
  );
}

function BlockView({ block, onQuotePress }: { block: Block; onQuotePress?: (postId: number) => void }) {
  const t = useTheme();
  const st = useStyles();
  switch (block.type) {
    case 'paragraph':
      return <Paragraph inlines={block.children} align={block.align} />;
    case 'heading':
      return (
        <Text variant={block.level === 2 ? 'title3' : 'headline'} accessibilityRole="header">
          <Inlines inlines={block.children} t={t} />
        </Text>
      );
    case 'quote': {
      const jump = block.postId && onQuotePress ? () => onQuotePress(block.postId!) : undefined;
      return (
        <Pressable
          disabled={!jump}
          onPress={jump}
          accessibilityRole={jump ? 'button' : undefined}
          accessibilityHint={jump ? 'Jumps to the quoted post' : undefined}
          style={st.quote}
        >
          {!!block.author && (
            <Text variant="footnote" weight="700" color="ink2">
              {block.author} said
            </Text>
          )}
          <PostContent blocks={block.children} onQuotePress={onQuotePress} />
        </Pressable>
      );
    }
    case 'spoiler':
      return (
        <Spoiler title={block.title}>{<PostContent blocks={block.children} onQuotePress={onQuotePress} />}</Spoiler>
      );
    case 'code':
      return (
        <ScrollView horizontal style={st.code} contentContainerStyle={st.codeInner}>
          <Text selectable style={st.mono}>
            {block.code}
          </Text>
        </ScrollView>
      );
    case 'list':
      return (
        <View style={st.list}>
          {block.items.map((item, i) => (
            <View key={i} style={st.li}>
              <Text variant="body" color="ink2" style={st.bullet}>
                {block.ordered ? `${i + 1}.` : '•'}
              </Text>
              <View style={st.flex}>
                <PostContent blocks={item} onQuotePress={onQuotePress} />
              </View>
            </View>
          ))}
        </View>
      );
    case 'image':
      return <PostImage src={block.src} alt={block.alt} width={block.width} height={block.height} />;
    case 'embed':
      return (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${block.provider} video`}
          onPress={() => openUrl(block.url)}
          style={st.embed}
        >
          {block.thumbnailUrl ? <Image source={block.thumbnailUrl} style={st.embedImg} contentFit="cover" /> : null}
          <View style={st.play}>
            <Icon name="external" color="onNavy" />
            <Text variant="subhead" weight="700" color="onNavy">
              {block.provider}
            </Text>
          </View>
        </Pressable>
      );
    case 'unfurl':
      return (
        <Pressable accessibilityRole="link" onPress={() => openUrl(block.url)} style={st.unfurl}>
          {!!block.imageUrl && <Image source={block.imageUrl} style={st.unfurlImg} contentFit="cover" />}
          <View style={st.flex}>
            {!!block.site && (
              <Text variant="footnote" color="ink3" numberOfLines={1}>
                {block.site}
              </Text>
            )}
            <Text variant="headline" numberOfLines={2}>
              {block.title ?? block.url}
            </Text>
            {!!block.description && (
              <Text variant="footnote" color="ink2" numberOfLines={2}>
                {block.description}
              </Text>
            )}
          </View>
        </Pressable>
      );
    case 'table':
      return (
        <ScrollView horizontal>
          <View style={st.table}>
            {block.rows.map((row, r) => (
              <View key={r} style={[st.tr, row.header && { backgroundColor: t.colors.fill }]}>
                {row.cells.map((cell, c) => (
                  <View key={c} style={st.td}>
                    <Text variant="subhead" weight={row.header ? '700' : '400'}>
                      <Inlines inlines={cell} t={t} />
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    case 'rule':
      return <View style={st.rule} />;
    default:
      return null;
  }
}

/** A paragraph; inline images become their own rows so text stays selectable and wraps normally. */
function Paragraph({ inlines, align }: { inlines: Inline[]; align?: TextStyle['textAlign'] }) {
  const t = useTheme();
  const runs: (Inline[] | Extract<Inline, { type: 'image' }>)[] = [];
  for (const n of inlines) {
    if (n.type === 'image') runs.push(n);
    else if (Array.isArray(runs.at(-1))) (runs.at(-1) as Inline[]).push(n);
    else runs.push([n]);
  }
  return (
    <>
      {runs.map((r, i) =>
        Array.isArray(r) ? (
          isBlank(r) ? null : (
            <Text key={i} variant="body" selectable align={align}>
              <Inlines inlines={r} t={t} />
            </Text>
          )
        ) : (
          <PostImage key={i} src={r.src} alt={r.alt} width={r.width} height={r.height} />
        ),
      )}
    </>
  );
}

const isBlank = (r: Inline[]) => r.every((n) => (n.type === 'text' && !n.text.trim()) || n.type === 'break');

function Inlines({ inlines, t }: { inlines: Inline[]; t: Theme }) {
  return (
    <>
      {inlines.map((n, i) => {
        switch (n.type) {
          case 'text': {
            const link = n.marks?.find((m): m is Extract<Mark, { type: 'link' }> => m.type === 'link');
            return (
              <Text
                key={i}
                style={markStyle(n.marks, t)}
                onPress={link ? () => openLink(link.target) : undefined}
                accessibilityRole={link ? 'link' : undefined}
              >
                {n.text}
              </Text>
            );
          }
          case 'break':
            return '\n';
          case 'mention':
            return (
              <Text key={i} style={{ color: t.colors.link, fontWeight: '600' }}>
                @{n.username}
              </Text>
            );
          case 'emoji': {
            const e = emojiView(n.alt, n.src);
            if ('text' in e) return e.text;
            const uri = absUrl(e.image) ?? e.image;
            const size = 20 * t.textScale;
            // RN's Image (not expo-image) can sit inline inside Text.
            return (
              <RNImage key={i} source={{ uri }} style={{ width: size, height: size }} accessibilityLabel={n.alt} />
            );
          }
          default:
            return null;
        }
      })}
    </>
  );
}

function markStyle(marks: Mark[] | undefined, t: Theme): TextStyle | undefined {
  if (!marks?.length) return undefined;
  const s: { -readonly [K in keyof TextStyle]: TextStyle[K] } = {};
  const deco: string[] = [];
  for (const m of marks) {
    if (m.type === 'bold') s.fontWeight = '700';
    else if (m.type === 'italic') s.fontStyle = 'italic';
    else if (m.type === 'underline') deco.push('underline');
    else if (m.type === 'strike') deco.push('line-through');
    else if (m.type === 'code') {
      s.fontFamily = MONO;
      s.backgroundColor = t.colors.fill;
    } else if (m.type === 'link') {
      s.color = t.colors.link;
      deco.push('underline');
    }
    // 'color' marks are ignored on purpose: arbitrary colours break contrast in both themes.
  }
  if (deco.length) s.textDecorationLine = deco.join(' ') as TextStyle['textDecorationLine'];
  return s;
}

/**
 * Image with a reserved box so nothing shifts under the reader while it loads. Never drawn bigger than
 * its own pixels: without size attributes, the box shrinks to the image's natural size once it loads, so
 * a favicon or tiny logo stays small instead of being blown up into a blurry banner. Pixels map to
 * points 1:1, as on the site.
 */
function PostImage({ src, alt, width, height }: { src: string; alt?: string; width?: number; height?: number }) {
  const st = useStyles();
  const [natural, setNatural] = useState<{ w: number; h: number }>();
  const w = width ?? natural?.w;
  const h = height ?? natural?.h;
  const ratio = w && h ? Math.max(0.5, Math.min(2.5, w / h)) : 4 / 3;
  const uri = absUrl(src) ?? src;
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={alt || 'Image'}
      onPress={() => openUrl(uri)}
      style={[st.image, { aspectRatio: ratio, maxWidth: w }]}
    >
      {/* SiteImage: members-only attachments need the session cookies (Android). */}
      <SiteImage
        uri={uri}
        style={st.fill}
        contentFit="contain"
        onSize={width && height ? undefined : (iw, ih) => iw > 0 && ih > 0 && setNatural({ w: iw, h: ih })}
      />
    </Pressable>
  );
}

/**
 * A post's Attachments list (files attached but not placed in the text): pictures at full size, like inline ones,
 * and other files as rows that open them.
 */
export function PostAttachments({ items }: { items: readonly Attachment[] }) {
  const st = useStyles();
  if (!items.length) return null;
  return (
    <View style={st.blocks}>
      {items.map((a) =>
        a.type === 'image' ? (
          <PostImage key={a.id} src={a.url} alt={a.name} />
        ) : (
          <Pressable
            key={a.id}
            accessibilityRole="link"
            accessibilityLabel={a.name || 'Attachment'}
            onPress={() => openUrl(a.url)}
            style={st.file}
          >
            {a.thumbnailUrl ? (
              <SiteImage uri={a.thumbnailUrl} style={st.fileThumb} contentFit="cover" />
            ) : (
              <Icon name="link" color="ink2" />
            )}
            <Text variant="subhead" weight="600" numberOfLines={1} style={st.flex}>
              {a.name || 'Attachment'}
            </Text>
            <Icon name="external" size={16} color="ink3" />
          </Pressable>
        ),
      )}
    </View>
  );
}

function Spoiler({ title, children }: { title?: string; children: ReactNode }) {
  const st = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <View style={st.quote}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={st.spoilerHead}
      >
        <Icon name={open ? 'collapse' : 'expand'} size={14} color="ink2" />
        <Text variant="subhead" weight="700" color="ink2">
          {title ? `Spoiler: ${title}` : 'Spoiler'}
        </Text>
      </Pressable>
      {open && children}
    </View>
  );
}

/** One malformed post must not blank the whole thread. */
export class PostErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const useStyles = makeStyles((t) => ({
  blocks: { gap: t.space.m },
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  quote: { backgroundColor: t.colors.fill, borderRadius: t.radius.quote, padding: t.space.m, gap: t.space.xs },
  spoilerHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, minHeight: 32 },
  code: { backgroundColor: t.colors.fill, borderRadius: t.radius.input },
  codeInner: { padding: t.space.m },
  mono: { fontFamily: MONO, fontSize: 14, lineHeight: 20, color: t.colors.ink },
  list: { gap: t.space.xs },
  li: { flexDirection: 'row', gap: t.space.s },
  bullet: { minWidth: 18 },
  image: {
    width: '100%',
    alignSelf: 'center',
    maxHeight: 460,
    borderRadius: t.radius.input,
    overflow: 'hidden',
    backgroundColor: t.colors.fill,
  },
  embed: {
    aspectRatio: 16 / 9,
    borderRadius: t.radius.input,
    overflow: 'hidden',
    backgroundColor: t.colors.navy,
    justifyContent: 'flex-end',
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    padding: t.space.m,
    minHeight: t.size.touchMin,
    borderRadius: t.radius.input,
    backgroundColor: t.colors.fill,
  },
  fileThumb: { width: 40, height: 40, borderRadius: t.radius.input },
  embedImg: { ...({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const) },
  play: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    padding: t.space.m,
    backgroundColor: t.colors.scrim,
  },
  unfurl: {
    flexDirection: 'row',
    gap: t.space.m,
    padding: t.space.m,
    borderRadius: t.radius.input,
    borderWidth: 1,
    borderColor: t.colors.line,
  },
  unfurlImg: { width: 64, height: 64, borderRadius: 10 },
  table: { borderWidth: 1, borderColor: t.colors.lineStrong, borderRadius: 10, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  td: { minWidth: 96, padding: t.space.s, borderRightWidth: 1, borderBottomWidth: 1, borderColor: t.colors.line },
  rule: { height: 1, backgroundColor: t.colors.lineStrong },
}));
