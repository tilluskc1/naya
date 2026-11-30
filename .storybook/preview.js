/* Global styles and scripts, same order as the app page */
import '../app/tokens.css';
import '../app/base.css';
import '../app/components.css';
import '../app/app.css';
import '../app/appearance.js';
import '../app/icons.js';
import '../app/components.js';
import '../app/data.js';
import '../app/screens.js';

const preview = {
  parameters: { layout: 'fullscreen', controls: { disable: true }, actions: { disable: true } },
  globalTypes: {
    look: { description: 'Look', toolbar: { title: 'Look', icon: 'mirror', items: ['glass', 'flat'], dynamicTitle: true } },
    mode: { description: 'Mode', toolbar: { title: 'Mode', icon: 'contrast', items: ['light', 'dark'], dynamicTitle: true } },
    theme: { description: 'Theme', toolbar: { title: 'Theme', icon: 'paintbrush', items: ['blue', 'steel', 'green', 'graphite'], dynamicTitle: true } },
  },
  initialGlobals: { look: 'glass', mode: 'light', theme: 'blue' },
  decorators: [
    (story, ctx) => {
      const a = window.NayaAppearance;
      if (a) ['look', 'mode', 'theme'].forEach((k) => { if (ctx.globals[k] && a.get()[k] !== ctx.globals[k]) a.set(k, ctx.globals[k]); });
      return story();
    },
  ],
};
export default preview;
