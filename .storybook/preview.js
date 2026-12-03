/* Global styles and scripts, same order as the app page */
import '../app/tokens.css';
import '../app/base.css';
import '../app/components.css';
import '../app/app.css';
import '../app/modules/performance.css';
import '../app/modules/hiring.css';
import '../app/modules/onboarding.css';
import '../app/modules/documents.css';
import '../app/modules/attendance.css';
import '../app/modules/me.css';
import '../app/modules/chat.css';
import '../app/appearance.js';
import '../app/icons.js';
import '../app/components.js';
import '../app/data.js';
import '../app/modules/performance.data.js';
import '../app/modules/hiring.data.js';
import '../app/modules/onboarding.data.js';
import '../app/modules/documents.data.js';
import '../app/modules/attendance.data.js';
import '../app/modules/me.data.js';
import '../app/modules/chat.data.js';
import '../app/screens.js';
import '../app/modules/performance.js';
import '../app/modules/hiring.js';
import '../app/modules/onboarding.js';
import '../app/modules/documents.js';
import '../app/modules/attendance.js';
import '../app/modules/me.js';
import '../app/modules/chat.js';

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
