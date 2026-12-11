import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../lib/**/*.mdx', '../lib/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-themes'],
  // lib/index.css loads its fonts from ./fonts/ (which ships beside the package's built stylesheet); in Storybook that
  // resolves to /lib/fonts, in dev and in the built Storybook alike
  staticDirs: [{ from: '../lib/assets/fonts', to: '/lib/fonts' }],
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
