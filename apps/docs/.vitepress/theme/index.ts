import { useRoute } from 'vitepress';
import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { nextTick, onMounted, watch } from 'vue';

import './custom.css';

const renderMermaid = async () => {
  const blocks = document.querySelectorAll<HTMLElement>('pre.mermaid:not([data-processed])');
  if (!blocks.length) {
    return;
  }
  const { default: mermaid } = await import('mermaid');
  mermaid.initialize({
    startOnLoad: false,
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'default',
  });
  await mermaid.run({ nodes: [...blocks] });
};

// Named like a hook so lint treats the Vue composables inside it as hook calls.
const useMermaidDiagrams = () => {
  const route = useRoute();
  onMounted(() => {
    void renderMermaid();
  });
  watch(
    () => route.path,
    () => {
      void nextTick(renderMermaid);
    },
  );
};

export default {
  extends: DefaultTheme,
  setup: useMermaidDiagrams,
} satisfies Theme;
