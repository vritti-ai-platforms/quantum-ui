import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../lib/**/*.mdx', '../lib/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-themes'],
  // lib/index.css loads its fonts from ./fonts/ (which ships beside the built stylesheet), so serve them where that
  // resolves: next to lib/index.css in dev and next to the bundled CSS in a built Storybook
  staticDirs: [
    { from: '../lib/assets/fonts', to: '/lib/fonts' },
    { from: '../lib/assets/fonts', to: '/assets/fonts' },
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  typescript: {
    check: false,
    reactDocgen: 'react-docgen-typescript',
  },
  viteFinal: async (config) => {
    // Configure base URL for GitHub Pages deployment
    if (process.env.NODE_ENV === 'production') {
      config.base = '/quantum-ui/';
    }
    return config;
  },
};

export default config;
