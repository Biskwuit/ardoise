import { Fragment } from 'react';
import { View } from 'react-native';

import { NText } from '@/components/ui/List';

/** Tiny markdown subset for AI answers: paragraphs, "-"/"*"/"1." lists, **bold**. */
function Inline({ text, color }: { text: string; color?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <NText color={color} style={{ lineHeight: 22 }}>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') ? (
          <NText key={i} heading="b" color={color}>
            {p.slice(2, -2)}
          </NText>
        ) : (
          <Fragment key={i}>{p.replace(/(^|\s)\*([^*]+)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1')}</Fragment>
        ),
      )}
    </NText>
  );
}

export function Markdown({ text, color }: { text: string; color?: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((b, i) => {
        const lines = b.split('\n').filter((l) => l.trim());
        return (
          <View key={i} style={{ gap: 4 }}>
            {lines.map((l, j) => {
              const m = l.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/);
              if (!m) return <Inline key={j} text={l} color={color} />;
              return (
                <View key={j} style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}>
                  <NText color={color} style={{ minWidth: 14 }}>
                    {m[1] ? `${m[1]}.` : '•'}
                  </NText>
                  <View style={{ flex: 1 }}>
                    <Inline text={m[2]} color={color} />
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
